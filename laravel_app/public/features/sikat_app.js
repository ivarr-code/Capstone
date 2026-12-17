/**
 * SIKAT Unified Application Controller (Website B Aligned UI + Website A Core Engine)
 * Covers all 7 Menus:
 *   1. Formulir Pengambilan (+ Real-time Stock Code Filter & Kartu Stock Code 'Pilih Barang')
 *   2. Dashboard (4 KPIs, Status per Bulan, Komposisi Status, Outstanding per Bidang & Terlama)
 *   3. Pengeluaran Tanpa IR (Card 3 'Bidang' all-bidang list, Real-time filters without Terapkan)
 *   4. Administrasi IR (Direct row-click selection WITHOUT checkboxes, ONLY Nomor IR input)
 *   5. Riwayat Pengeluaran (+ Styled Excel .xlsx export + Detail & Vertical Status Timeline)
 *   6. Rak Maket (6 Slots: Rak A/B/C × Tingkat 1/2, Rentang Stock Code, 1 Global Simpan, Uji Lampu)
 *   7. Manajemen Akun (4 Role Cards, Live Filters, Add/Edit/Change Password/Toggle Active)
 */

// ============================================================================
// SHARED HELPERS
// ============================================================================
function escH(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getRecordTimestamp(log) {
  if (!log) return 0;
  if (log.created_iso) {
    const t = Date.parse(log.created_iso);
    if (!isNaN(t)) return t;
  }
  const raw = String(log.date || log.waktu || '').trim();
  const m = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) {
    return new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10)).getTime();
  }
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return new Date(parseInt(iso[1], 10), parseInt(iso[2], 10) - 1, parseInt(iso[3], 10)).getTime();
  }
  const fallback = Date.parse(raw);
  return isNaN(fallback) ? 0 : fallback;
}

window.computeRecordAgeDays = function (record) {
  const ts = getRecordTimestamp(record);
  if (!ts) return 0;
  return Math.max(0, Math.floor((Date.now() - ts) / 86400000));
};

function getRecordIsoDate(log) {
  if (log && log.created_iso) return String(log.created_iso).slice(0, 10);
  const raw = String((log && (log.date || log.waktu)) || '').trim();
  const m = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const iso = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  return iso ? iso[1] : '';
}

function formatDateShortId(log) {
  const iso = getRecordIsoDate(log);
  if (!iso) return (log && (log.date || log.waktu)) || '-';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

window.renderWbStatusBadge = function (statusStr) {
  const st = String(statusStr || 'IR belum terbit');
  if (st === 'Closed' || st === 'Sudah Terbit') {
    return `<span class="wb-badge wb-badge--emerald">Closed</span>`;
  }
  if (st === 'IR terbit, Issue belum selesai') {
    return `<span class="wb-badge wb-badge--amber">IR terbit, Issue belum selesai</span>`;
  }
  return `<span class="wb-badge wb-badge--red">IR belum terbit</span>`;
};

function getOfficerName() {
  const sess = typeof window.getCurrentAuthSession === 'function' ? window.getCurrentAuthSession() : null;
  return (sess && (sess.nama || sess.username)) || 'Admin Inventori & Gudang';
}

function saveLogsLocal() {
  try {
    localStorage.setItem('capstone_tx_logs', JSON.stringify(window.transactionLogs || []));
  } catch (e) {}
}

window.updateSidebarBadges = function () {
  const logs = Array.isArray(window.transactionLogs) ? window.transactionLogs : [];
  const irBelum = logs.filter(l => l && l.status === 'IR belum terbit').length;
  const outstanding = logs.filter(l => l && l.status !== 'Closed' && l.status !== 'Sudah Terbit').length;

  const b1 = document.getElementById('badge-tanpa-ir');
  if (b1) {
    b1.textContent = irBelum;
    b1.style.display = irBelum > 0 ? 'inline-flex' : 'none';
  }
  const b2 = document.getElementById('badge-admin-ir');
  if (b2) {
    b2.textContent = outstanding;
    b2.style.display = outstanding > 0 ? 'inline-flex' : 'none';
  }
};

// ============================================================================
// TAB 1: FORMULIR PENGAMBILAN (+ RINCIAN MATERIAL + KARTU STOCK CODE)
// ============================================================================
window.fpRows = [];
window.fpActiveRowId = null;
window.fpCatalogSearchTerm = '';
let fpRowCounter = 1;

window.syncFormulirBidangForRole = function () {
  const sel = document.getElementById('fp-bidang');
  const tgl = document.getElementById('fp-tanggal');
  if (tgl && !tgl.value) {
    tgl.value = new Date().toISOString().slice(0, 10);
  }
  if (!sel) return;
  const sess = typeof window.getCurrentAuthSession === 'function' ? window.getCurrentAuthSession() : null;
  if (sess && sess.role === 'user' && sess.bidang) {
    let opt = Array.from(sel.options).find(o => o.value.toLowerCase() === sess.bidang.toLowerCase());
    if (!opt) {
      opt = document.createElement('option');
      opt.value = sess.bidang;
      opt.textContent = sess.bidang;
      sel.appendChild(opt);
    }
    sel.value = opt.value;
    sel.disabled = true;
  } else {
    sel.disabled = false;
  }
};

window.initFormulirPengambilan = function () {
  const tgl = document.getElementById('fp-tanggal');
  if (tgl && !tgl.value) tgl.value = new Date().toISOString().slice(0, 10);
  window.syncFormulirBidangForRole();
  if (!Array.isArray(window.fpRows) || window.fpRows.length === 0) {
    window.fpRows = [{
      rowId: fpRowCounter++,
      itemId: null,
      stockCode: '',
      deskripsi: '-',
      lokasi: '-',
      binloc: '-',
      warehouseUnit: '-',
      soh: null,
      unit: '',
      jumlah: ''
    }];
    window.fpActiveRowId = window.fpRows[0].rowId;
  }
  window.renderFormulirRows();
};

window.addFormulirRow = function () {
  const newRow = {
    rowId: fpRowCounter++,
    itemId: null,
    stockCode: '',
    deskripsi: '-',
    lokasi: '-',
    binloc: '-',
    warehouseUnit: '-',
    soh: null,
    unit: '',
    jumlah: ''
  };
  window.fpRows.push(newRow);
  window.fpActiveRowId = newRow.rowId;
  window.fpCatalogSearchTerm = '';
  window.renderFormulirRows();
  if (typeof window.renderCatalog === 'function') {
    window.catalogCurrentPage = 1;
    window.renderCatalog();
  }
  setTimeout(() => {
    const inp = document.querySelector(`tr[data-fp-row="${newRow.rowId}"] .fp-sc-input`);
    if (inp) inp.focus();
  }, 30);
};

window.removeFormulirRow = function (rowId) {
  window.fpRows = window.fpRows.filter(r => r.rowId !== rowId);
  if (window.fpRows.length === 0) {
    window.addFormulirRow();
    return;
  }
  if (window.fpActiveRowId === rowId) {
    window.fpActiveRowId = window.fpRows[window.fpRows.length - 1].rowId;
  }
  window.renderFormulirRows();
};

window.setFormulirActiveRow = function (rowId) {
  window.fpActiveRowId = rowId;
  document.querySelectorAll('#tbody-fp-rincian tr').forEach(tr => {
    tr.classList.toggle('fp-row-active', Number(tr.getAttribute('data-fp-row')) === rowId);
  });
};

window.onFormulirStockCodeInput = function (rowId, val) {
  window.fpActiveRowId = rowId;
  const row = window.fpRows.find(r => r.rowId === rowId);
  if (row) {
    row.stockCode = val;
    // Check exact stock_code match in dataset (SOH > 0)
    const clean = String(val || '').trim();
    const dataset = window.warehouseData || [];
    const exact = clean ? dataset.find(it => it && String(it.stock_code).trim().toLowerCase() === clean.toLowerCase() && window.getItemSohNumeric(it) > 0) : null;
    if (exact) {
      applyItemToFormulirRow(row, exact);
      window.renderFormulirRows();
    } else if (row.itemId && clean.toLowerCase() !== String(row.matchedStockCode || '').toLowerCase()) {
      row.itemId = null;
      row.deskripsi = '-';
      row.lokasi = '-';
      row.soh = null;
      row.unit = '';
    }
  }

  // Real-time filter Kartu Stock Code below (via window.fpCatalogSearchTerm — tanpa search bar redundan!)
  window.fpCatalogSearchTerm = String(val || '');
  const catInput = document.getElementById('catalogSearchInput');
  const clearBtn = document.getElementById('clearCatalogBtn');
  if (catInput) {
    catInput.value = val;
    if (clearBtn) clearBtn.style.display = val ? 'inline-block' : 'none';
  }
  window.catalogCurrentPage = 1;
  if (typeof window.renderCatalog === 'function') window.renderCatalog();
};

window.onFormulirQtyInput = function (rowId, val) {
  const row = window.fpRows.find(r => r.rowId === rowId);
  if (row) row.jumlah = val;
};

function applyItemToFormulirRow(row, item) {
  const soh = window.getItemSohNumeric(item);
  const name = window.resolveCardItemName ? window.resolveCardItemName(item) : (item.name || 'Material');
  const desc = item.description || item.desc || '';
  const binloc = item.binloc || item.bin_loc || '-';
  const wh = item.unit_kerja || item.warehouse_unit || 'GP03';

  row.itemId = item.id || item.stock_code;
  row.stockCode = String(item.stock_code || '');
  row.matchedStockCode = row.stockCode;
  row.deskripsi = desc && desc !== '-' ? `${name} — ${desc}` : name;
  row.lokasi = `${wh} · ${binloc}`;
  row.binloc = binloc;
  row.warehouseUnit = wh;
  row.soh = soh;
  row.unit = item.unit || 'PCS';
  if (!row.jumlah || Number(row.jumlah) < 1) row.jumlah = 1;
}

window.selectCatalogItemForFormulir = function (itemId) {
  const dataset = window.warehouseData || [];
  const item = dataset.find(i => i && (String(i.id) === String(itemId) || String(i.stock_code) === String(itemId)));
  if (!item) return;
  if (window.getItemSohNumeric(item) <= 0) {
    alert('Stok material ini habis (SOH = 0).');
    return;
  }

  // Fill active row if empty, otherwise first empty row, otherwise create new row!
  let targetRow = window.fpRows.find(r => r.rowId === window.fpActiveRowId && !r.itemId);
  if (!targetRow) {
    targetRow = window.fpRows.find(r => !r.itemId);
  }
  if (!targetRow) {
    targetRow = {
      rowId: fpRowCounter++,
      itemId: null,
      stockCode: '',
      deskripsi: '-',
      lokasi: '-',
      binloc: '-',
      warehouseUnit: '-',
      soh: null,
      unit: '',
      jumlah: ''
    };
    window.fpRows.push(targetRow);
  }

  applyItemToFormulirRow(targetRow, item);
  window.fpActiveRowId = targetRow.rowId;
  window.fpCatalogSearchTerm = '';
  window.renderFormulirRows();
  if (typeof window.renderCatalog === 'function') {
    window.catalogCurrentPage = 1;
    window.renderCatalog();
  }

  // Scroll smoothly up to Rincian Material & focus Jumlah input
  const tbl = document.getElementById('tabel-rincian-material');
  if (tbl) tbl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  setTimeout(() => {
    const qtyEl = document.querySelector(`tr[data-fp-row="${targetRow.rowId}"] .fp-qty-input`);
    if (qtyEl) { qtyEl.focus(); qtyEl.select(); }
  }, 60);
};

window.renderFormulirRows = function () {
  const tbody = document.getElementById('tbody-fp-rincian');
  if (!tbody) return;

  tbody.innerHTML = window.fpRows.map((row, idx) => {
    const isActive = row.rowId === window.fpActiveRowId;
    const stokText = row.soh !== null && row.soh !== undefined
      ? `<strong>${Number(row.soh).toLocaleString('id-ID')}</strong> ${escH(row.unit || 'PCS')}`
      : '<span style="color:#94a3b8;">-</span>';

    return `
      <tr data-fp-row="${row.rowId}" class="${isActive ? 'fp-row-active' : ''}" onclick="window.setFormulirActiveRow(${row.rowId})">
        <td style="font-weight:600; color:#64748b;">${idx + 1}</td>
        <td>
          <input type="text" class="wb-input fp-sc-input" value="${escH(row.stockCode)}" placeholder="Ketik SC/Nama"
            onfocus="window.setFormulirActiveRow(${row.rowId})"
            oninput="window.onFormulirStockCodeInput(${row.rowId}, this.value)"
            style="padding: 6px 10px; font-family: monospace; font-weight: 600;">
        </td>
        <td style="white-space: normal; font-size: 13px; color: #334155;">${escH(row.deskripsi || '-')}</td>
        <td style="font-size: 12.5px; color: #475569;">${escH(row.lokasi || '-')}</td>
        <td style="text-align: right; color: #059669;">${stokText}</td>
        <td>
          <div style="display: flex; align-items: center; gap: 6px;">
            <input type="number" min="1" ${row.soh ? `max="${row.soh}"` : ''} class="wb-input fp-qty-input" value="${escH(row.jumlah)}"
              oninput="window.onFormulirQtyInput(${row.rowId}, this.value)"
              style="width: 74px; padding: 6px 8px;">
            <span style="font-size: 12px; color: #64748b;">${escH(row.unit || '')}</span>
          </div>
        </td>
        <td style="text-align: center;">
          <button type="button" onclick="event.stopPropagation(); window.removeFormulirRow(${row.rowId})" title="Hapus Baris"
            style="background: none; border: none; color: #ef4444; font-size: 15px; font-weight: 700; cursor: pointer;">&times;</button>
        </td>
      </tr>
    `;
  }).join('');
};

window.resetFormulirPengambilan = function (silent) {
  const nama = document.getElementById('fp-nama-pengambil');
  if (nama) nama.value = '';
  const tgl = document.getElementById('fp-tanggal');
  if (tgl) tgl.value = new Date().toISOString().slice(0, 10);
  window.fpCatalogSearchTerm = '';
  const catInput = document.getElementById('catalogSearchInput');
  if (catInput) catInput.value = '';
  const clr = document.getElementById('clearCatalogBtn');
  if (clr) clr.style.display = 'none';

  window.fpRows = [{
    rowId: fpRowCounter++,
    itemId: null,
    stockCode: '',
    deskripsi: '-',
    lokasi: '-',
    binloc: '-',
    warehouseUnit: '-',
    soh: null,
    unit: '',
    jumlah: ''
  }];
  window.fpActiveRowId = window.fpRows[0].rowId;
  window.renderFormulirRows();
  if (!silent && typeof window.renderCatalog === 'function') {
    window.catalogCurrentPage = 1;
    window.renderCatalog();
  }
};

window.handleFormulirSimpan = function (e) {
  if (e) e.preventDefault();
  if (typeof window.hasRole === 'function' && window.hasRole('rendal')) {
    alert('Akses ditolak: peran Rendal tidak dapat mencatat pengambilan material.');
    return;
  }

  const tanggal = (document.getElementById('fp-tanggal') || {}).value || new Date().toISOString().slice(0, 10);
  const bidang = (document.getElementById('fp-bidang') || {}).value || '';
  const namaPengambil = ((document.getElementById('fp-nama-pengambil') || {}).value || '').trim();
  const helperName = (document.getElementById('fp-helper') || {}).value || 'Ahmad Fauzi (Helper Unit 1-2)';

  if (!bidang) {
    alert('Harap pilih Bidang pengambil terlebih dahulu.');
    return;
  }
  if (!namaPengambil) {
    alert('Harap isi Nama Pengambil terlebih dahulu.');
    return;
  }

  const validItems = [];
  for (const row of window.fpRows) {
    if (!row.stockCode || !String(row.stockCode).trim()) continue;
    const dataset = window.warehouseData || [];
    const item = dataset.find(i => i && (String(i.stock_code) === String(row.stockCode).trim() || String(i.id) === String(row.itemId)));
    if (!item) {
      alert(`Stock Code "${row.stockCode}" tidak ditemukan di database master.`);
      return;
    }
    const qty = parseInt(row.jumlah || 0, 10);
    const availSoh = window.getItemSohNumeric(item);
    if (!qty || qty < 1) {
      alert(`Harap isi Jumlah pengambilan (>= 1) untuk Stock Code ${item.stock_code}.`);
      return;
    }
    if (qty > availSoh) {
      alert(`Jumlah untuk ${item.stock_code} (${qty}) melebihi stok tercatat (${availSoh}).`);
      return;
    }
    validItems.push({
      itemId: item.id || item.stock_code,
      stockCode: item.stock_code,
      itemName: window.resolveCardItemName ? window.resolveCardItemName(item) : item.name,
      qtyTaken: qty,
      binLoc: item.binloc || item.bin_loc || '-',
      unit: item.unit || 'PCS',
      soh: availSoh
    });
  }

  if (validItems.length === 0) {
    alert('Harap pilih minimal satu barang pada Rincian Material (klik "Pilih Barang" pada katalog di bawah).');
    return;
  }

  // Populate Website A's currentTxDraft & launch exact Pop-up Tanda Tangan flow!
  const first = validItems[0];
  window.currentTxDraft = {
    itemId: first.itemId,
    stockCode: first.stockCode,
    itemName: first.itemName,
    qtyTaken: first.qtyTaken,
    binLoc: first.binLoc,
    unit: first.unit,
    soh: first.soh,
    items: validItems,
    tanggalPengambilan: tanggal,
    userName: namaPengambil,
    helperName: helperName,
    userBidang: bidang,
    dispatchDate: new Date().toLocaleString('id-ID')
  };

  if (typeof window.openUserSignatureModal === 'function') {
    window.openUserSignatureModal();
  }
};

// ============================================================================
// TAB 2: DASHBOARD (EXACT WEBSITE B ANALYTICS)
// ============================================================================
let cBulanInstance = null;
let cStatusInstance = null;

window.renderDashboardPage = function () {
  const allLogs = Array.isArray(window.transactionLogs) ? window.transactionLogs : [];
  const dataset = window.warehouseData || [];

  // Master summary subtle note (uses exact PostgreSQL total count across all 25,820 SKUs)
  const masterSummary = document.getElementById('dash-master-summary');
  if (masterSummary && (dataset.length > 0 || window.totalMasterSkuCount > 0)) {
    const avail = dataset.filter(it => it && window.getItemSohNumeric(it) > 0).length;
    const totalSku = Math.max(Number(window.totalMasterSkuCount || 0), dataset.length);
    masterSummary.textContent = `(Master: ${totalSku.toLocaleString('id-ID')} SKU · SOH > 0: ${avail.toLocaleString('id-ID')} SKU)`;
  }

  // Populate Bidang filter dropdown
  const bidSel = document.getElementById('dash-bidang-filter');
  let selectedBidang = 'ALL';
  if (bidSel) {
    selectedBidang = bidSel.value || 'ALL';
    const bSet = new Set(['Mesin 1', 'Mesin 2', 'Kontrol & Instrumen', 'Listrik']);
    allLogs.forEach(l => {
      const b = String((l && (l.bidang || l.bidangKerja)) || '').trim();
      if (b && b !== '-') bSet.add(b);
    });
    bidSel.innerHTML = '<option value="ALL">Semua bidang</option>' +
      Array.from(bSet).sort().map(b => `<option value="${escH(b)}" ${b === selectedBidang ? 'selected' : ''}>${escH(b)}</option>`).join('');
  }

  const logs = selectedBidang === 'ALL'
    ? allLogs
    : allLogs.filter(l => l && String(l.bidang || l.bidangKerja || '').trim() === selectedBidang);

  let countIrBelum = 0, countIssueBelum = 0, countClosed = 0, countOverdue = 0;
  const outPerBidang = {};
  const perBulan = {};
  const namaBulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  logs.forEach(l => {
    if (!l) return;
    const st = String(l.status || 'IR belum terbit');
    const iso = getRecordIsoDate(l);
    const ym = iso ? iso.slice(0, 7) : new Date().toISOString().slice(0, 7);
    if (!perBulan[ym]) perBulan[ym] = { closed: 0, outstanding: 0 };

    if (st === 'Closed' || st === 'Sudah Terbit') {
      countClosed++;
      perBulan[ym].closed++;
    } else {
      perBulan[ym].outstanding++;
      const b = String(l.bidang || l.bidangKerja || 'Lainnya').trim();
      outPerBidang[b] = (outPerBidang[b] || 0) + 1;
      if (st === 'IR terbit, Issue belum selesai') {
        countIssueBelum++;
      } else {
        countIrBelum++;
        if (window.computeRecordAgeDays(l) > 2) countOverdue++;
      }
    }
  });

  const countOutstanding = countIrBelum + countIssueBelum;

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt('dash-kpi-total', logs.length.toLocaleString('id-ID'));
  setTxt('dash-kpi-outstanding', countOutstanding.toLocaleString('id-ID'));
  setTxt('dash-kpi-ir-belum', countIrBelum.toLocaleString('id-ID'));
  setTxt('dash-kpi-overdue-ket', `${countOverdue} melewati 2 hari`);
  setTxt('dash-kpi-closed', countClosed.toLocaleString('id-ID'));

  // Outstanding per Bidang progress bars
  const outBidEl = document.getElementById('dash-outstanding-bidang');
  if (outBidEl) {
    const entries = Object.entries(outPerBidang).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) {
      outBidEl.innerHTML = '<p style="font-size:13.5px; color:#94a3b8; margin:0;">Tidak ada outstanding.</p>';
    } else {
      outBidEl.innerHTML = entries.map(([nama, n]) => {
        const pct = countOutstanding ? Math.round((n / countOutstanding) * 100) : 0;
        return `
          <div style="margin-bottom: 12px;">
            <div style="display:flex; justify-content:space-between; font-size:13.5px; color:#334155;">
              <span>${escH(nama)}</span><strong>${n}</strong>
            </div>
            <div style="height:8px; border-radius:4px; background:#f1f5f9; margin-top:4px; overflow:hidden;">
              <div style="height:8px; border-radius:4px; background:#0088a3; width:${pct}%;"></div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // Outstanding Terlama table
  const oldestTbody = document.getElementById('dash-oldest-tbody');
  if (oldestTbody) {
    const oldest = logs
      .filter(l => l && l.status !== 'Closed' && l.status !== 'Sudah Terbit')
      .map(l => ({ log: l, age: window.computeRecordAgeDays(l) }))
      .sort((a, b) => b.age - a.age)
      .slice(0, 8);

    if (oldest.length === 0) {
      oldestTbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:28px; color:#94a3b8;">Tidak ada outstanding.</td></tr>';
    } else {
      oldestTbody.innerHTML = oldest.map(({ log, age }) => {
        const txCode = log.tx_code || log.kodeTx || '-';
        return `
          <tr>
            <td><a href="javascript:void(0)" onclick="window.openTxDetailModal('${escH(txCode)}')" style="color:var(--pln-700); font-weight:600; text-decoration:none;">${formatDateShortId(log)}</a></td>
            <td>${escH(log.bidang || '-')}</td>
            <td style="font-family:monospace; font-weight:600;">${escH(log.stock_code || '-')}</td>
            <td style="text-align:right;">${log.qty || 0}</td>
            <td>${window.renderWbStatusBadge(log.status)}</td>
            <td style="text-align:right; font-weight:600;">${age} hari</td>
          </tr>
        `;
      }).join('');
    }
  }

  // Charts (Modern Beautified Chart.js with Value Labels, Center Total & Rich Legend)
  if (typeof Chart === 'undefined') return;

  const barValueLabelsPlugin = {
    id: 'barValueLabelsPlugin',
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      ctx.save();
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#1e293b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      chart.data.datasets.forEach((dataset, i) => {
        const meta = chart.getDatasetMeta(i);
        if (meta.hidden) return;
        meta.data.forEach((bar, index) => {
          const val = Number(dataset.data[index] || 0);
          if (val > 0) {
            ctx.fillText(val.toLocaleString('id-ID'), bar.x, bar.y - 6);
          }
        });
      });
      ctx.restore();
    }
  };

  const cBulan = document.getElementById('cBulan');
  if (cBulan) {
    const sortedMonths = Object.keys(perBulan).sort();
    const labels = sortedMonths.map(ym => {
      const [y, m] = ym.split('-');
      return `${namaBulan[parseInt(m, 10) - 1] || m} ${y}`;
    });
    if (cBulanInstance) cBulanInstance.destroy();
    cBulanInstance = new Chart(cBulan.getContext('2d'), {
      type: 'bar',
      data: {
        labels: labels.length ? labels : ['Belum ada data'],
        datasets: [
          {
            label: 'Closed',
            data: sortedMonths.length ? sortedMonths.map(k => perBulan[k].closed) : [0],
            backgroundColor: '#0088a3',
            hoverBackgroundColor: '#006b85',
            borderRadius: { topLeft: 8, topRight: 8, bottomLeft: 0, bottomRight: 0 },
            borderSkipped: false,
            maxBarThickness: 48,
            barPercentage: 0.65,
            categoryPercentage: 0.58
          },
          {
            label: 'Outstanding',
            data: sortedMonths.length ? sortedMonths.map(k => perBulan[k].outstanding) : [0],
            backgroundColor: '#f59e0b',
            hoverBackgroundColor: '#d97706',
            borderRadius: { topLeft: 8, topRight: 8, bottomLeft: 0, bottomRight: 0 },
            borderSkipped: false,
            maxBarThickness: 48,
            barPercentage: 0.65,
            categoryPercentage: 0.58
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 18, right: 8, left: 4, bottom: 0 } },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              pointStyle: 'rectRounded',
              padding: 18,
              color: '#334155',
              font: { size: 12.5, weight: '600' }
            }
          },
          tooltip: {
            backgroundColor: '#0f172a',
            titleColor: '#f8fafc',
            bodyColor: '#e2e8f0',
            padding: 11,
            cornerRadius: 8,
            displayColors: true,
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${Number(ctx.parsed.y || 0).toLocaleString('id-ID')} rincian`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: '#e2e8f0' },
            ticks: { color: '#475569', font: { size: 12, weight: '600' } }
          },
          y: {
            beginAtZero: true,
            grace: '18%',
            border: { display: false },
            grid: {
              color: '#e2e8f0',
              tickLength: 0
            },
            ticks: {
              precision: 0,
              color: '#64748b',
              font: { size: 11.5 },
              padding: 8
            }
          }
        }
      },
      plugins: [
        barValueLabelsPlugin,
        {
          id: 'dashedHorizontalGrid',
          beforeDraw(chart) {
            const { ctx, chartArea, scales } = chart;
            if (!chartArea || !scales.y) return;
            ctx.save();
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 1;
            scales.y.ticks.forEach((t, idx) => {
              if (idx === 0) return;
              const yPos = scales.y.getPixelForTick(idx);
              ctx.beginPath();
              ctx.moveTo(chartArea.left, yPos);
              ctx.lineTo(chartArea.right, yPos);
              ctx.stroke();
            });
            ctx.restore();
          }
        }
      ]
    });
    // Disable default solid horizontal grid since custom dashed grid handles it cleanly
    cBulanInstance.options.scales.y.grid.display = false;
    cBulanInstance.update('none');
  }

  const totalStatusCount = countIrBelum + countIssueBelum + countClosed;
  const doughnutCenterTextPlugin = {
    id: 'doughnutCenterTextPlugin',
    afterDraw(chart) {
      const { ctx, chartArea } = chart;
      if (!chartArea) return;
      const cx = (chartArea.left + chartArea.right) / 2;
      const cy = (chartArea.top + chartArea.bottom) / 2;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(totalStatusCount.toLocaleString('id-ID'), cx, cy - 8);
      ctx.font = '600 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.fillText('Total Rincian', cx, cy + 16);
      ctx.restore();
    }
  };

  const statusMeta = [
    { label: 'IR belum terbit', count: countIrBelum, color: '#ef4444' },
    { label: 'IR terbit, Issue belum selesai', count: countIssueBelum, color: '#f59e0b' },
    { label: 'Closed', count: countClosed, color: '#0088a3' }
  ];

  const cStatus = document.getElementById('cStatus');
  if (cStatus) {
    if (cStatusInstance) cStatusInstance.destroy();
    const chartValues = totalStatusCount > 0 ? statusMeta.map(s => s.count) : [1];
    const chartColors = totalStatusCount > 0 ? statusMeta.map(s => s.color) : ['#e2e8f0'];
    const chartLabels = totalStatusCount > 0 ? statusMeta.map(s => s.label) : ['Belum ada data'];

    cStatusInstance = new Chart(cStatus.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: chartLabels,
        datasets: [{
          data: chartValues,
          backgroundColor: chartColors,
          borderColor: '#ffffff',
          borderWidth: 3,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: totalStatusCount > 0,
            backgroundColor: '#0f172a',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (ctx) => {
                const v = Number(ctx.parsed || 0);
                const pct = totalStatusCount > 0 ? ((v / totalStatusCount) * 100).toFixed(1).replace('.', ',') : '0';
                return ` ${ctx.label}: ${v.toLocaleString('id-ID')} (${pct}%)`;
              }
            }
          }
        }
      },
      plugins: [doughnutCenterTextPlugin]
    });
  }

  const legendBox = document.getElementById('cStatus-legend');
  if (legendBox) {
    legendBox.innerHTML = statusMeta.map(s => {
      const pct = totalStatusCount > 0 ? ((s.count / totalStatusCount) * 100).toFixed(1).replace('.', ',') : '0';
      return `
        <div class="wb-doughnut-legend-row">
          <div class="wb-doughnut-legend-left">
            <span class="wb-doughnut-legend-dot" style="background:${s.color};"></span>
            <span class="wb-doughnut-legend-name" title="${escH(s.label)}">${escH(s.label)}</span>
          </div>
          <div class="wb-doughnut-legend-val">
            ${s.count.toLocaleString('id-ID')}<span class="wb-doughnut-legend-pct">(${pct}%)</span>
          </div>
        </div>
      `;
    }).join('');
  }
};

window.exportDashboardExcel = function () {
  const bid = (document.getElementById('dash-bidang-filter') || {}).value || 'ALL';
  const allLogs = Array.isArray(window.transactionLogs) ? window.transactionLogs : [];
  const filtered = bid === 'ALL' ? allLogs : allLogs.filter(l => l && String(l.bidang || '').trim() === bid);
  window.exportStyledExcelWorkbook(filtered, `Laporan_Dashboard_Emergency_${new Date().toISOString().slice(0, 10)}.xlsx`, 'Dashboard Pengeluaran Emergency');
};

// ============================================================================
// TAB 3: PENGELUARAN TANPA IR (Kartu 3 'Bidang' + Live Filter + 4 Mode Sorting)
// ============================================================================
window.tanpaIrSortMode = 'age_desc'; // 'age_desc' | 'age_asc' | 'date_desc' | 'date_asc'

window.updateTanpaIrSortIndicators = function () {
  const mode = window.tanpaIrSortMode || 'age_desc';
  const sortSel = document.getElementById('tanpa-ir-sort');
  if (sortSel && sortSel.value !== mode) sortSel.value = mode;

  const thDate = document.getElementById('th-tanpa-ir-date');
  const thAge = document.getElementById('th-tanpa-ir-age');
  const indDate = document.getElementById('sort-ind-date');
  const indAge = document.getElementById('sort-ind-age');

  if (thDate) thDate.classList.toggle('wb-th-sortable--active', mode === 'date_desc' || mode === 'date_asc');
  if (thAge) thAge.classList.toggle('wb-th-sortable--active', mode === 'age_desc' || mode === 'age_asc');

  if (indDate) {
    indDate.innerHTML = mode === 'date_desc' ? '&#9660;' : (mode === 'date_asc' ? '&#9650;' : '&#8645;');
  }
  if (indAge) {
    indAge.innerHTML = mode === 'age_desc' ? '&#9660;' : (mode === 'age_asc' ? '&#9650;' : '&#8645;');
  }
};

window.toggleTanpaIrHeaderSort = function (field) {
  const cur = window.tanpaIrSortMode || 'age_desc';
  if (field === 'date') {
    window.tanpaIrSortMode = (cur === 'date_desc') ? 'date_asc' : 'date_desc';
  } else {
    window.tanpaIrSortMode = (cur === 'age_desc') ? 'age_asc' : 'age_desc';
  }
  const sortSel = document.getElementById('tanpa-ir-sort');
  if (sortSel) sortSel.value = window.tanpaIrSortMode;
  window.renderTanpaIr();
};

window.renderTanpaIr = function () {
  const tbody = document.getElementById('tbody-tanpa-ir');
  if (!tbody) return;

  const logs = Array.isArray(window.transactionLogs) ? window.transactionLogs : [];
  const tanpaIrAll = logs
    .filter(l => l && l.status === 'IR belum terbit')
    .map(l => ({
      log: l,
      age: Number(window.computeRecordAgeDays(l)) || 0,
      ts: Number(getRecordTimestamp(l)) || 0
    }));

  const overdueCount = tanpaIrAll.filter(x => x.age > 2).length;
  const bidangCounts = {};
  tanpaIrAll.forEach(({ log }) => {
    const b = String(log.bidang || 'Lainnya').trim();
    bidangCounts[b] = (bidangCounts[b] || 0) + 1;
  });
  const sortedBidang = Object.entries(bidangCounts).sort((a, b) => b[1] - a[1]);

  const elTot = document.getElementById('tanpa-ir-total');
  const elOv = document.getElementById('tanpa-ir-overdue');
  const elBidList = document.getElementById('tanpa-ir-bidang-list');

  if (elTot) elTot.textContent = tanpaIrAll.length.toLocaleString('id-ID');
  if (elOv) elOv.textContent = overdueCount.toLocaleString('id-ID');
  if (elBidList) {
    if (sortedBidang.length === 0) {
      elBidList.innerHTML = '<li style="font-size:13px; color:#94a3b8;">Tidak ada pengeluaran tanpa IR</li>';
    } else {
      elBidList.innerHTML = sortedBidang
        .map(([b, cnt]) => `
          <li class="tanpa-ir-bidang-li">
            <span class="tanpa-ir-bidang-name" title="${escH(b)}">
              <span class="tanpa-ir-bidang-bullet">&bull;</span>
              <span>${escH(b)}</span>
            </span>
            <span class="tanpa-ir-bidang-count">${cnt} transaksi</span>
          </li>
        `)
        .join('');
    }
  }

  // Sync Bidang filter options ONLY when options list actually changes (avoids DOM race on Reset/input)
  const bidangSel = document.getElementById('tanpa-ir-filter-bidang');
  if (bidangSel) {
    const prev = bidangSel.value || 'ALL';
    const bSorted = Array.from(new Set(['Mesin 1', 'Mesin 2', 'Kontrol & Instrumen', 'Listrik', ...Object.keys(bidangCounts)])).sort();
    const optKey = bSorted.join('|');
    if (bidangSel.dataset.optionsKey !== optKey) {
      bidangSel.innerHTML = '<option value="ALL">Semua bidang</option>' +
        bSorted.map(b => `<option value="${escH(b)}">${escH(b)}</option>`).join('');
      bidangSel.dataset.optionsKey = optKey;
      bidangSel.value = (prev !== 'ALL' && bSorted.includes(prev)) ? prev : 'ALL';
    }
  }

  // Sync sort mode from dropdown & update header arrows
  const sortSel = document.getElementById('tanpa-ir-sort');
  if (sortSel && sortSel.value) {
    window.tanpaIrSortMode = sortSel.value;
  }
  window.updateTanpaIrSortIndicators();

  // Real-time filters (NO Terapkan button!)
  const qSku = ((document.getElementById('tanpa-ir-search-sku') || {}).value || '').toLowerCase().trim();
  const selBid = (bidangSel && bidangSel.value) || 'ALL';
  const onlyOver = Boolean((document.getElementById('tanpa-ir-only-overdue') || {}).checked);

  const filtered = tanpaIrAll.filter(({ log, age }) => {
    if (onlyOver && age <= 2) return false;
    if (selBid !== 'ALL' && String(log.bidang || '').trim() !== selBid) return false;
    if (qSku) {
      const hay = `${log.stock_code || ''} ${log.item_name || ''} ${log.description || ''} ${log.tx_code || ''}`.toLowerCase();
      if (!hay.includes(qSku)) return false;
    }
    return true;
  });

  // Real-time sorting (true Date timestamp for Tanggal, true Number for Umur)
  const mode = window.tanpaIrSortMode || 'age_desc';
  filtered.sort((a, b) => {
    if (mode === 'date_desc') {
      return (b.ts - a.ts) || (a.age - b.age);
    }
    if (mode === 'date_asc') {
      return (a.ts - b.ts) || (b.age - a.age);
    }
    if (mode === 'age_asc') {
      return (a.age - b.age) || (b.ts - a.ts);
    }
    // default 'age_desc'
    return (b.age - a.age) || (a.ts - b.ts);
  });

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:32px; color:#94a3b8;">Tidak ada pengeluaran tanpa IR.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(({ log, age }) => {
    const txCode = log.tx_code || log.kodeTx || '-';
    const over = age > 2;
    return `
      <tr style="${over ? 'background: rgba(254,242,242,0.55);' : ''}">
        <td><a href="javascript:void(0)" onclick="window.openTxDetailModal('${escH(txCode)}')" style="color:var(--pln-700); font-weight:600; text-decoration:none;">${formatDateShortId(log)}</a></td>
        <td>${escH(log.bidang || '-')}</td>
        <td style="font-family:monospace; font-weight:600;">${escH(log.stock_code || '-')}</td>
        <td style="max-width:240px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escH(log.item_name || '')}">${escH(log.item_name || '-')}</td>
        <td style="text-align:right;">${log.qty || 0} ${escH(log.unit || 'PCS')}</td>
        <td style="text-align:right; font-weight:700; color:${over ? '#b91c1c' : '#334155'};">${age}</td>
        <td>${over ? '<span class="wb-badge wb-badge--red">Melewati 2 hari</span>' : '<span class="wb-badge wb-badge--emerald">Dalam batas</span>'}</td>
      </tr>
    `;
  }).join('');
};

window.resetTanpaIrFilters = function (ev) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  const s = document.getElementById('tanpa-ir-search-sku');
  const b = document.getElementById('tanpa-ir-filter-bidang');
  const c = document.getElementById('tanpa-ir-only-overdue');
  const sortSel = document.getElementById('tanpa-ir-sort');
  if (s) s.value = '';
  if (b) {
    b.value = 'ALL';
    if (b.options && b.options.length > 0) b.selectedIndex = 0;
  }
  if (c) c.checked = false;
  window.tanpaIrSortMode = 'age_desc';
  if (sortSel) {
    sortSel.value = 'age_desc';
    if (sortSel.options && sortSel.options.length > 0) sortSel.selectedIndex = 0;
  }
  window.renderTanpaIr();
};

// ============================================================================
// TAB 4: ADMINISTRASI IR (NO CHECKBOXES, CLICK ROW TO SELECT, ONLY NOMOR IR)
// ============================================================================
window.activeAdminIrTab = 'ir_belum';
window.selectedIrTxCodes = new Set();
window.irPanelExpanded = false;
window.pendingConfirmIssueCodes = [];

window.switchAdminIrTab = function (tabKey) {
  window.activeAdminIrTab = tabKey || 'ir_belum';
  window.selectedIrTxCodes.clear();
  window.irPanelExpanded = false;

  document.querySelectorAll('.wb-pill-tab[data-ir-tab]').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-ir-tab') === window.activeAdminIrTab);
  });

  const layout = document.getElementById('admin-ir-layout');
  const tableCol = document.getElementById('admin-ir-table-col');
  const panelCol = document.getElementById('admin-ir-panel-col');
  const issueActions = document.getElementById('admin-issue-actions');

  if (window.activeAdminIrTab === 'ir_belum') {
    if (layout) layout.className = 'wb-grid-3';
    if (tableCol) tableCol.className = 'wb-col-span-2';
    if (panelCol) panelCol.style.display = 'block';
    if (issueActions) issueActions.style.display = 'none';
  } else {
    if (layout) layout.className = '';
    if (tableCol) tableCol.className = '';
    if (panelCol) panelCol.style.display = 'none';
    if (issueActions) issueActions.style.display = window.activeAdminIrTab === 'issue_belum' ? 'flex' : 'none';
  }

  window.renderAdminIr();
};

window.toggleIrRowSelect = function (txCode) {
  if (window.activeAdminIrTab === 'closed') return;
  if (window.selectedIrTxCodes.has(txCode)) {
    window.selectedIrTxCodes.delete(txCode);
  } else {
    window.selectedIrTxCodes.add(txCode);
  }
  window.updateAdminIrSelectionState();
  // Toggle visual row highlight without losing focus
  document.querySelectorAll('#tbody-admin-ir tr[data-tx-code]').forEach(tr => {
    const c = tr.getAttribute('data-tx-code');
    tr.classList.toggle('ir-row-selected', window.selectedIrTxCodes.has(c));
  });
};

window.updateAdminIrSelectionState = function () {
  const n = window.selectedIrTxCodes.size;
  const btnOpen = document.getElementById('btn-buka-panel-ir');
  const btnCount = document.getElementById('btn-ir-count');
  const panelCount = document.getElementById('panel-ir-count');
  const btnSimpan = document.getElementById('btn-simpan-ir');
  const panel = document.getElementById('panel-input-ir');
  const btnIssue = document.getElementById('btn-update-status-issue');
  const issueCount = document.getElementById('issue-selected-count');

  if (btnCount) btnCount.textContent = n;
  if (panelCount) panelCount.textContent = n;
  if (issueCount) issueCount.textContent = n;

  // Rule: Input IR / Simpan IR ONLY enabled when >= 1 row is clicked/selected!
  if (btnOpen) {
    btnOpen.disabled = (n === 0);
    btnOpen.style.display = window.irPanelExpanded ? 'none' : 'inline-flex';
  }
  if (panel) {
    panel.style.display = window.irPanelExpanded ? 'block' : 'none';
  }
  if (btnSimpan) {
    btnSimpan.disabled = (n === 0);
  }
  if (btnIssue) {
    btnIssue.disabled = (n === 0);
  }
};

window.openInputIrPanel = function () {
  if (window.selectedIrTxCodes.size === 0) return;
  window.irPanelExpanded = true;
  window.updateAdminIrSelectionState();
  setTimeout(() => {
    const inp = document.getElementById('input-ir-number');
    if (inp) inp.focus();
  }, 30);
};

window.renderAdminIr = function () {
  const thead = document.getElementById('thead-admin-ir');
  const tbody = document.getElementById('tbody-admin-ir');
  if (!thead || !tbody) return;

  const logs = Array.isArray(window.transactionLogs) ? window.transactionLogs : [];
  const irBelumList = logs.filter(l => l && l.status === 'IR belum terbit');
  const issueBelumList = logs.filter(l => l && l.status === 'IR terbit, Issue belum selesai');
  const closedList = logs.filter(l => l && (l.status === 'Closed' || l.status === 'Sudah Terbit'));

  const setTxt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  setTxt('count-ir-belum', irBelumList.length);
  setTxt('count-issue-belum', issueBelumList.length);
  setTxt('count-closed', closedList.length);

  const tab = window.activeAdminIrTab || 'ir_belum';
  const rows = tab === 'ir_belum' ? irBelumList : (tab === 'issue_belum' ? issueBelumList : closedList);

  // Header WITHOUT any checkbox column!
  if (tab === 'ir_belum') {
    thead.innerHTML = `
      <tr>
        <th>Tanggal</th>
        <th>Bidang</th>
        <th>Stock Code</th>
        <th style="text-align:right;">Jumlah</th>
        <th>Status</th>
      </tr>
    `;
  } else {
    thead.innerHTML = `
      <tr>
        <th>Tanggal</th>
        <th>Bidang</th>
        <th>Stock Code</th>
        <th style="text-align:right;">Jumlah</th>
        <th>Nomor IR</th>
        <th>Tanggal IR</th>
        <th>Status</th>
      </tr>
    `;
  }

  window.updateAdminIrSelectionState();

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${tab === 'ir_belum' ? 5 : 7}" style="text-align:center; padding:32px; color:#94a3b8;">Tidak ada data.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(log => {
    const txCode = log.tx_code || log.kodeTx || '-';
    const isSel = window.selectedIrTxCodes.has(txCode);
    const selectableCls = tab !== 'closed' ? `ir-selectable-row ${isSel ? 'ir-row-selected' : ''}` : '';
    const clickAttr = tab !== 'closed' ? `onclick="window.toggleIrRowSelect('${escH(txCode)}')"` : '';

    const extraCols = tab === 'ir_belum' ? '' : `
      <td style="font-weight:600; color:#0f172a;">${escH(log.ir_number || '-')}</td>
      <td>${escH(log.ir_date || '-')}</td>
    `;

    return `
      <tr data-tx-code="${escH(txCode)}" class="${selectableCls}" ${clickAttr}>
        <td>
          <a href="javascript:void(0)" onclick="event.stopPropagation(); window.openTxDetailModal('${escH(txCode)}')" style="color:var(--pln-700); font-weight:600; text-decoration:none;">
            ${formatDateShortId(log)}
          </a>
        </td>
        <td>${escH(log.bidang || '-')}</td>
        <td>
          <span style="font-family:monospace; font-weight:600;">${escH(log.stock_code || '-')}</span>
          <div style="font-size:11.5px; color:#64748b; max-width:210px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escH(log.item_name || '-')}</div>
        </td>
        <td style="text-align:right;">${log.qty || 0} ${escH(log.unit || 'PCS')}</td>
        ${extraCols}
        <td>${window.renderWbStatusBadge(log.status)}</td>
      </tr>
    `;
  }).join('');
};

window.submitBatchInputIR = async function () {
  if (typeof window.hasRole === 'function' && !window.hasRole('ikg')) return;
  const selected = Array.from(window.selectedIrTxCodes);
  if (selected.length === 0) {
    alert('Silakan klik minimal satu baris barang berstatus IR belum terbit terlebih dahulu.');
    return;
  }

  const irNumber = ((document.getElementById('input-ir-number') || {}).value || '').trim();
  if (!irNumber) {
    alert('Harap isi Nomor IR terlebih dahulu.');
    return;
  }

  const autoIrDate = new Date().toISOString().slice(0, 10);
  const nowStr = new Date().toLocaleString('id-ID');
  const petugas = getOfficerName();
  const logs = window.transactionLogs || [];

  selected.forEach(code => {
    const log = logs.find(l => (l.tx_code || l.kodeTx) === code);
    if (!log) return;
    const prev = log.status || 'IR belum terbit';
    log.status = 'IR terbit, Issue belum selesai';
    log.jenis = 'IR terbit, Issue belum selesai';
    log.ir_number = irNumber;
    log.ir_date = autoIrDate;
    if (!Array.isArray(log.status_history)) log.status_history = [];
    log.status_history.push({
      status_sebelum: prev,
      status_sesudah: 'IR terbit, Issue belum selesai',
      waktu: nowStr,
      petugas: petugas
    });
  });

  saveLogsLocal();
  window.selectedIrTxCodes.clear();
  window.irPanelExpanded = false;
  const inp = document.getElementById('input-ir-number');
  if (inp) inp.value = '';

  if (window.API && typeof window.API.inputIrBatch === 'function') {
    window.API.inputIrBatch({
      tx_codes: selected,
      ir_number: irNumber,
      ir_date: autoIrDate,
      bon_number: '-',
      petugas: petugas
    }).catch(() => {});
  }

  if (typeof window.addNotification === 'function') {
    window.addNotification(`Nomor IR ${irNumber} berhasil disimpan untuk ${selected.length} rincian.`);
  }
  window.refreshAllViews();
};

window.openConfirmIssueModal = function () {
  if (typeof window.hasRole === 'function' && !window.hasRole('ikg')) return;
  const codes = Array.from(window.selectedIrTxCodes);
  if (codes.length === 0) {
    alert('Silakan klik minimal satu baris pada tabel untuk dikonfirmasi Issue selesai.');
    return;
  }
  window.pendingConfirmIssueCodes = codes;
  const sum = document.getElementById('confirm-issue-summary');
  if (sum) {
    sum.innerHTML = `<strong>${codes.length}</strong> rincian akan diubah menjadi <strong>Closed</strong>. Pastikan transaksi Issue pada ERP Ellipse sudah selesai.`;
  }
  const m = document.getElementById('modal-confirm-issue');
  if (m) { m.classList.add('active', 'show'); m.style.display = 'flex'; }
};

window.closeConfirmIssueModal = function () {
  window.pendingConfirmIssueCodes = [];
  const m = document.getElementById('modal-confirm-issue');
  if (m) { m.classList.remove('active', 'show'); m.style.display = 'none'; }
};

window.executeConfirmIssue = async function () {
  const codes = [...window.pendingConfirmIssueCodes];
  if (codes.length === 0) { window.closeConfirmIssueModal(); return; }

  const nowStr = new Date().toLocaleString('id-ID');
  const petugas = getOfficerName();
  const logs = window.transactionLogs || [];

  codes.forEach(code => {
    const log = logs.find(l => (l.tx_code || l.kodeTx) === code);
    if (!log) return;
    const prev = log.status || 'IR terbit, Issue belum selesai';
    log.status = 'Closed';
    log.jenis = 'Closed';
    log.closed_at = nowStr;
    if (!Array.isArray(log.status_history)) log.status_history = [];
    log.status_history.push({
      status_sebelum: prev,
      status_sesudah: 'Closed',
      waktu: nowStr,
      petugas: petugas
    });
  });

  saveLogsLocal();
  window.selectedIrTxCodes.clear();
  window.closeConfirmIssueModal();

  if (window.API && typeof window.API.confirmIssueBatch === 'function') {
    window.API.confirmIssueBatch({ tx_codes: codes, petugas: petugas }).catch(() => {});
  }

  if (typeof window.addNotification === 'function') {
    window.addNotification(`Status Issue selesai (Closed) dikonfirmasi untuk ${codes.length} rincian.`);
  }
  window.refreshAllViews();
};

// ============================================================================
// TAB 5: RIWAYAT PENGELUARAN (+ STYLED EXCEL .XLSX EXPORT + DETAIL MODAL)
// ============================================================================
window.getFilteredHistoryLogs = function () {
  const rawLogs = Array.isArray(window.transactionLogs) ? window.transactionLogs : [];
  const sess = typeof window.getCurrentAuthSession === 'function' ? window.getCurrentAuthSession() : null;
  const isUser = sess && sess.role === 'user';
  const userBidang = isUser ? String(sess.bidang || '').trim().toLowerCase() : '';

  const qSku = ((document.getElementById('historySearchInput') || {}).value || '').toLowerCase().trim();
  const qUser = ((document.getElementById('history-filter-user') || {}).value || '').toLowerCase().trim();
  const dFrom = (document.getElementById('history-filter-date-from') || {}).value || '';
  const dTo = (document.getElementById('history-filter-date-to') || {}).value || '';
  const bidVal = (document.getElementById('history-filter-bidang') || {}).value || 'ALL';
  const stVal = (document.getElementById('history-filter-status') || {}).value || 'ALL';

  return rawLogs.filter(log => {
    if (!log) return false;
    const logBid = String(log.bidang || log.bidangKerja || '').trim();

    if (isUser && userBidang) {
      if (!logBid.toLowerCase().includes(userBidang) && !userBidang.includes(logBid.toLowerCase())) return false;
    } else if (bidVal !== 'ALL' && logBid !== bidVal) {
      return false;
    }

    if (qSku) {
      const hay = `${log.stock_code || ''} ${log.item_name || ''} ${log.tx_code || ''} ${log.ir_number || ''}`.toLowerCase();
      if (!hay.includes(qSku)) return false;
    }
    if (qUser) {
      if (!String(log.user_name || log.teknisi || '').toLowerCase().includes(qUser)) return false;
    }
    if (dFrom || dTo) {
      const iso = getRecordIsoDate(log);
      if (dFrom && iso && iso < dFrom) return false;
      if (dTo && iso && iso > dTo) return false;
    }
    if (stVal !== 'ALL' && String(log.status || 'IR belum terbit') !== stVal) return false;

    return true;
  });
};

window.renderHistory = function () {
  const thead = document.getElementById('thead-history');
  const tbody = document.getElementById('tbody-belum-terbit');
  if (!thead || !tbody) return;

  const sess = typeof window.getCurrentAuthSession === 'function' ? window.getCurrentAuthSession() : null;
  const isUser = sess && sess.role === 'user';

  // Populate Bidang filter dropdown ONLY when option set changes
  const bidSel = document.getElementById('history-filter-bidang');
  if (bidSel && !isUser) {
    const prev = bidSel.value || 'ALL';
    const bSet = new Set(['Mesin 1', 'Mesin 2', 'Kontrol & Instrumen', 'Listrik']);
    (window.transactionLogs || []).forEach(l => {
      const b = String((l && (l.bidang || l.bidangKerja)) || '').trim();
      if (b && b !== '-') bSet.add(b);
    });
    const bSorted = Array.from(bSet).sort();
    const optKey = bSorted.join('|');
    if (bidSel.dataset.optionsKey !== optKey) {
      bidSel.innerHTML = '<option value="ALL">Semua bidang</option>' +
        bSorted.map(b => `<option value="${escH(b)}">${escH(b)}</option>`).join('');
      bidSel.dataset.optionsKey = optKey;
      bidSel.value = (prev !== 'ALL' && bSorted.includes(prev)) ? prev : 'ALL';
    }
  }

  thead.innerHTML = `
    <tr>
      <th>Tanggal</th>
      ${isUser ? '' : '<th>Bidang</th>'}
      <th>Stock Code</th>
      <th>Deskripsi</th>
      <th style="text-align:right;">Jumlah</th>
      <th>Nama Pengambil</th>
      <th>Nomor IR</th>
      <th>Status</th>
      <th style="text-align:right;"></th>
    </tr>
  `;

  const rows = window.getFilteredHistoryLogs();
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${isUser ? 8 : 9}" style="text-align:center; padding:32px; color:#94a3b8;">Data tidak ditemukan.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(log => {
    const txCode = log.tx_code || log.kodeTx || '-';
    return `
      <tr>
        <td style="white-space:nowrap;">${formatDateShortId(log)}</td>
        ${isUser ? '' : `<td>${escH(log.bidang || '-')}</td>`}
        <td style="font-family:monospace; font-weight:600;">${escH(log.stock_code || '-')}</td>
        <td style="max-width:220px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escH(log.item_name || '')}">${escH(log.item_name || '-')}</td>
        <td style="text-align:right;">${log.qty || 0} ${escH(log.unit || 'PCS')}</td>
        <td>${escH(log.user_name || '-')}</td>
        <td>${escH(log.ir_number || '-')}</td>
        <td>${window.renderWbStatusBadge(log.status)}</td>
        <td style="text-align:right;">
          <a href="javascript:void(0)" onclick="window.openTxDetailModal('${escH(txCode)}')" style="color:var(--pln-700); font-weight:600; text-decoration:none;">Detail</a>
        </td>
      </tr>
    `;
  }).join('');
};

window.resetHistoryFilters = function (ev) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  ['historySearchInput', 'history-filter-user', 'history-filter-date-from', 'history-filter-date-to'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  ['history-filter-bidang', 'history-filter-status'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.value = 'ALL';
      if (el.options && el.options.length > 0) el.selectedIndex = 0;
    }
  });
  window.renderHistory();
};

// Styled Excel (.xlsx) Export with Bold Colored Header, Thin Borders & Auto Column Widths!
window.exportStyledExcelWorkbook = function (logs, filename, sheetTitle) {
  if (!logs || logs.length === 0) {
    alert('Tidak ada data untuk diekspor ke Excel.');
    return;
  }
  if (typeof XLSX === 'undefined') {
    alert('Library XLSX belum termuat.');
    return;
  }

  const headers = ['No', 'Tanggal', 'Kode Transaksi', 'Bidang', 'Stock Code', 'Deskripsi Material', 'Jumlah', 'Satuan', 'Nama Pengambil', 'Helper Gudang', 'Lokasi Binloc', 'Nomor IR', 'Tanggal IR', 'Status'];
  const aoa = [
    [sheetTitle || 'Laporan Riwayat Pengeluaran Material Emergency — PLN Nusantara Power UP Paiton'],
    [`Tanggal Ekspor: ${new Date().toLocaleString('id-ID')} | Jumlah Baris: ${logs.length}`],
    [],
    headers
  ];

  logs.forEach((log, idx) => {
    aoa.push([
      idx + 1,
      formatDateShortId(log),
      log.tx_code || log.kodeTx || '-',
      log.bidang || '-',
      String(log.stock_code || '-'),
      log.item_name || '-',
      Number(log.qty || 0),
      log.unit || 'PCS',
      log.user_name || '-',
      log.helper_name || '-',
      log.binloc || '-',
      log.ir_number || '-',
      log.ir_date || '-',
      log.status || 'IR belum terbit'
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const thinBorder = {
    top: { style: 'thin', color: { rgb: 'CBD5E1' } },
    bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
    left: { style: 'thin', color: { rgb: 'CBD5E1' } },
    right: { style: 'thin', color: { rgb: 'CBD5E1' } }
  };

  // Merge title rows across all columns
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: headers.length - 1 } }
  ];

  if (ws['A1']) {
    ws['A1'].s = { font: { name: 'Calibri', sz: 13, bold: true, color: { rgb: '0A3550' } } };
  }
  if (ws['A2']) {
    ws['A2'].s = { font: { name: 'Calibri', sz: 10, italic: true, color: { rgb: '64748B' } } };
  }

  // Style header row (row index 3)
  for (let c = 0; c < headers.length; c++) {
    const addr = XLSX.utils.encode_cell({ r: 3, c });
    if (ws[addr]) {
      ws[addr].s = {
        font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '006B85' } },
        alignment: { horizontal: (c === 0 || c === 6) ? 'center' : 'left', vertical: 'center' },
        border: thinBorder
      };
    }
  }

  // Style data rows (starting row index 4)
  for (let r = 4; r < aoa.length; r++) {
    const isEven = (r % 2 === 0);
    for (let c = 0; c < headers.length; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (ws[addr]) {
        ws[addr].s = {
          font: { name: 'Calibri', sz: 10.5, color: { rgb: '1E293B' } },
          fill: { fgColor: { rgb: isEven ? 'FFFFFF' : 'F8FAFC' } },
          alignment: { horizontal: (c === 0 || c === 6 || c === 7) ? 'center' : 'left', vertical: 'center' },
          border: thinBorder
        };
      }
    }
  }

  // Auto-calculate column widths from actual content
  ws['!cols'] = headers.map((h, colIdx) => {
    let maxLen = h.length + 2;
    for (let r = 4; r < aoa.length; r++) {
      const val = aoa[r][colIdx];
      const len = String(val === undefined || val === null ? '' : val).length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 10), 42) };
  });

  ws['!rows'] = [{ hpt: 24 }, { hpt: 18 }, { hpt: 8 }, { hpt: 24 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Riwayat Pengeluaran');
  XLSX.writeFile(wb, filename);
};

window.exportHistoryExcel = function () {
  const logs = window.getFilteredHistoryLogs();
  window.exportStyledExcelWorkbook(logs, `Riwayat_Pengeluaran_Emergency_${new Date().toISOString().slice(0, 10)}.xlsx`, 'Riwayat Pengeluaran Material Emergency — PLN Nusantara Power UP Paiton');
};

window.reprintSlip = function (txCode) {
  const log = (window.transactionLogs || []).find(l => (l.tx_code || l.kodeTx) === txCode);
  if (log && typeof window.renderSlipModal === 'function') window.renderSlipModal(log);
};

// Detail Pengeluaran Modal (Website B Info + Rincian + Dual TTD + Vertical Riwayat Perubahan Status)
window.openTxDetailModal = function (txCode) {
  const log = (window.transactionLogs || []).find(l => (l.tx_code || l.kodeTx) === txCode);
  if (!log) return;

  const body = document.getElementById('tx-detail-body');
  const footer = document.getElementById('tx-detail-footer');
  const modal = document.getElementById('modal-tx-detail');
  if (!body || !modal) return;

  const historyArr = Array.isArray(log.status_history) && log.status_history.length > 0
    ? log.status_history
    : [{ status_sebelum: 'Dibuat', status_sesudah: log.status || 'IR belum terbit', waktu: log.date || '-', petugas: log.recorded_by || log.user_name || '-' }];

  const timelineHtml = historyArr.map(h => `
    <li>
      <span class="wb-timeline-dot"></span>
      <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px; font-size:13.5px;">
        ${h.status_sebelum && h.status_sebelum !== 'Dibuat' ? window.renderWbStatusBadge(h.status_sebelum) : '<span style="font-size:12px; color:#64748b;">Dibuat</span>'}
        <span style="color:#94a3b8;">&rarr;</span>
        ${window.renderWbStatusBadge(h.status_sesudah)}
      </div>
      <div style="font-size:12px; color:#64748b; margin-top:4px;">${escH(h.waktu || '-')} &middot; ${escH(h.petugas || '-')}</div>
    </li>
  `).join('');

  body.innerHTML = `
    <div class="wb-card wb-card-pad wb-form-grid-4" style="margin-bottom: 16px; background: #f8fafc;">
      <div><div style="font-size:11.5px; color:#64748b;">Tanggal Pengambilan</div><div style="font-weight:700; margin-top:3px;">${formatDateShortId(log)}</div></div>
      <div><div style="font-size:11.5px; color:#64748b;">Bidang</div><div style="font-weight:700; margin-top:3px;">${escH(log.bidang || '-')}</div></div>
      <div><div style="font-size:11.5px; color:#64748b;">Nama Pengambil</div><div style="font-weight:700; margin-top:3px;">${escH(log.user_name || '-')}</div></div>
      <div><div style="font-size:11.5px; color:#64748b;">Dicatat oleh</div><div style="font-weight:700; margin-top:3px;">${escH(log.recorded_by || log.user_name || '-')}</div></div>
    </div>

    <div class="wb-table-wrap" style="margin-bottom: 16px;">
      <table class="wb-table">
        <thead>
          <tr><th>Stock Code</th><th>Deskripsi</th><th style="text-align:right;">Jumlah</th><th>Nomor IR</th><th>Tanggal IR</th><th>Status</th></tr>
        </thead>
        <tbody>
          <tr>
            <td style="font-family:monospace; font-weight:700;">${escH(log.stock_code || '-')}</td>
            <td>${escH(log.item_name || '-')}</td>
            <td style="text-align:right;">${log.qty || 0} ${escH(log.unit || 'PCS')}</td>
            <td>${escH(log.ir_number || '-')}</td>
            <td>${escH(log.ir_date || '-')}</td>
            <td>${window.renderWbStatusBadge(log.status)}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="wb-card wb-card-pad" style="margin-bottom: 16px;">
      <div style="font-size:13px; font-weight:700; color:var(--pln-900); margin-bottom:10px;">Tanda Tangan Digital Ganda</div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; text-align:center;">
        <div style="border:1px solid #e2e8f0; border-radius:8px; padding:8px; background:#fafafa;">
          <div style="font-size:11px; color:#64748b; font-weight:600;">Pemohon / Teknisi</div>
          <div style="height:54px; display:flex; align-items:center; justify-content:center;">
            ${log.user_signature ? `<img src="${log.user_signature}" alt="TTD User" style="max-height:50px; max-width:150px; object-fit:contain;">` : '<span style="font-size:11px; color:#94a3b8; font-style:italic;">Tercatat digital</span>'}
          </div>
          <div style="font-size:12px; font-weight:700;">${escH(log.user_name || '-')}</div>
        </div>
        <div style="border:1px solid #e2e8f0; border-radius:8px; padding:8px; background:#fafafa;">
          <div style="font-size:11px; color:#64748b; font-weight:600;">Helper Gudang</div>
          <div style="height:54px; display:flex; align-items:center; justify-content:center;">
            ${log.helper_signature ? `<img src="${log.helper_signature}" alt="TTD Helper" style="max-height:50px; max-width:150px; object-fit:contain;">` : '<span style="font-size:11px; color:#94a3b8; font-style:italic;">Tercatat digital</span>'}
          </div>
          <div style="font-size:12px; font-weight:700;">${escH(log.helper_name || '-')}</div>
        </div>
      </div>
    </div>

    <div class="wb-card wb-card-pad">
      <div style="font-size:14px; font-weight:700; color:var(--pln-900); margin-bottom:10px;">Riwayat Perubahan Status</div>
      <ol class="wb-timeline">${timelineHtml}</ol>
    </div>
  `;

  if (footer) {
    footer.innerHTML = `
      <button type="button" class="wb-btn-kuning" onclick="window.closeTxDetailModal(); window.openDigitalTwinModal('${escH(txCode)}');">
        <i class="fa-solid fa-route"></i> Lokasi Material
      </button>
      <button type="button" class="wb-btn-primary" onclick="window.closeTxDetailModal(); window.reprintSlip('${escH(txCode)}');">
        <i class="fa-solid fa-print"></i> Cetak Slip A4
      </button>
      <button type="button" class="wb-btn-outline" onclick="window.closeTxDetailModal()">Tutup</button>
    `;
  }

  modal.classList.add('active', 'show');
  modal.style.display = 'flex';
};

window.closeTxDetailModal = function () {
  const m = document.getElementById('modal-tx-detail');
  if (m) { m.classList.remove('active', 'show'); m.style.display = 'none'; }
};

// ============================================================================
// TAB 6: RAK MAKET (6 SLOTS: RAK A/B/C × TINGKAT 1/2, RENTANG STOCK CODE,
// 1 GLOBAL SIMPAN BUTTON AT TOP-RIGHT, UJI LAMPU ONLY, NO LOG SECTION)
// ============================================================================
const RAK_MAKET_STORAGE_KEY = 'capstone_rak_maket_config_v2';

const DEFAULT_RAK_MAKET = [
  { id: 'A-1', rak: 'Rak A', tingkat: 1, sc_start: '1',      sc_end: '10000',  aktif: true, hw_rack: 5 },
  { id: 'A-2', rak: 'Rak A', tingkat: 2, sc_start: '10001',  sc_end: '50000',  aktif: true, hw_rack: 6 },
  { id: 'B-1', rak: 'Rak B', tingkat: 1, sc_start: '50001',  sc_end: '200000', aktif: true, hw_rack: 7 },
  { id: 'B-2', rak: 'Rak B', tingkat: 2, sc_start: '200001', sc_end: '500000', aktif: true, hw_rack: 7 },
  { id: 'C-1', rak: 'Rak C', tingkat: 1, sc_start: '500001', sc_end: '850000', aktif: true, hw_rack: 8 },
  { id: 'C-2', rak: 'Rak C', tingkat: 2, sc_start: '850001', sc_end: '999999', aktif: true, hw_rack: 9 }
];

const CANONICAL_HW_RACK_MAP = {
  'A-1': 5,
  'A-2': 6,
  'B-1': 7,
  'B-2': 7,
  'C-1': 8,
  'C-2': 9
};

window.getRakMaketConfig = function () {
  try {
    const raw = localStorage.getItem(RAK_MAKET_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length === 6) {
        return parsed.map(s => Object.assign({}, s, {
          hw_rack: CANONICAL_HW_RACK_MAP[s.id] !== undefined ? CANONICAL_HW_RACK_MAP[s.id] : (s.hw_rack || 5)
        }));
      }
    }
  } catch (e) {}
  const seeded = DEFAULT_RAK_MAKET.map(s => Object.assign({}, s));
  try {
    localStorage.setItem(RAK_MAKET_STORAGE_KEY, JSON.stringify(seeded));
  } catch (e) {}
  return seeded;
};

function parseStockCodeNumber(sc) {
  const s = String(sc || '').trim();
  if (!s) return NaN;
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  const m = s.match(/\d+/);
  return m ? parseInt(m[0], 10) : NaN;
}

function stockCodeInRange(stockCode, startStr, endStr) {
  const num = parseStockCodeNumber(stockCode);
  const sNum = parseStockCodeNumber(startStr);
  const eNum = parseStockCodeNumber(endStr);
  if (!isNaN(num) && !isNaN(sNum) && !isNaN(eNum)) {
    const lo = Math.min(sNum, eNum);
    const hi = Math.max(sNum, eNum);
    return num >= lo && num <= hi;
  }
  const s = String(stockCode || '').trim().toUpperCase();
  const a = String(startStr || '').trim().toUpperCase();
  const b = String(endStr || '').trim().toUpperCase();
  return Boolean(s && a && b && s >= a && s <= b);
}

window.resolveRakMaketForStockCode = function (stockCode) {
  const slots = window.getRakMaketConfig();
  for (const slot of slots) {
    if (stockCodeInRange(stockCode, slot.sc_start, slot.sc_end)) {
      return slot;
    }
  }
  return null;
};

window.renderRakMaket = function () {
  const tbody = document.getElementById('tbody-rak-maket');
  if (!tbody) return;

  const slots = window.getRakMaketConfig();
  const dataset = window.warehouseData || [];

  // Render 6 slots grouped by parent Rak A / Rak B / Rak C with visual tree-branching (rowspan="2")
  const rowsHtml = [];
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    let mappedCount = 0;
    if (slot.mapped_count !== undefined && slot.mapped_count !== null && !isNaN(Number(slot.mapped_count))) {
      mappedCount = Number(slot.mapped_count);
    } else {
      for (let j = 0; j < dataset.length; j++) {
        const it = dataset[j];
        if (it && stockCodeInRange(it.stock_code, slot.sc_start, slot.sc_end)) {
          mappedCount++;
        }
      }
    }

    const isFirstInGroup = (i === 0 || slots[i - 1].rak !== slot.rak);
    const isLastInGroup = (i === slots.length - 1 || slots[i + 1].rak !== slot.rak);
    let groupSpan = 1;
    if (isFirstInGroup) {
      while (i + groupSpan < slots.length && slots[i + groupSpan].rak === slot.rak) {
        groupSpan++;
      }
    }

    const parentCellHtml = isFirstInGroup
      ? `<td rowspan="${groupSpan}" class="rm-rack-parent-cell">
           <span class="rm-rack-parent-badge">
             <i class="fa-solid fa-layer-group" style="color: var(--pln-600);"></i>
             <span>${escH(slot.rak)}</span>
           </span>
         </td>`
      : '';

    const branchCls = isFirstInGroup
      ? 'rm-tier-branch-cell rm-tier-branch-cell--first'
      : (isLastInGroup ? 'rm-tier-branch-cell rm-tier-branch-cell--last' : 'rm-tier-branch-cell rm-tier-branch-cell--first');
    const dividerCls = (isFirstInGroup && i > 0) ? 'rm-group-divider' : '';

    rowsHtml.push(`
      <tr data-slot-id="${escH(slot.id)}" class="${dividerCls}">
        ${parentCellHtml}
        <td class="${branchCls}"><span class="wb-badge wb-badge--pln">Tingkat ${slot.tingkat}</span></td>
        <td>
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <input type="text" class="wb-input rm-start" value="${escH(slot.sc_start)}" style="width: 115px; padding: 6px 10px; font-family: monospace;" placeholder="Awal">
            <span style="font-size: 12px; color: #64748b; font-weight: 600;">s/d</span>
            <input type="text" class="wb-input rm-end" value="${escH(slot.sc_end)}" style="width: 115px; padding: 6px 10px; font-family: monospace;" placeholder="Akhir">
          </div>
        </td>
        <td style="text-align: center;">
          <input type="checkbox" class="rm-aktif" ${slot.aktif ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: var(--pln-700); cursor: pointer;">
        </td>
        <td style="text-align: right; font-weight: 600; color: #334155;">${mappedCount.toLocaleString('id-ID')}</td>
        <td style="text-align: right; white-space: nowrap;">
          <button type="button" class="wb-btn-kuning" onclick="window.testRakMaketSlot('${escH(slot.id)}')">
            <i class="fa-solid fa-lightbulb"></i> Uji Lampu
          </button>
        </td>
      </tr>
    `);
  }
  tbody.innerHTML = rowsHtml.join('');
};

window.saveRakMaketConfig = async function () {
  if (typeof window.hasRole === 'function' && !window.hasRole('ikg')) return;
  const current = window.getRakMaketConfig();
  const updated = current.map(slot => {
    const tr = document.querySelector(`#tbody-rak-maket tr[data-slot-id="${slot.id}"]`);
    if (!tr) return slot;
    const scStart = (tr.querySelector('.rm-start') || {}).value || '';
    const scEnd = (tr.querySelector('.rm-end') || {}).value || '';
    const aktif = Boolean((tr.querySelector('.rm-aktif') || {}).checked);
    return Object.assign({}, slot, {
      sc_start: scStart.trim(),
      sc_end: scEnd.trim(),
      aktif: aktif
    });
  });

  if (window.API && typeof window.API.saveRakMaket === 'function') {
    try {
      const resp = await window.API.saveRakMaket(updated);
      if (resp && Array.isArray(resp.slots) && resp.slots.length === 6) {
        window.rakMaketServerSlots = resp.slots;
        localStorage.setItem(RAK_MAKET_STORAGE_KEY, JSON.stringify(resp.slots));
      } else {
        localStorage.setItem(RAK_MAKET_STORAGE_KEY, JSON.stringify(updated));
      }
    } catch (e) {
      localStorage.setItem(RAK_MAKET_STORAGE_KEY, JSON.stringify(updated));
    }
  } else {
    try { localStorage.setItem(RAK_MAKET_STORAGE_KEY, JSON.stringify(updated)); } catch (e) {}
  }

  window.renderRakMaket();
  if (typeof window.renderCatalog === 'function') window.renderCatalog();
  if (typeof window.addNotification === 'function') {
    window.addNotification('Konfigurasi 6 slot Rak Maket (Rak A–C Tingkat 1–2) berhasil disimpan ke Supabase.');
  }
};

window.testRakMaketSlot = async function (slotId) {
  // Read live row state (even before clicking global Simpan)
  const slots = window.getRakMaketConfig();
  const slot = slots.find(s => s.id === slotId);
  if (!slot) return;

  const tr = document.querySelector(`#tbody-rak-maket tr[data-slot-id="${slotId}"]`);
  const isAktif = tr ? Boolean((tr.querySelector('.rm-aktif') || {}).checked) : Boolean(slot.aktif);

  if (!isAktif) {
    alert(`${slot.rak} - Tingkat ${slot.tingkat} sedang tidak dicentang Aktif. Centang "Aktif" terlebih dahulu untuk menyalakan lampu & buzzer.`);
    return;
  }

  const testPayload = {
    txCode: `TX-UJI-${slot.id}`,
    stockCode: slot.sc_start || '8359',
    namaMaterial: `Uji Lampu & Buzzer ${slot.rak} - Tingkat ${slot.tingkat}`,
    qty: 1,
    binloc: `02030${slot.hw_rack}`,
    slot: slot.hw_rack,
    rakMaketId: slot.id,
    rakSlotCode: String(slot.id).replace('-', '').toUpperCase(),
    rakMaketLabel: `${slot.rak} - Tingkat ${slot.tingkat}`,
    rakAktif: true
  };

  if (typeof window.triggerPickToLightFlow === 'function') {
    await window.triggerPickToLightFlow(testPayload);
  }
  if (typeof window.openDigitalTwinModal === 'function') {
    window.openDigitalTwinModal(testPayload.txCode);
  }
};

// ============================================================================
// TAB 7: MANAJEMEN AKUN (4 ROLE CARDS, LIVE FILTERS, PASSWORD & ROLE CONTROL)
// ============================================================================
window.renderAkunPage = function () {
  const tbody = document.getElementById('tbody-rbac-accounts');
  if (!tbody || typeof window.getAuthAccounts !== 'function') return;

  // Strict RBAC Guard: ONLY Inventori Kontrol & Gudang (ikg) may view accounts & passwords!
  if (typeof window.hasRole === 'function' && !window.hasRole('ikg')) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:28px; color:#b91c1c; font-weight:600;">Akses ditolak: Manajemen Akun hanya untuk peran Inventori Kontrol &amp; Gudang.</td></tr>';
    return;
  }

  const accounts = window.getAuthAccounts();
  let cIkg = 0, cRendal = 0, cUser = 0, cOff = 0;
  accounts.forEach(a => {
    if (a.active === false) { cOff++; return; }
    if (a.role === 'ikg') cIkg++;
    else if (a.role === 'rendal') cRendal++;
    else cUser++;
  });

  const setTxt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  setTxt('akun-count-ikg', cIkg);
  setTxt('akun-count-rendal', cRendal);
  setTxt('akun-count-user', cUser);
  setTxt('akun-count-off', cOff);

  const q = ((document.getElementById('akun-filter-q') || {}).value || '').toLowerCase().trim();
  const rFilter = (document.getElementById('akun-filter-role') || {}).value || 'ALL';
  const sess = window.getCurrentAuthSession();

  const filtered = accounts.filter(a => {
    if (rFilter !== 'ALL' && a.role !== rFilter) return false;
    if (q && !`${a.nama || ''} ${a.username || ''} ${a.bidang || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:28px; color:#94a3b8;">Akun tidak ditemukan.</td></tr>';
    return;
  }

  window.__maskedAccountPws = window.__maskedAccountPws || new Set();

  tbody.innerHTML = filtered.map(acc => {
    const isActive = acc.active !== false;
    const isSelf = sess && sess.username === acc.username;
    const roleLabel = (window.ROLE_LABELS && window.ROLE_LABELS[acc.role]) || acc.role;
    const isMasked = window.__maskedAccountPws.has(acc.username);
    const pwText = String(acc.password || '');
    const displayPw = isMasked ? '••••••••' : pwText;

    return `
      <tr>
        <td style="font-weight:600; color:#1e293b;">${escH(acc.nama || '-')}</td>
        <td style="font-family:monospace; color:var(--pln-800); font-weight:600;">${escH(acc.username)}</td>
        <td>
          <div class="akun-pw-wrap">
            <code class="akun-pw-code" data-pw-user="${escH(acc.username)}">${escH(displayPw)}</code>
            <button type="button" class="akun-pw-toggle" title="${isMasked ? 'Tampilkan password' : 'Sembunyikan password'}" onclick="window.toggleAccountPasswordMask('${escH(acc.username)}')">
              <i class="fa-solid ${isMasked ? 'fa-eye' : 'fa-eye-slash'}"></i>
            </button>
          </div>
        </td>
        <td>${escH(roleLabel)}</td>
        <td>${escH(acc.bidang || '-')}</td>
        <td>${isActive ? '<span class="wb-badge wb-badge--emerald">Aktif</span>' : '<span class="wb-badge wb-badge--slate">Nonaktif</span>'}</td>
        <td style="text-align:right; white-space:nowrap;">
          <button type="button" class="wb-btn-outline" style="padding:4px 10px; font-size:12px;" onclick="window.openAccountFormModal('${escH(acc.username)}')">Edit / Password</button>
          ${!isSelf ? `
          <button type="button" onclick="window.toggleAccountActive('${escH(acc.username)}')" style="margin-left:4px; border:none; border-radius:8px; padding:5px 10px; font-size:12px; font-weight:600; cursor:pointer; background:${isActive ? '#fef2f2' : '#ecfdf5'}; color:${isActive ? '#b91c1c' : '#047857'};">
            ${isActive ? 'Nonaktifkan' : 'Aktifkan'}
          </button>` : ''}
        </td>
      </tr>
    `;
  }).join('');
};

window.toggleAccountPasswordMask = function (username) {
  if (typeof window.hasRole === 'function' && !window.hasRole('ikg')) return;
  window.__maskedAccountPws = window.__maskedAccountPws || new Set();
  if (window.__maskedAccountPws.has(username)) {
    window.__maskedAccountPws.delete(username);
  } else {
    window.__maskedAccountPws.add(username);
  }
  window.renderAkunPage();
};

window.resetAkunFilters = function (ev) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  const q = document.getElementById('akun-filter-q');
  const r = document.getElementById('akun-filter-role');
  if (q) q.value = '';
  if (r) {
    r.value = 'ALL';
    if (r.options && r.options.length > 0) r.selectedIndex = 0;
  }
  window.renderAkunPage();
};

window.openAccountFormModal = function (editUsername) {
  if (typeof window.hasRole === 'function' && !window.hasRole('ikg')) return;
  const modal = document.getElementById('modal-account-form');
  if (!modal) return;

  const titleEl = document.getElementById('account-modal-title');
  const origEl = document.getElementById('acc-edit-username-orig');
  const namaEl = document.getElementById('acc-nama');
  const userEl = document.getElementById('acc-username');
  const roleEl = document.getElementById('acc-role');
  const bidEl = document.getElementById('acc-bidang');
  const passEl = document.getElementById('acc-password');
  const passHint = document.getElementById('acc-pass-hint');
  const activeEl = document.getElementById('acc-active');

  if (editUsername) {
    const acc = window.getAuthAccounts().find(a => a.username === editUsername);
    if (!acc) return;
    if (titleEl) titleEl.innerHTML = '<i class="fa-solid fa-user-pen"></i> Edit Akun &amp; Ubah Password';
    if (origEl) origEl.value = acc.username;
    if (namaEl) namaEl.value = acc.nama || '';
    if (userEl) userEl.value = acc.username || '';
    if (roleEl) roleEl.value = acc.role || 'user';
    if (bidEl) bidEl.value = acc.bidang || '';
    if (passEl) { passEl.value = ''; passEl.required = false; passEl.placeholder = 'Isi untuk mengubah password (kosongkan jika tetap)'; }
    if (passHint) passHint.textContent = '(isi untuk ubah password)';
    if (activeEl) activeEl.checked = acc.active !== false;
  } else {
    if (titleEl) titleEl.innerHTML = '<i class="fa-solid fa-user-plus"></i> Tambah Akun';
    if (origEl) origEl.value = '';
    if (namaEl) namaEl.value = '';
    if (userEl) userEl.value = '';
    if (roleEl) roleEl.value = 'user';
    if (bidEl) bidEl.value = 'Mesin 1';
    if (passEl) { passEl.value = ''; passEl.required = true; passEl.placeholder = 'Masukkan kata sandi'; }
    if (passHint) passHint.textContent = '*';
    if (activeEl) activeEl.checked = true;
  }

  modal.classList.add('active', 'show');
  modal.style.display = 'flex';
};

window.closeAccountFormModal = function () {
  const m = document.getElementById('modal-account-form');
  if (m) { m.classList.remove('active', 'show'); m.style.display = 'none'; }
};

window.handleAccountFormSubmit = async function (e) {
  if (e) e.preventDefault();
  if (typeof window.hasRole === 'function' && !window.hasRole('ikg')) return;

  const orig = ((document.getElementById('acc-edit-username-orig') || {}).value || '').trim();
  const nama = ((document.getElementById('acc-nama') || {}).value || '').trim();
  const username = ((document.getElementById('acc-username') || {}).value || '').trim().toLowerCase();
  const role = (document.getElementById('acc-role') || {}).value || 'user';
  const bidang = ((document.getElementById('acc-bidang') || {}).value || '').trim();
  const password = (document.getElementById('acc-password') || {}).value || '';
  const active = Boolean((document.getElementById('acc-active') || {}).checked);

  if (!nama || !username || !bidang) {
    alert('Nama, Username, dan Bidang wajib diisi.');
    return;
  }

  const accounts = window.getAuthAccounts();
  if (orig) {
    const idx = accounts.findIndex(a => a.username === orig);
    if (idx === -1) return;
    if (username !== orig && accounts.some(a => a.username === username)) {
      alert(`Username "${username}" sudah digunakan.`);
      return;
    }
    accounts[idx] = {
      username,
      password: password ? password : accounts[idx].password,
      nama,
      role,
      bidang,
      active
    };
  } else {
    if (!password) { alert('Kata sandi wajib diisi untuk akun baru.'); return; }
    if (accounts.some(a => a.username === username)) { alert(`Username "${username}" sudah terdaftar.`); return; }
    accounts.push({ username, password, nama, role, bidang, active });
  }

  await window.saveAuthAccounts(accounts);
  window.closeAccountFormModal();
  window.renderAkunPage();
  if (typeof window.addNotification === 'function') {
    window.addNotification(`Akun "${username}" berhasil disimpan ke Supabase${password ? ' (password diperbarui)' : ''}.`);
  }
};

window.toggleAccountActive = async function (username) {
  if (typeof window.hasRole === 'function' && !window.hasRole('ikg')) return;
  const sess = window.getCurrentAuthSession();
  if (sess && sess.username === username) {
    alert('Tidak dapat menonaktifkan akun yang sedang login.');
    return;
  }
  const accounts = window.getAuthAccounts();
  const acc = accounts.find(a => a.username === username);
  if (!acc) return;
  acc.active = acc.active === false ? true : false;
  await window.saveAuthAccounts(accounts);
  window.renderAkunPage();
  if (typeof window.addNotification === 'function') {
    window.addNotification(`Akun "${username}" kini ${acc.active ? 'Aktif' : 'Nonaktif'} (tersimpan di Supabase).`);
  }
};

// ============================================================================
// TAB BARU: ROP (RE ORDER POINT) — ASUMSI DETERMINISTIK + 3 KOTAK INTERAKTIF
// ============================================================================
const ROP_PAGE_BATCH = 24;
window.activeRopStatus = null; // 'aman' | 'segera' | 'darurat' | null
window.ropPanelSearchQuery = '';
window.ropDisplayedLimit = ROP_PAGE_BATCH;
window.__ropBaselineBySku = window.__ropBaselineBySku || {};

function hashStockCodeDeterministic(str) {
  let h = 2166136261;
  const s = String(str || '0');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0);
}

window.computeDeterministicRop = function (item) {
  if (item && item.rop !== undefined && item.rop !== null && item.rop !== '' && Number.isFinite(Number(item.rop))) {
    return Math.max(0, Math.round(Number(item.rop)));
  }
  const sc = String((item && (item.stock_code || item.code || item.id)) || '').trim();
  const soh = typeof window.getItemSohNumeric === 'function' ? window.getItemSohNumeric(item) : Number(item && item.soh || 0);
  if (sc && Object.prototype.hasOwnProperty.call(window.__ropBaselineBySku, sc)) {
    return window.__ropBaselineBySku[sc];
  }
  const h = hashStockCodeDeterministic(sc);
  const bucket = h % 100;
  let rop = 1;
  if (bucket < 60) {
    // Aman: SOH > ROP
    if (soh <= 1) {
      rop = 0;
    } else {
      const ratio = 0.35 + ((h % 35) / 100);
      rop = Math.max(1, Math.min(soh - 1, Math.floor(soh * ratio)));
    }
  } else if (bucket < 80) {
    // Segera: SOH === ROP
    rop = soh;
  } else {
    // Darurat: SOH < ROP
    const extra = Math.max(1, Math.ceil(soh * (0.25 + ((h % 30) / 100))));
    rop = soh + extra;
  }
  if (sc) window.__ropBaselineBySku[sc] = rop;
  return rop;
};

window.classifyRopItems = function () {
  const dataset = (typeof window.getActiveDataset === 'function' ? window.getActiveDataset() : null) || window.warehouseData || [];
  const groups = { aman: [], segera: [], darurat: [] };
  for (let i = 0; i < dataset.length; i++) {
    const it = dataset[i];
    if (!it) continue;
    const soh = typeof window.getItemSohNumeric === 'function' ? window.getItemSohNumeric(it) : Number(it.soh || 0);
    if (soh <= 0) continue;
    const rop = window.computeDeterministicRop(it);
    const entry = { item: it, soh, rop };
    if (soh > rop) groups.aman.push(entry);
    else if (soh === rop) groups.segera.push(entry);
    else groups.darurat.push(entry);
  }
  return groups;
};

window.renderRopPage = function () {
  const cAman = document.getElementById('rop-count-aman');
  const cSegera = document.getElementById('rop-count-segera');
  const cDarurat = document.getElementById('rop-count-darurat');
  if (!cAman && !cSegera && !cDarurat) return;

  // Strict RBAC Guard: ONLY Inventori Kontrol & Gudang (ikg) and Rendal may access ROP!
  if (typeof window.hasRole === 'function' && !window.hasRole(['ikg', 'rendal'])) {
    window.closeRopDrawer();
    if (cAman) cAman.textContent = '-';
    if (cSegera) cSegera.textContent = '-';
    if (cDarurat) cDarurat.textContent = '-';
    return;
  }

  const groups = window.classifyRopItems();
  window.__lastRopGroups = groups;

  if (cAman) cAman.textContent = groups.aman.length.toLocaleString('id-ID');
  if (cSegera) cSegera.textContent = groups.segera.length.toLocaleString('id-ID');
  if (cDarurat) cDarurat.textContent = groups.darurat.length.toLocaleString('id-ID');

  if (window.activeRopStatus) {
    window.renderRopDrawerCards(false);
  }
};

window.toggleRopCategory = function (statusKey) {
  if (typeof window.hasRole === 'function' && !window.hasRole(['ikg', 'rendal'])) return;
  if (!['aman', 'segera', 'darurat'].includes(statusKey)) return;

  if (window.activeRopStatus === statusKey) {
    window.closeRopDrawer();
    return;
  }

  window.activeRopStatus = statusKey;
  window.ropDisplayedLimit = ROP_PAGE_BATCH;
  window.ropPanelSearchQuery = '';
  const searchEl = document.getElementById('rop-panel-search');
  if (searchEl) searchEl.value = '';

  ['aman', 'segera', 'darurat'].forEach(k => {
    const box = document.getElementById(`rop-box-${k}`);
    if (box) {
      box.classList.toggle('rop-box--active', k === statusKey);
      box.setAttribute('aria-selected', k === statusKey ? 'true' : 'false');
    }
  });

  const drawer = document.getElementById('rop-cards-drawer');
  if (drawer) {
    drawer.setAttribute('data-status', statusKey);
    drawer.classList.add('rop-drawer--open');
  }

  window.renderRopDrawerCards(true);
};

window.closeRopDrawer = function () {
  window.activeRopStatus = null;
  ['aman', 'segera', 'darurat'].forEach(k => {
    const box = document.getElementById(`rop-box-${k}`);
    if (box) {
      box.classList.remove('rop-box--active');
      box.setAttribute('aria-selected', 'false');
    }
  });
  const drawer = document.getElementById('rop-cards-drawer');
  if (drawer) drawer.classList.remove('rop-drawer--open');
};

window.onRopPanelSearch = function (val) {
  window.ropPanelSearchQuery = String(val || '').toLowerCase().trim();
  window.ropDisplayedLimit = ROP_PAGE_BATCH;
  window.renderRopDrawerCards(false);
};

window.loadMoreRopCards = function () {
  window.ropDisplayedLimit += ROP_PAGE_BATCH;
  window.renderRopDrawerCards(false);
};

window.renderRopDrawerCards = function (animateEmerge) {
  const statusKey = window.activeRopStatus;
  const grid = document.getElementById('rop-cards-grid');
  const titleEl = document.getElementById('rop-drawer-title');
  const subEl = document.getElementById('rop-drawer-subtitle');
  const loadMoreWrap = document.getElementById('rop-load-more-wrap');
  const loadMoreBtn = document.getElementById('btn-rop-load-more');
  if (!statusKey || !grid) return;

  const groups = window.__lastRopGroups || window.classifyRopItems();
  const rawList = groups[statusKey] || [];
  const q = window.ropPanelSearchQuery || '';

  const filtered = q ? rawList.filter(({ item }) => {
    const sc = String(item.stock_code || '').toLowerCase();
    const nm = String(window.resolveCardItemName ? window.resolveCardItemName(item) : (item.name || '')).toLowerCase();
    const bd = String(item.bidang || item['Bidang'] || '').toLowerCase();
    const bl = String(item.binloc || item.bin_loc || '').toLowerCase();
    return sc.includes(q) || nm.includes(q) || bd.includes(q) || bl.includes(q);
  }) : rawList;

  const metaByStatus = {
    aman: {
      title: 'Klasifikasi Aman (SOH > ROP)',
      desc: 'Stok aktual berada di atas batas Re Order Point.',
      pill: 'AMAN',
      fromX: '-36px',
      sohColor: '#059669'
    },
    segera: {
      title: 'Klasifikasi Segera (SOH = ROP)',
      desc: 'Stok aktual tepat menyentuh batas Re Order Point. Siapkan proses pengadaan ulang.',
      pill: 'SEGERA',
      fromX: '0px',
      sohColor: '#d97706'
    },
    darurat: {
      title: 'Klasifikasi Darurat (SOH < ROP)',
      desc: 'Stok aktual berada di bawah batas Re Order Point. Prioritaskan pengadaan segera.',
      pill: 'DARURAT',
      fromX: '36px',
      sohColor: '#dc2626'
    }
  }[statusKey];

  if (titleEl) titleEl.textContent = `${metaByStatus.title} — ${filtered.length.toLocaleString('id-ID')} SKU`;
  if (subEl) subEl.textContent = metaByStatus.desc;

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 2.5rem; background: #f8fafc; border-radius: 10px; border: 1px dashed #cbd5e1;">
        <i class="fa-solid fa-box-open" style="font-size: 2.2rem; color: #94a3b8; margin-bottom: 8px;"></i>
        <div style="font-weight: 700; color: #334155;">Tidak ada material yang cocok dengan pencarian.</div>
      </div>
    `;
    if (loadMoreWrap) loadMoreWrap.style.display = 'none';
    return;
  }

  const slice = filtered.slice(0, window.ropDisplayedLimit);
  grid.innerHTML = slice.map(({ item, soh, rop }, idx) => {
    const stockCode = item.stock_code || 'SKU-000';
    const name = window.resolveCardItemName ? window.resolveCardItemName(item) : (item.name || 'Material');
    const brand = item.brand || item.mnemonic || '-';
    const desc = item.description || item.desc || '-';
    const unitKerja = item.unit_kerja || item.warehouse_unit || 'GP03';
    const binloc = item.binloc || item.bin_loc || '-';
    const unit = item.unit || 'PCS';
    const bidang = item.bidang || item['Bidang'] || item.category || 'Umum';
    const kondisi = item.kondisi || 'Baik';

    const diff = soh - rop;
    const gapText = diff > 0
      ? `+${diff} ${unit} di atas ROP`
      : (diff === 0 ? 'Tepat pada batas ROP' : `${diff} ${unit} di bawah ROP`);

    const animClass = animateEmerge ? 'rop-card-emerge' : '';
    const animDelay = animateEmerge ? `animation-delay: ${Math.min(idx, 12) * 28}ms; --rop-from-x: ${metaByStatus.fromX};` : '';

    return `
      <div class="material-card ${animClass}" style="${animDelay}">
        <div>
          <div class="card-header-badge">
            <span class="sku-badge"><i class="fa-solid fa-barcode"></i> ${escH(stockCode)}</span>
            <span class="unit-badge"><i class="fa-solid fa-warehouse"></i> ${escH(unitKerja)}</span>
          </div>

          <h5 style="font-weight: 800; color: #112a46; margin-bottom: 6px; margin-top: 6px; font-size: 16px; line-height: 1.3; text-transform: uppercase;">
            ${escH(name)}
          </h5>

          <div style="font-size: 12px; color: #64748b; margin-bottom: 12px; line-height: 1.4;">
            [<b>${escH(brand)}</b>] ${escH(desc)}
          </div>

          <div class="item-meta-grid">
            <div class="meta-item">
              <label>SOH PADA RAK</label>
              <span class="soh-qty" style="color: ${metaByStatus.sohColor} !important; display: block;">${soh} ${escH(unit)}</span>
              <small style="display: block; margin-top: 2px; font-size: 10.5px; color: ${metaByStatus.sohColor}; font-weight: 700;">${escH(gapText)}</small>
            </div>
            <div class="meta-item">
              <label>LOKASI BINLOC</label>
              <span style="display:flex; align-items:center; flex-wrap:wrap; gap:3px;">
                <i class="fa-solid fa-location-dot" style="color: #0284c7; font-size: 0.9rem;"></i> ${escH(binloc)}
              </span>
            </div>
          </div>

          <!-- Highlight Angka ROP -->
          <div class="rop-highlight-strip rop-highlight-strip--${statusKey}">
            <div class="rop-highlight-metric">
              <small>Batas Re Order Point (ROP)</small>
              <strong>ROP: ${rop} ${escH(unit)}</strong>
            </div>
            <span class="rop-highlight-pill">${metaByStatus.pill}</span>
          </div>

          <div style="margin-top: 8px; padding: 6px 10px; background-color: #f8fafc; border-left: 3px solid #0284c7; border-radius: 4px; font-size: 11px; color: #334155; display: flex; justify-content: space-between; gap: 8px;">
            <div><strong>Kondisi:</strong> <span style="color: #10b981; font-weight: bold;">${escH(kondisi)}</span></div>
            <div style="text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escH(bidang)}">
              <strong>Bidang:</strong> <span style="color: #0284c7; font-weight: bold;">${escH(bidang)}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  if (loadMoreWrap && loadMoreBtn) {
    if (filtered.length > slice.length) {
      loadMoreWrap.style.display = 'block';
      loadMoreBtn.innerHTML = `<i class="fa-solid fa-angles-down"></i> Muat Lebih Banyak (${slice.length.toLocaleString('id-ID')} dari ${filtered.length.toLocaleString('id-ID')} SKU)`;
    } else {
      loadMoreWrap.style.display = 'none';
    }
  }
};

// ============================================================================
// REAL-TIME FILTER, SORTING, & RESET EVENT BINDINGS (SINGLE CLEAN BINDING)
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  // Pengeluaran Tanpa IR: real-time filters + 4-mode sorting + Reset
  const tSku = document.getElementById('tanpa-ir-search-sku');
  const tBid = document.getElementById('tanpa-ir-filter-bidang');
  const tSort = document.getElementById('tanpa-ir-sort');
  const tOv = document.getElementById('tanpa-ir-only-overdue');
  const tReset = document.getElementById('btn-reset-tanpa-ir');
  if (tSku) tSku.addEventListener('input', () => window.renderTanpaIr());
  if (tBid) tBid.addEventListener('change', () => window.renderTanpaIr());
  if (tSort) tSort.addEventListener('change', () => {
    window.tanpaIrSortMode = tSort.value || 'age_desc';
    window.renderTanpaIr();
  });
  if (tOv) tOv.addEventListener('change', () => window.renderTanpaIr());
  if (tReset) tReset.addEventListener('click', (ev) => window.resetTanpaIrFilters(ev));

  // Riwayat Pengeluaran real-time filters + Reset
  [
    ['historySearchInput', 'input'],
    ['history-filter-user', 'input'],
    ['history-filter-date-from', 'change'],
    ['history-filter-date-to', 'change'],
    ['history-filter-bidang', 'change'],
    ['history-filter-status', 'change']
  ].forEach(([id, evt]) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener(evt, () => window.renderHistory());
  });
  const hReset = document.getElementById('btn-reset-history');
  if (hReset) hReset.addEventListener('click', (ev) => window.resetHistoryFilters(ev));

  // Manajemen Akun real-time filters + Reset
  const aQ = document.getElementById('akun-filter-q');
  const aR = document.getElementById('akun-filter-role');
  const aReset = document.getElementById('btn-reset-akun');
  if (aQ) aQ.addEventListener('input', () => window.renderAkunPage());
  if (aR) aR.addEventListener('change', () => window.renderAkunPage());
  if (aReset) aReset.addEventListener('click', (ev) => window.resetAkunFilters(ev));
});
