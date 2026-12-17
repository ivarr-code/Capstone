/**
 * 4-Step Urgent Item Pickup Workflow Module
 * Capstone Smart Warehouse Dashboard
 * Features HTML5 Digital Canvas Signature & Printable Receipt Slip
 * 100% Localhost Atomic SOH Deduction & Persistence
 */

let userCanvas, userCtx, isDrawingUser = false;
let helperCanvas, helperCtx, isDrawingHelper = false;
let currentSlipStockCode = '';
let currentSlipUserName = '';
let currentSlipDateFormatted = '';

window.bindCanvasEvents = function (canvas, ctx) {
  let drawing = false;

  const getPos = (e) => {
    const rect = canvas.getBoundingClientRect();
    let clientX = e.clientX;
    let clientY = e.clientY;

    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    }

    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  };

  const startDraw = (e) => {
    drawing = true;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    e.preventDefault();
  };

  const draw = (e) => {
    if (!drawing) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    e.preventDefault();
  };

  const stopDraw = () => {
    drawing = false;
  };

  canvas.onmousedown = startDraw;
  canvas.onmousemove = draw;
  canvas.onmouseup = stopDraw;
  canvas.onmouseleave = stopDraw;

  canvas.ontouchstart = startDraw;
  canvas.ontouchmove = draw;
  canvas.ontouchend = stopDraw;
};

// ==============================================================
// STEP 1: OPEN URGENT PICKUP MODAL
// ==============================================================
window.openUrgentModal = function (itemId) {
  const dataset = (typeof window.getActiveDataset === 'function' ? window.getActiveDataset() : null) || window.warehouseData || [];
  const item = dataset.find(i => String(i.id) === String(itemId) || String(i.stock_code) === String(itemId));

  if (!item) {
    alert("Data material tidak ditemukan!");
    return;
  }

  const currentSoh = parseInt(item.soh !== undefined ? item.soh : 0, 10);
  if (currentSoh <= 0) {
    alert("Stok barang ini sedang habis (SOH = 0). Tidak dapat melakukan pengambilan.");
    return;
  }

  window.currentActiveItem = item;
  window.currentTxDraft = {
    itemId: item.id,
    stockCode: item.stock_code,
    itemName: window.resolveCardItemName ? window.resolveCardItemName(item) : item.name,
    unit: item.unit || 'PCS',
    binLoc: item.binloc || '-',
    warehouseUnit: item.unit_kerja || 'Unit 1&2',
    soh: currentSoh
  };

  // Populate UI
  const elStockCode = document.getElementById('urgentStockCode');
  const elUnit = document.getElementById('urgentWarehouseUnit');
  const elName = document.getElementById('urgentItemName');
  const elDesc = document.getElementById('urgentBrandDesc');
  const elSoh = document.getElementById('urgentSoh');
  const elBinloc = document.getElementById('urgentBinloc');
  const elBinlocInput = document.getElementById('urgentBinlocInput');
  const elQty = document.getElementById('urgentQtyTaken');
  const elDate = document.getElementById('urgentDate');
  const elHelper = document.getElementById('urgentHelperName');

  if (elStockCode) elStockCode.textContent = item.stock_code;
  if (elUnit) elUnit.textContent = item.unit_kerja || 'Unit 1&2';
  if (elName) elName.textContent = window.resolveCardItemName ? window.resolveCardItemName(item) : item.name;
  if (elDesc) elDesc.textContent = `[${item.brand || '-'}] ${item.description || '-'}`;
  if (elSoh) elSoh.textContent = `${currentSoh} ${item.unit || 'PCS'}`;
  if (elBinloc) elBinloc.textContent = item.binloc || '-';
  if (elBinlocInput) elBinlocInput.value = item.binloc || '-';

  if (elQty) {
    elQty.value = 1;
    elQty.max = currentSoh;
  }

  const nowStr = new Date().toLocaleString('id-ID');
  if (elDate) elDate.value = nowStr;

  // Populate helper options
  if (elHelper) {
    elHelper.innerHTML = `
      <option value="Ahmad Fauzi (Helper Unit 1-2)">Ahmad Fauzi (Helper Unit 1-2)</option>
      <option value="Slamet Riyadi (Helper Unit 9)">Slamet Riyadi (Helper Unit 9)</option>
      <option value="Bambang Supriyanto (Helper Logistik)">Bambang Supriyanto (Helper Logistik)</option>
    `;
  }

  // Populate User Datalist
  if (typeof window.renderDatalistUser === 'function') {
    window.renderDatalistUser();
  }

  const modal = document.getElementById('urgentModal');
  if (modal) {
    modal.classList.add('active', 'show');
    modal.style.display = 'flex';
  }
};

window.closeUrgentModal = function () {
  const modal = document.getElementById('urgentModal');
  if (modal) {
    modal.classList.remove('active', 'show');
    modal.style.display = 'none';
  }
};

// ==============================================================
// STEP 1 -> STEP 2: SUBMIT FORM & PROCEED TO USER SIGNATURE
// ==============================================================
window.handleUrgentFormSubmit = function (e) {
  if (e) e.preventDefault();

  const userNameInput = document.getElementById('urgentUserName');
  const helperSelect = document.getElementById('urgentHelperName');
  const qtyInput = document.getElementById('urgentQtyTaken');
  const bidangSelect = document.getElementById('urgentBidang');
  const dateInput = document.getElementById('urgentDate');

  const userName = userNameInput ? userNameInput.value.trim() : '';
  const helperName = helperSelect ? helperSelect.value : 'Helper';
  const qty = parseInt(qtyInput ? qtyInput.value : 1, 10);
  const bidang = bidangSelect ? bidangSelect.value : 'Pemeliharaan';
  const dispatchDate = dateInput ? dateInput.value : new Date().toLocaleString('id-ID');

  if (!userName) {
    alert("Harap masukkan nama pemohon/user yang mengambil!");
    return;
  }

  const currentSoh = window.currentTxDraft.soh || 0;
  if (qty <= 0 || qty > currentSoh) {
    alert(`Kuantitas tidak valid! Stok tersedia saat ini: ${currentSoh}`);
    return;
  }

  // Save to draft
  window.currentTxDraft.userName = userName;
  window.currentTxDraft.helperName = helperName;
  window.currentTxDraft.qtyTaken = qty;
  window.currentTxDraft.userBidang = bidang;
  window.currentTxDraft.dispatchDate = dispatchDate;

  // Close Step 1 Modal
  window.closeUrgentModal();

  // Open Step 2 User Signature Modal
  window.openUserSignatureModal();
};

// ==============================================================
// STEP 2: USER SIGNATURE MODAL
// ==============================================================
window.openUserSignatureModal = function () {
  const modal = document.getElementById('sigUserModal');
  if (modal) {
    modal.classList.add('active', 'show');
    modal.style.display = 'flex';
  }

  userCanvas = document.getElementById('userSigCanvas');
  if (userCanvas) {
    userCanvas.width = 460;
    userCanvas.height = 180;
    userCtx = userCanvas.getContext('2d');
    userCtx.lineWidth = 2.5;
    userCtx.lineCap = 'round';
    userCtx.lineJoin = 'round';
    userCtx.strokeStyle = '#0284c7';
    userCtx.clearRect(0, 0, userCanvas.width, userCanvas.height);
    window.bindCanvasEvents(userCanvas, userCtx);
  }
};

window.closeUserSignatureModal = function () {
  const modal = document.getElementById('sigUserModal');
  if (modal) {
    modal.classList.remove('active', 'show');
    modal.style.display = 'none';
  }
};

window.clearUserSignature = function () {
  if (userCanvas && userCtx) {
    userCtx.clearRect(0, 0, userCanvas.width, userCanvas.height);
  }
};

window.submitUserSignature = function () {
  if (userCanvas) {
    window.currentTxDraft.userSignature = userCanvas.toDataURL('image/png');
  }
  window.closeUserSignatureModal();
  window.openHelperSignatureModal();
};

// ==============================================================
// STEP 3: HELPER SIGNATURE MODAL
// ==============================================================
window.openHelperSignatureModal = function () {
  const modal = document.getElementById('sigHelperModal');
  if (modal) {
    modal.classList.add('active', 'show');
    modal.style.display = 'flex';
  }

  helperCanvas = document.getElementById('helperSigCanvas');
  if (helperCanvas) {
    helperCanvas.width = 460;
    helperCanvas.height = 180;
    helperCtx = helperCanvas.getContext('2d');
    helperCtx.lineWidth = 2.5;
    helperCtx.lineCap = 'round';
    helperCtx.lineJoin = 'round';
    helperCtx.strokeStyle = '#047857';
    helperCtx.clearRect(0, 0, helperCanvas.width, helperCanvas.height);
    window.bindCanvasEvents(helperCanvas, helperCtx);
  }
};

window.closeHelperSignatureModal = function () {
  const modal = document.getElementById('sigHelperModal');
  if (modal) {
    modal.classList.remove('active', 'show');
    modal.style.display = 'none';
  }
};

window.clearHelperSignature = function () {
  if (helperCanvas && helperCtx) {
    helperCtx.clearRect(0, 0, helperCanvas.width, helperCanvas.height);
  }
};

// ==============================================================
// STEP 3 -> STEP 4: SUBMIT TRANSACTION (SINGLE OR MULTI-ITEM),
// DEDUCT SOH, TRIGGER ACTIVE RAK MAKET PICK-TO-LIGHT & OPEN DENAH
// ==============================================================
window.submitHelperSignature = async function (e) {
  if (e) e.preventDefault();

  if (helperCanvas) {
    window.currentTxDraft.helperSignature = helperCanvas.toDataURL('image/png');
  }

  window.closeHelperSignatureModal();

  const draft = window.currentTxDraft || {};
  const dataset = window.warehouseData || [];

  // Normalize to array of items (supports multi-item Formulir Pengambilan!)
  const draftItems = Array.isArray(draft.items) && draft.items.length > 0
    ? draft.items
    : [{
        itemId: draft.itemId,
        stockCode: draft.stockCode,
        qtyTaken: draft.qtyTaken || 1,
        binLoc: draft.binLoc || '-'
      }];

  const sess = typeof window.getCurrentAuthSession === 'function' ? window.getCurrentAuthSession() : null;
  const recordedBy = (sess && (sess.nama || sess.username)) || draft.userName || 'Petugas Gudang';
  const selectedDateIso = draft.tanggalPengambilan
    ? new Date(`${draft.tanggalPengambilan}T${new Date().toTimeString().slice(0, 8)}`).toISOString()
    : new Date().toISOString();
  const timestamp = new Date(selectedDateIso).toLocaleString('id-ID');

  const createdLogs = [];
  for (const row of draftItems) {
    const targetItem = dataset.find(item => item && (String(item.stock_code) === String(row.stockCode) || String(item.id) === String(row.itemId)));
    if (!targetItem) continue;

    const qtyTaken = Math.max(1, parseInt(row.qtyTaken || 1, 10));
    const initialSoh = parseInt(targetItem.soh || 0, 10);
    if (initialSoh < qtyTaken) {
      alert(`Stok fisik ${targetItem.stock_code} tidak mencukupi (${initialSoh} tersisa)!`);
      return;
    }

    targetItem.soh = Math.max(0, initialSoh - qtyTaken);

    const txCode = `TX-${Math.floor(100000 + Math.random() * 900000)}`;
    const effectiveBinloc = row.binLoc || targetItem.binloc || targetItem['Lokasi Rak'] || targetItem.lokasi_rak || '-';
    const itemName = window.resolveCardItemName ? window.resolveCardItemName(targetItem) : (targetItem.name || 'Material');

    const newLog = {
      tx_code: txCode,
      kodeTx: txCode,
      created_iso: selectedDateIso,
      date: timestamp,
      waktu: timestamp,
      stock_code: targetItem.stock_code,
      stockCode: targetItem.stock_code,
      item_name: itemName,
      namaMaterial: itemName,
      description: targetItem.description || targetItem.desc || '-',
      qty: qtyTaken,
      jumlah: qtyTaken,
      unit: targetItem.unit || 'PCS',
      user_name: draft.userName || 'Petugas',
      teknisi: draft.userName || 'Petugas',
      recorded_by: recordedBy,
      helper_name: draft.helperName || 'Ahmad Fauzi (Helper Unit 1-2)',
      helper: draft.helperName || 'Ahmad Fauzi (Helper Unit 1-2)',
      bidang: draft.userBidang || 'Mesin 1',
      bidangKerja: draft.userBidang || 'Mesin 1',
      binloc: effectiveBinloc,
      warehouse_unit: targetItem.unit_kerja || 'Unit 1&2',
      tx_type: 'Urgent (Tanpa IR)',
      status: 'IR belum terbit',
      jenis: 'IR belum terbit',
      ir_number: '',
      ir_date: '',
      user_signature: draft.userSignature || '',
      helper_signature: draft.helperSignature || '',
      status_history: [
        {
          status_sebelum: 'Dibuat',
          status_sesudah: 'IR belum terbit',
          waktu: timestamp,
          petugas: recordedBy
        }
      ]
    };

    if (!window.transactionLogs) window.transactionLogs = [];
    window.transactionLogs.unshift(newLog);
    createdLogs.push({ log: newLog, item: targetItem });
  }

  if (createdLogs.length === 0) {
    alert("Tidak ada material valid untuk disimpan.");
    return;
  }

  // Persist updated SOH to IndexedDB & transactionLogs to localStorage
  await window.saveMasterDataToDB(dataset);
  try {
    localStorage.setItem('capstone_tx_logs', JSON.stringify(window.transactionLogs));
  } catch (err) {}

  // Resolve Rak Maket (6-slot Stock Code range & Aktif checkbox) for Pick-to-Light + Buzzer!
  const primaryEntry = createdLogs[0];
  const primaryLog = primaryEntry.log;
  const matchedRak = typeof window.resolveRakMaketForStockCode === 'function'
    ? window.resolveRakMaketForStockCode(primaryLog.stock_code)
    : null;

  const ptlPayload = {
    txCode: primaryLog.tx_code,
    stockCode: primaryLog.stock_code,
    namaMaterial: primaryLog.item_name,
    qty: primaryLog.qty,
    binloc: primaryLog.binloc,
    slot: matchedRak ? matchedRak.hw_rack : undefined,
    rakMaketId: matchedRak ? matchedRak.id : null,
    rakSlotCode: matchedRak ? String(matchedRak.id).replace('-', '') : null,
    rakMaketLabel: matchedRak ? `${matchedRak.rak} - Tingkat ${matchedRak.tingkat}` : null,
    rakAktif: matchedRak ? Boolean(matchedRak.aktif) : true
  };

  if (matchedRak && matchedRak.aktif === false) {
    // Respect Aktif unchecked: do NOT turn on physical LED & Buzzer
    window.activePickToLights = [];
    window.lastInactiveFloorMapPayload = ptlPayload;
    if (typeof window.renderPickToLightBanner === 'function') window.renderPickToLightBanner();
    if (typeof window.addNotification === 'function') {
      window.addNotification(`Slot ${matchedRak.rak} - Tingkat ${matchedRak.tingkat} (${ptlPayload.rakSlotCode}) sedang nonaktif di Rak Maket (LED & Buzzer tidak dinyalakan).`);
    }
  } else {
    window.lastInactiveFloorMapPayload = null;
    try {
      if (typeof window.triggerPickToLightFlow === 'function') {
        window.triggerPickToLightFlow(ptlPayload);
      }
    } catch (ptlErr) {
      console.warn("Pick-to-Light non-blocking trigger notice:", ptlErr);
    }
  }

  // Sync multi-item transaction atomically to Supabase via /api/take-item
  if (window.API && typeof window.API.takeItemUrgent === 'function') {
    const batchPayload = {
      txCode: primaryLog.tx_code,
      tanggalPengambilan: draft.tanggalPengambilan || new Date().toISOString().slice(0, 10),
      userName: primaryLog.user_name,
      helperName: primaryLog.helper_name,
      recordedBy: primaryLog.recorded_by,
      userBidang: primaryLog.bidang,
      binLoc: primaryLog.binloc,
      binloc: primaryLog.binloc,
      stockCode: primaryLog.stock_code,
      qtyTaken: primaryLog.qty,
      userSignature: primaryLog.user_signature,
      helperSignature: primaryLog.helper_signature,
      items: createdLogs.map(({ log, item }) => ({
        txCode: log.tx_code,
        stockCode: item.stock_code,
        itemId: item.id,
        itemName: log.item_name,
        qtyTaken: log.qty,
        binLoc: log.binloc,
        unit: log.unit
      }))
    };
    window.API.takeItemUrgent(batchPayload).catch(err => console.warn("Supabase take-item sync notice:", err));
  }

  // Reset Formulir Pengambilan rows cleanly & refresh all views
  if (typeof window.resetFormulirPengambilan === 'function') {
    window.resetFormulirPengambilan(true);
  }
  if (typeof window.refreshAllViews === 'function') {
    window.refreshAllViews();
  }

  if (typeof window.addNotification === 'function') {
    const label = createdLogs.length > 1
      ? `Pengambilan ${createdLogs.length} material (${primaryLog.item_name} dll.) oleh ${primaryLog.user_name}`
      : `Pengambilan: ${primaryLog.qty} ${primaryLog.item_name} oleh ${primaryLog.user_name}`;
    window.addNotification(label);
  }

  window.lastCompletedTxLog = primaryLog;

  // Langsung tampilkan Pop-up Denah Gudang & indikator Pick-to-Light persis seperti Website A!
  if (typeof window.openDigitalTwinModal === 'function') {
    window.openDigitalTwinModal(primaryLog.tx_code);
  } else {
    window.renderSlipModal(primaryLog);
  }
};

window.openLastSlipFromFloorMap = function () {
  window.closeDigitalTwinModal();
  const txToShow = window.lastCompletedTxLog || (window.transactionLogs && window.transactionLogs[0]);
  if (txToShow && typeof window.renderSlipModal === 'function') {
    window.renderSlipModal(txToShow);
  }
};

// ==============================================================
// STEP 4: RENDER & PRINT RECEIPT SLIP
// ==============================================================
window.renderSlipModal = function (txLog) {
  const modal = document.getElementById('slipModal');
  const container = document.getElementById('slipContainer');
  const previewLoading = document.getElementById('preview-loading');
  const btnPrint = document.getElementById('btn-print-slip');

  if (!modal || !container) return;

  if (previewLoading) previewLoading.style.display = 'none';
  if (container) container.style.display = 'block';
  if (btnPrint) {
    btnPrint.style.display = 'inline-flex';
    btnPrint.disabled = false;
  }

  modal.classList.add('active', 'show');
  modal.style.display = 'flex';

  const tx = txLog || {};
  const txCode = tx.tx_code || 'TX-000000';
  const txDate = tx.date || new Date().toLocaleString('id-ID');
  const itemName = tx.item_name || 'Material Item';
  const stockCode = tx.stock_code || 'SKU-000';
  const qty = tx.qty || 1;
  const unit = tx.unit || 'PCS';
  const binloc = tx.binloc || '-';
  const warehouse = tx.warehouse_unit || 'Gudang Logistik';
  const bidang = tx.bidang || '-';
  const userName = tx.user_name || 'Pemohon';
  const helperName = tx.helper_name || 'Helper Gudang';
  const userSig = tx.user_signature || '';
  const helperSig = tx.helper_signature || '';

  const rawStatus = String(tx.status || tx.jenis || 'IR belum terbit');
  const isClosed = rawStatus === 'Closed' || rawStatus === 'Sudah Terbit';
  const isIssuePending = rawStatus === 'IR terbit, Issue belum selesai';
  const statusColor = isClosed ? '#059669' : (isIssuePending ? '#b45309' : '#dc2626');
  const statusBg = isClosed ? '#ecfdf5' : (isIssuePending ? '#fffbeb' : '#fef2f2');
  const statusText = isClosed ? 'CLOSED' : (isIssuePending ? 'IR TERBIT · ISSUE BELUM SELESAI' : 'IR BELUM TERBIT');

  container.innerHTML = `
    <div id="slipContent" style="background: #ffffff; padding: 24px; border-radius: 8px; border: 1px solid #cbd5e1; font-family: 'Inter', sans-serif; color: #1e293b;">
      <!-- Header Kop Surat -->
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #006b85; padding-bottom: 14px; margin-bottom: 16px;">
        <div style="display: flex; align-items: center; gap: 12px;">
          <div style="width: 42px; height: 42px; border-radius: 10px; background: #006b85; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z" fill="#ffd23f" stroke="#ffd23f" stroke-width="1.2" stroke-linejoin="round"/></svg>
          </div>
          <div>
            <h2 style="margin: 0; font-size: 15px; font-weight: 800; color: #0a3550; letter-spacing: 0.3px;">PLN NUSANTARA POWER &middot; UP PAITON</h2>
            <p style="margin: 2px 0 0 0; font-size: 11px; color: #64748b; font-weight: 600;">Sistem Monitoring Pengeluaran Material Emergency</p>
          </div>
        </div>
        <div style="text-align: right;">
          <span style="display: inline-block; padding: 4px 10px; font-size: 10.5px; font-weight: 800; border-radius: 4px; background: ${statusBg}; color: ${statusColor}; border: 1px solid ${statusColor};">
            ${statusText}
          </span>
          <div style="font-size: 11px; color: #64748b; margin-top: 4px;">Kode: <strong style="color: #0f172a;">${txCode}</strong></div>
        </div>
      </div>

      <!-- Status Lampu Pick-to-Light -->
      <div style="margin-bottom: 16px; padding: 12px 16px; background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%); border: 1.5px solid #10b981; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; gap: 12px; box-shadow: 0 2px 8px rgba(16, 185, 129, 0.1);">
        <div style="display: flex; align-items: center; gap: 12px;">
          <div style="width: 36px; height: 36px; border-radius: 8px; background: #10b981; color: white; display: flex; align-items: center; justify-content: center; font-size: 18px; box-shadow: 0 0 12px rgba(16, 185, 129, 0.4); flex-shrink: 0;">
            <i class="fa-solid fa-lightbulb"></i>
          </div>
          <div>
            <div style="font-size: 13px; font-weight: 800; color: #065f46; display: flex; align-items: center; gap: 6px;">
              Smart Pick-to-Light Aktif
              <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #10b981; animation: ptl-dot-blink 1.2s infinite;"></span>
            </div>
            <div style="font-size: 11px; color: #047857; margin-top: 2px;">
              Lampu indikator rak otomatis menyala di <strong>${binloc}</strong> untuk memandu pengambilan material.
            </div>
          </div>
        </div>
        <button type="button" class="btn" onclick="window.openDigitalTwinModal('${txCode}')" style="background: #0284c7; color: white; font-weight: 700; font-size: 11px; padding: 7px 12px; border-radius: 6px; border: none; cursor: pointer; display: flex; align-items: center; gap: 6px; white-space: nowrap; box-shadow: 0 2px 6px rgba(2, 132, 199, 0.3);">
          <i class="fa-solid fa-cubes"></i> Lihat Denah Rak (Digital Twin)
        </button>
      </div>

      <h3 style="text-align: center; margin: 0 0 16px 0; font-size: 14px; font-weight: 800; color: #112a46; text-transform: uppercase; letter-spacing: 0.5px;">
        SLIP BUKTI SERAH TERIMA PENGAMBILAN MATERIAL
      </h3>

      <!-- Detail Transaksi Table -->
      <table style="width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px;">
        <tr>
          <td style="padding: 6px 8px; width: 30%; font-weight: 600; color: #64748b; border-bottom: 1px solid #f1f5f9;">Waktu Pengambilan</td>
          <td style="padding: 6px 8px; font-weight: 700; border-bottom: 1px solid #f1f5f9;">${txDate}</td>
        </tr>
        <tr>
          <td style="padding: 6px 8px; font-weight: 600; color: #64748b; border-bottom: 1px solid #f1f5f9;">Stock Code (SKU)</td>
          <td style="padding: 6px 8px; font-weight: 700; color: #0284c7; border-bottom: 1px solid #f1f5f9;">${stockCode}</td>
        </tr>
        <tr>
          <td style="padding: 6px 8px; font-weight: 600; color: #64748b; border-bottom: 1px solid #f1f5f9;">Nama Material</td>
          <td style="padding: 6px 8px; font-weight: 800; color: #0f172a; border-bottom: 1px solid #f1f5f9;">${itemName}</td>
        </tr>
        <tr>
          <td style="padding: 6px 8px; font-weight: 600; color: #64748b; border-bottom: 1px solid #f1f5f9;">Jumlah Diambil</td>
          <td style="padding: 6px 8px; font-weight: 800; color: #d97706; border-bottom: 1px solid #f1f5f9;">${qty} ${unit}</td>
        </tr>
        <tr>
          <td style="padding: 6px 8px; font-weight: 600; color: #64748b; border-bottom: 1px solid #f1f5f9;">Lokasi Binloc / Gudang</td>
          <td style="padding: 6px 8px; font-weight: 700; border-bottom: 1px solid #f1f5f9;">${binloc} (${warehouse})</td>
        </tr>
        <tr>
          <td style="padding: 6px 8px; font-weight: 600; color: #64748b; border-bottom: 1px solid #f1f5f9;">Bidang / Keperluan</td>
          <td style="padding: 6px 8px; font-weight: 700; border-bottom: 1px solid #f1f5f9;">${bidang}</td>
        </tr>
      </table>

      <!-- Tanda Tangan Section -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 14px; text-align: center;">
        <div style="border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px; background: #fafafa;">
          <div style="font-size: 11px; font-weight: 700; color: #475569; margin-bottom: 6px;">Penerima / Teknisi</div>
          <div style="height: 70px; display: flex; align-items: center; justify-content: center;">
            ${userSig ? `<img src="${userSig}" alt="TTD User" style="max-height: 65px; max-width: 160px; object-fit: contain;">` : '<span style="color: #94a3b8; font-size: 11px; font-style: italic;">[TTD Digital Tercatat]</span>'}
          </div>
          <div style="font-size: 12px; font-weight: 800; color: #0f172a; margin-top: 4px; border-top: 1px dashed #cbd5e1; padding-top: 4px;">
            ${userName}
          </div>
        </div>

        <div style="border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px; background: #fafafa;">
          <div style="font-size: 11px; font-weight: 700; color: #475569; margin-bottom: 6px;">Petugas Helper Gudang</div>
          <div style="height: 70px; display: flex; align-items: center; justify-content: center;">
            ${helperSig ? `<img src="${helperSig}" alt="TTD Helper" style="max-height: 65px; max-width: 160px; object-fit: contain;">` : '<span style="color: #94a3b8; font-size: 11px; font-style: italic;">[TTD Digital Tercatat]</span>'}
          </div>
          <div style="font-size: 12px; font-weight: 800; color: #0f172a; margin-top: 4px; border-top: 1px dashed #cbd5e1; padding-top: 4px;">
            ${helperName}
          </div>
        </div>
      </div>

      <div style="margin-top: 14px; font-size: 10px; color: #94a3b8; text-align: center;">
        Dicetak secara otomatis oleh Capstone Smart Warehouse Dashboard &bull; Dokumen sah serah terima material fisik
      </div>
    </div>
  `;
};

window.closeSlipModal = function () {
  const modal = document.getElementById('slipModal');
  if (modal) {
    modal.classList.remove('active', 'show');
    modal.style.display = 'none';
  }
};

window.printSlip = function () {
  window.print();
};

// ==============================================================
// STEP 5: SMART PICK-TO-LIGHT (IOT & DIGITAL TWIN RACK)
// ==============================================================
window.activePickToLights = [];
window.currentViewingTxCode = null;

// Color palette for simultaneous multi-urgent pick
const PTL_PALETTE = [
  { name: "Cyan Biru", hex: "#00d2ff", rgb: [0, 210, 255] },
  { name: "Hijau Neon", hex: "#10dc60", rgb: [16, 220, 96] },
  { name: "Kuning Oranye", hex: "#ffaa00", rgb: [255, 170, 0] },
  { name: "Ungu Magenta", hex: "#da36ff", rgb: [218, 54, 255] },
  { name: "Merah Terang", hex: "#ff2d55", rgb: [255, 45, 85] }
];

const RACK_5_9_MAP = {
  5: { lamp_number: 5, led_pin: 25, buzzer_pin: 26, slot: "Slot 05", rack: "Rak 05" },
  6: { lamp_number: 6, led_pin: 33, buzzer_pin: 27, slot: "Slot 06", rack: "Rak 06" },
  7: { lamp_number: 7, led_pin: 32, buzzer_pin: 14, slot: "Slot 07", rack: "Rak 07" },
  8: { lamp_number: 8, led_pin: 16, buzzer_pin: 18, slot: "Slot 08", rack: "Rak 08" },
  9: { lamp_number: 9, led_pin: 17, buzzer_pin: 19, slot: "Slot 09", rack: "Rak 09" }
};

window.parseBinlocClient = function (binloc) {
  const s = String(binloc || '').trim();
  if (!s || s === '-') {
    const hw = RACK_5_9_MAP[5];
    return {
      zone: "Gudang Utama - Rak 05",
      rack: "Rak 05",
      level: "Tingkat 1",
      slot: "Slot 05",
      led_index: 4,
      lamp_number: 5,
      gpio_pin: hw.led_pin,
      led_gpio: hw.led_pin,
      buzzer_gpio: hw.buzzer_pin,
      audio_pattern: "titt.. titt.. titt.. (1200ms non-blocking cycle)",
      raw: s
    };
  }

  const digits = s.match(/\d+/g);
  let targetRack = 7;
  if (digits && digits.length > 0) {
    const lastNumStr = digits[digits.length - 1];
    const lastTwo = parseInt(lastNumStr.length >= 2 ? lastNumStr.slice(-2) : lastNumStr, 10);
    if ([5, 6, 7, 8, 9].includes(lastTwo)) {
      targetRack = lastTwo;
    } else {
      targetRack = 5 + ((lastTwo - 1) % 5);
    }
  } else {
    let sum = 0;
    for (let i = 0; i < s.length; i++) sum += s.charCodeAt(i);
    targetRack = 5 + (sum % 5);
  }

  const hw = RACK_5_9_MAP[targetRack];
  return {
    zone: `Gudang Utama - Rak ${String(targetRack).padStart(2, '0')}`,
    rack: `Rak ${String(targetRack).padStart(2, '0')}`,
    level: "Tingkat 1",
    slot: `Slot ${String(targetRack).padStart(2, '0')}`,
    led_index: targetRack - 1,
    lamp_number: targetRack,
    gpio_pin: hw.led_pin,
    led_gpio: hw.led_pin,
    buzzer_gpio: hw.buzzer_pin,
    audio_pattern: "titt.. titt.. titt.. (1200ms non-blocking cycle)",
    raw: s
  };
};

// Audio chime using Web Audio API
window.playChimeSound = function () {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1320, now + 0.1);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.start(now);
    osc.stop(now + 0.36);
  } catch (e) {
    // Audio optional/silent fallback
  }
};

window.resolveFloorMapSlotCode = function (light) {
  const validCodes = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  if (light && light.rakSlotCode) {
    const clean = String(light.rakSlotCode).replace('-', '').toUpperCase();
    if (validCodes.includes(clean)) return clean;
  }
  if (light && light.rakMaketId) {
    const clean = String(light.rakMaketId).replace('-', '').toUpperCase();
    if (validCodes.includes(clean)) return clean;
  }
  if (light && light.stockCode && typeof window.resolveRakMaketForStockCode === 'function') {
    const matched = window.resolveRakMaketForStockCode(light.stockCode);
    if (matched && matched.id) {
      const clean = String(matched.id).replace('-', '').toUpperCase();
      if (validCodes.includes(clean)) return clean;
    }
  }
  if (light && light.rack) {
    const m = String(light.rack).match(/Rak\s*([ABC])\s*[-–]?\s*(?:Tingkat\s*)?([12])/i);
    if (m) return `${m[1].toUpperCase()}${m[2]}`;
  }
  const hwFallback = { 5: 'A1', 6: 'A2', 7: 'B2', 8: 'C1', 9: 'C2' };
  const lampNum = light && (light.lamp_number || light.slot);
  return hwFallback[parseInt(lampNum, 10)] || 'A1';
};

window.triggerPickToLightFlow = async function (payload) {
  let coord = window.parseBinlocClient(payload.binloc);
  const resolvedRak = (!payload.rakSlotCode && payload.stockCode && typeof window.resolveRakMaketForStockCode === 'function')
    ? window.resolveRakMaketForStockCode(payload.stockCode)
    : null;
  const effectiveSlotNum = (payload && payload.slot !== undefined && payload.slot !== null)
    ? payload.slot
    : (resolvedRak ? resolvedRak.hw_rack : undefined);
  const effectiveRakMaketId = (payload && payload.rakMaketId) || (resolvedRak ? resolvedRak.id : null);
  const effectiveSlotCode = (payload && payload.rakSlotCode)
    ? String(payload.rakSlotCode).replace('-', '').toUpperCase()
    : (effectiveRakMaketId ? String(effectiveRakMaketId).replace('-', '').toUpperCase() : null);
  const effectiveRakLabel = (payload && payload.rakMaketLabel)
    || (resolvedRak ? `${resolvedRak.rak} - Tingkat ${resolvedRak.tingkat}` : null);
  const effectiveRakAktif = (payload && payload.rakAktif !== undefined)
    ? Boolean(payload.rakAktif)
    : (resolvedRak ? Boolean(resolvedRak.aktif) : true);

  // Honor explicit slot override from Rak Maket (Rak A/B/C × Tingkat 1/2)
  if (effectiveSlotNum !== undefined && effectiveSlotNum !== null) {
    const sNum = parseInt(effectiveSlotNum, 10);
    const hw = RACK_5_9_MAP[sNum] || RACK_5_9_MAP[7];
    coord = Object.assign({}, coord, {
      rack: effectiveRakLabel || hw.rack,
      slot: hw.slot,
      led_index: hw.lamp_number - 1,
      lamp_number: hw.lamp_number,
      gpio_pin: hw.led_pin,
      led_gpio: hw.led_pin,
      buzzer_gpio: hw.buzzer_pin
    });
  }
  const colorInfo = PTL_PALETTE[0]; // Cyan Biru default

  const localLight = {
    txCode: payload.txCode,
    stockCode: payload.stockCode,
    namaMaterial: payload.namaMaterial,
    qty: payload.qty,
    binloc: payload.binloc,
    coordinate: coord,
    rack: effectiveRakLabel || coord.rack,
    rakMaketId: effectiveRakMaketId,
    rakSlotCode: effectiveSlotCode || window.resolveFloorMapSlotCode({ stockCode: payload.stockCode, lamp_number: coord.lamp_number }),
    rakMaketLabel: effectiveRakLabel || coord.rack,
    rakAktif: effectiveRakAktif,
    level: coord.level,
    slot: coord.slot,
    zone: coord.zone,
    led_index: coord.led_index,
    lamp_number: coord.lamp_number,
    gpio_pin: coord.gpio_pin,
    led_gpio: coord.led_gpio,
    buzzer_gpio: coord.buzzer_gpio,
    audio_pattern: coord.audio_pattern,
    color: colorInfo.rgb,
    color_hex: colorInfo.hex,
    color_name: colorInfo.name,
    timestamp: Date.now() / 1000,
    status: 'ACTIVE'
  };

  // Single-Active-Lamp Rule di Client
  window.activePickToLights = [localLight];

  // Play chime and render floating banner
  window.playChimeSound();
  window.renderPickToLightBanner();

  // Call API in background
  if (window.API && typeof window.API.triggerPickToLight === 'function') {
    try {
      const res = await window.API.triggerPickToLight(payload);
      if (res && res.light) {
        const merged = Object.assign({}, localLight, res.light);
        if (localLight.rakSlotCode) merged.rakSlotCode = localLight.rakSlotCode;
        if (localLight.rakMaketId) merged.rakMaketId = localLight.rakMaketId;
        if (localLight.rakMaketLabel) {
          merged.rakMaketLabel = localLight.rakMaketLabel;
          merged.rack = localLight.rakMaketLabel;
        }
        merged.rakAktif = localLight.rakAktif;
        window.activePickToLights = [merged];
        window.renderPickToLightBanner();
      }
    } catch (err) {
      console.warn("API triggerPickToLight notice:", err);
    }
  }
};

window.renderPickToLightBanner = function () {
  const container = document.getElementById('pick-to-light-banner-container');
  if (!container) return;

  if (!window.activePickToLights || window.activePickToLights.length === 0) {
    container.innerHTML = '';
    return;
  }

  container.innerHTML = window.activePickToLights.map(light => {
    return `
      <div id="ptl-banner-${light.txCode}" style="background: rgba(15, 23, 42, 0.95); border: 2px solid ${light.color_hex}; border-radius: 12px; padding: 12px 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.5), 0 0 20px ${light.color_hex}55; color: #f8fafc; display: flex; justify-content: space-between; align-items: center; gap: 12px; backdrop-filter: blur(8px); animation: ptl-pulse-glow 2s infinite ease-in-out;">
        <div style="display: flex; align-items: center; gap: 12px; min-width: 0;">
          <div style="width: 36px; height: 36px; border-radius: 50%; background: ${light.color_hex}; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 14px ${light.color_hex}; flex-shrink: 0; position: relative;">
            <i class="fa-solid fa-lightbulb" style="color: #0f172a; font-size: 16px;"></i>
          </div>
          <div style="min-width: 0;">
            <div style="font-size: 12px; font-weight: 800; color: ${light.color_hex}; display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
              <span>PICK-TO-LIGHT &amp; AUDIO AKTIF: ${light.rack} &bull; ${light.slot}</span>
              <span style="font-size: 10px; background: ${light.color_hex}; color: #0f172a; padding: 1px 6px; border-radius: 4px; font-weight: 800;">LED (GPIO ${light.led_gpio || light.gpio_pin})</span>
              <span style="font-size: 10px; background: #f59e0b; color: #0f172a; padding: 1px 6px; border-radius: 4px; font-weight: 800; display: flex; align-items: center; gap: 3px;">
                <i class="fa-solid fa-volume-high"></i> BUZZER (GPIO ${light.buzzer_gpio || 14})
              </span>
            </div>
            <div style="font-size: 11px; color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px;">
              <b>${light.qty}x</b> ${light.namaMaterial} &bull; Binloc: <code style="color: #38bdf8;">${light.binloc}</code> &bull; Pola Suara: <span style="color: #fbbf24; font-weight: 700;">titt.. titt.. titt..</span>
            </div>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
          <button type="button" onclick="window.openDigitalTwinModal('${light.txCode}')" style="background: #0284c7; color: white; border: none; font-size: 11px; font-weight: 700; padding: 7px 12px; border-radius: 6px; cursor: pointer; display: flex; align-items: center; gap: 6px; box-shadow: 0 2px 6px rgba(2,132,199,0.4);">
            <i class="fa-solid fa-route"></i> Denah Alir Rak
          </button>
          <button type="button" onclick="window.dismissPickToLight('${light.txCode}')" style="background: #ef4444; color: white; border: none; font-size: 11px; font-weight: 700; padding: 7px 12px; border-radius: 6px; cursor: pointer; display: flex; align-items: center; gap: 6px; box-shadow: 0 2px 6px rgba(239,68,68,0.4);" title="Selesai Ambil / Matikan Lampu & Buzzer">
            <i class="fa-solid fa-power-off"></i> Selesai / Matikan
          </button>
        </div>
      </div>
    `;
  }).join('');
};

window.dismissPickToLight = async function (txCode) {
  const lastLightRef = (window.activePickToLights && window.activePickToLights[0]) || window.currentFloorMapLight || null;
  window.activePickToLights = [];
  window.renderPickToLightBanner();

  // Hentikan aliran garis & padamkan kedipan rak pada Denah Interaktif secara langsung jika sedang terbuka
  const modal = document.getElementById('modal-digital-twin-rack');
  if (modal && modal.style.display === 'flex' && lastLightRef) {
    const inactiveLight = Object.assign({}, lastLightRef, { status: 'OFF' });
    window.currentFloorMapLight = inactiveLight;
    const gridContainer = document.getElementById('digital-twin-rack-grid');
    if (gridContainer && typeof window.buildFloorMapContainerHtml === 'function') {
      gridContainer.innerHTML = window.buildFloorMapContainerHtml(inactiveLight, false);
    }
  }

  if (window.currentViewingTxCode === txCode || !txCode || txCode === 'ALL') {
    const statusEl = document.getElementById('digital-twin-footer-status');
    if (statusEl) {
      statusEl.innerHTML = `<span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #64748b;"></span> Aliran arah dihentikan &bull; Lampu LED &amp; Buzzer telah dimatikan`;
    }
    const btnTurnOff = document.getElementById('btn-dt-turn-off');
    if (btnTurnOff) {
      btnTurnOff.disabled = true;
      btnTurnOff.style.opacity = '0.5';
      btnTurnOff.style.cursor = 'not-allowed';
      btnTurnOff.innerHTML = '<i class="fa-solid fa-check"></i> Lampu &amp; Buzzer Telah Mati';
    }
  }

  if (typeof window.addNotification === 'function') {
    window.addNotification(`Lampu dan Buzzer Pick-to-Light telah dimatikan.`);
  }

  if (window.API && typeof window.API.turnOffPickToLight === 'function') {
    try {
      await window.API.turnOffPickToLight(txCode || 'ALL', 'UI_DASHBOARD');
    } catch (e) {
      console.warn("API turnOffPickToLight notice:", e);
    }
  }
};

window.dismissPickToLightCurrent = function () {
  window.dismissPickToLight(window.currentViewingTxCode || 'ALL');
};

// Fungsi Uji Cepat 6 Slot Maket (A1, A2, B1, B2, C1, C2) — Sinkron Konfigurasi Rak Maket (Supabase) & ESP32
window.testQuickSlot = async function (slotCode) {
  const cleanCode = String(slotCode || 'A1').replace('-', '').toUpperCase();
  const formattedId = cleanCode.length === 2 ? `${cleanCode[0]}-${cleanCode[1]}` : 'A-1';
  const slots = typeof window.getRakMaketConfig === 'function' ? window.getRakMaketConfig() : [];
  const cfg = slots.find(s => String(s.id).replace('-', '').toUpperCase() === cleanCode) || {
    id: formattedId,
    rak: `Rak ${cleanCode[0] || 'A'}`,
    tingkat: parseInt(cleanCode[1], 10) || 1,
    sc_start: '1',
    sc_end: '10000',
    aktif: true,
    hw_rack: ({ A1: 5, A2: 6, B1: 7, B2: 7, C1: 8, C2: 9 })[cleanCode] || 5
  };

  if (cfg.aktif === false) {
    if (typeof window.addNotification === 'function') {
      window.addNotification(`Slot ${cleanCode} (${cfg.rak} - Tingkat ${cfg.tingkat}) sedang nonaktif di konfigurasi Rak Maket.`);
    }
    const inactivePayload = {
      txCode: `TX-NONAKTIF-${cleanCode}`,
      stockCode: cfg.sc_start || '-',
      namaMaterial: `${cfg.rak} - Tingkat ${cfg.tingkat} (Slot Nonaktif)`,
      qty: 1,
      binloc: `02030${cfg.hw_rack || 5}`,
      slot: cfg.hw_rack || 5,
      rakMaketId: cfg.id,
      rakSlotCode: cleanCode,
      rakMaketLabel: `${cfg.rak} - Tingkat ${cfg.tingkat}`,
      rakAktif: false
    };
    window.activePickToLights = [];
    window.lastInactiveFloorMapPayload = inactivePayload;
    window.renderPickToLightBanner();
    window.openDigitalTwinModal(inactivePayload.txCode);
    return;
  }

  const hwRack = parseInt(cfg.hw_rack, 10) || 5;
  const dummyPayload = {
    txCode: `TX-TEST-${cleanCode}`,
    stockCode: cfg.sc_start || `SC-${cleanCode}`,
    namaMaterial: `Uji Slot ${cleanCode} (${cfg.rak} - Tingkat ${cfg.tingkat})`,
    qty: 1,
    binloc: `02030${hwRack}`,
    slot: hwRack,
    rakMaketId: cfg.id,
    rakSlotCode: cleanCode,
    rakMaketLabel: `${cfg.rak} - Tingkat ${cfg.tingkat}`,
    rakAktif: true
  };
  window.lastInactiveFloorMapPayload = null;
  await window.triggerPickToLightFlow(dummyPayload);
  window.openDigitalTwinModal(dummyPayload.txCode);
};

// Alias kompatibilitas untuk uji cepat nomor hardware rak (5..9)
window.testQuickRack = async function (rackNum) {
  const mapNumToSlot = { 5: 'A1', 6: 'A2', 7: 'B2', 8: 'C1', 9: 'C2' };
  const targetSlot = mapNumToSlot[parseInt(rackNum, 10)] || 'A1';
  await window.testQuickSlot(targetSlot);
};

/**
 * Membangun SVG Denah Penunjuk Arah Rak Interaktif (Layout 2x2 + Lorong Huruf "I" di Tengah)
 *
 *  +-------------------+               +-------------------+
 *  |      RAK B        |               |      RAK C        |
 *  |  [ B1 | Tk. 1 ]   |               |   [ C1 | Tk. 1 ]  |
 *  |-------------------+-------+-------+-------------------|
 *  |  [ B2 | Tk. 2 ]   |       |       |   [ C2 | Tk. 2 ]  |
 *  +-------------------+       |       +-------------------+
 *                              |
 *                              |  (Lorong Vertikal Tengah)
 *                              |
 *  +-------------------+       |       +-------------------+
 *  |      RAK A        |       |       |                   |
 *  |  [ A1 | Tk. 1 ]   |       |       |     KOMPUTER      |
 *  |-------------------+-------+-------+  (Titik Mulai)    |
 *  |  [ A2 | Tk. 2 ]   |               |                   |
 *  +-------------------+               +-------------------+
 */
window.renderPickToLightFloorMapSvg = function (targetSlotCode, isStillActive, light) {
  const slotKey = String(targetSlotCode || 'A1').replace('-', '').toUpperCase();
  const rakConfigList = typeof window.getRakMaketConfig === 'function' ? window.getRakMaketConfig() : [];
  const cfgByCode = {};
  rakConfigList.forEach(s => {
    const code = String(s.id || '').replace('-', '').toUpperCase();
    if (code) cfgByCode[code] = s;
  });

  // Koordinat jalur aliran dari Komputer (424, 328) mengikuti koridor huruf "I" menuju kompartemen target
  const guidePaths = {
    A1: 'M 424 328 L 284 328 L 284 291 L 256 291',
    A2: 'M 424 328 L 284 328 L 284 365 L 256 365',
    B1: 'M 424 328 L 340 328 L 340 102 L 284 102 L 284 65 L 256 65',
    B2: 'M 424 328 L 340 328 L 340 102 L 284 102 L 284 139 L 256 139',
    C1: 'M 424 328 L 340 328 L 340 102 L 396 102 L 396 65 L 424 65',
    C2: 'M 424 328 L 340 328 L 340 102 L 396 102 L 396 139 L 424 139'
  };

  // Titik panah masuk tepat di tepi kompartemen rak tujuan
  const entryArrows = {
    A1: '269,283 255,291 269,299',
    A2: '269,357 255,365 269,373',
    B1: '269,57 255,65 269,73',
    B2: '269,131 255,139 269,147',
    C1: '411,57 425,65 411,73',
    C2: '411,131 425,139 411,147'
  };

  // Panduan arah berjalan untuk operator
  const routeInstructions = {
    A1: 'Dari Komputer -> Lorong Bawah ke KIRI -> Rak A Tingkat 1 (A1)',
    A2: 'Dari Komputer -> Lorong Bawah ke KIRI -> Rak A Tingkat 2 (A2)',
    B1: 'Dari Komputer -> Lorong Tengah NAIK -> Belok KIRI -> Rak B Tingkat 1 (B1)',
    B2: 'Dari Komputer -> Lorong Tengah NAIK -> Belok KIRI -> Rak B Tingkat 2 (B2)',
    C1: 'Dari Komputer -> Lorong Tengah NAIK -> Belok KANAN -> Rak C Tingkat 1 (C1)',
    C2: 'Dari Komputer -> Lorong Tengah NAIK -> Belok KANAN -> Rak C Tingkat 2 (C2)'
  };

  const slotNodes = [
    // Pojok Atas Kiri: Rak B (B1 atas, B2 bawah)
    { code: 'B1', group: 'Rak B', tier: 'Tingkat 1', x: 24,  y: 28,  w: 232, h: 74, topHalf: true },
    { code: 'B2', group: 'Rak B', tier: 'Tingkat 2', x: 24,  y: 102, w: 232, h: 74, topHalf: false },
    // Pojok Atas Kanan: Rak C (C1 atas, C2 bawah)
    { code: 'C1', group: 'Rak C', tier: 'Tingkat 1', x: 424, y: 28,  w: 232, h: 74, topHalf: true },
    { code: 'C2', group: 'Rak C', tier: 'Tingkat 2', x: 424, y: 102, w: 232, h: 74, topHalf: false },
    // Pojok Bawah Kiri: Rak A (A1 atas, A2 bawah)
    { code: 'A1', group: 'Rak A', tier: 'Tingkat 1', x: 24,  y: 254, w: 232, h: 74, topHalf: true },
    { code: 'A2', group: 'Rak A', tier: 'Tingkat 2', x: 24,  y: 328, w: 232, h: 74, topHalf: false }
  ];

  const rackGroupFrames = [
    { id: 'B', label: 'RAK B', x: 24,  y: 28,  w: 232, h: 148, labelY: 19, codes: ['B1', 'B2'] },
    { id: 'C', label: 'RAK C', x: 424, y: 28,  w: 232, h: 148, labelY: 19, codes: ['C1', 'C2'] },
    { id: 'A', label: 'RAK A', x: 24,  y: 254, w: 232, h: 148, labelY: 245, codes: ['A1', 'A2'] }
  ];

  const activeCfg = cfgByCode[slotKey];
  const isSlotEnabled = activeCfg ? Boolean(activeCfg.aktif) : (light ? light.rakAktif !== false : true);
  const effectiveActive = Boolean(isStillActive && isSlotEnabled);

  const activePathD = guidePaths[slotKey] || guidePaths.A1;
  const entryArrowPts = entryArrows[slotKey] || entryArrows.A1;
  const routeHint = routeInstructions[slotKey] || routeInstructions.A1;

  // Render outer headers & rounded rack frames for Rak B, Rak C, Rak A
  const groupFramesSvg = rackGroupFrames.map(g => {
    const groupActive = effectiveActive && g.codes.includes(slotKey);
    const cx = g.x + g.w / 2;
    return `
      <g id="svg-rack-group-${g.id}">
        <text x="${cx}" y="${g.labelY}" text-anchor="middle" fill="${groupActive ? '#059669' : '#334155'}" font-family="Montserrat, Inter, sans-serif" font-weight="800" font-size="12.5" letter-spacing="1.2">${g.label}</text>
        <rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="12" fill="#ffffff" stroke="${groupActive ? '#059669' : '#94a3b8'}" stroke-width="${groupActive ? '2.5' : '2'}" />
      </g>
    `;
  }).join('');

  // Render 6 interactive slot compartments (B1, B2, C1, C2, A1, A2)
  const slotBoxesSvg = slotNodes.map(s => {
    const cfg = cfgByCode[s.code];
    const isEnabled = cfg ? Boolean(cfg.aktif) : true;
    const isTarget = effectiveActive && (s.code === slotKey);
    const isSelectedInactive = !effectiveActive && (s.code === slotKey) && !isEnabled;
    const cx = s.x + s.w / 2;
    const rangeText = (cfg && cfg.sc_start && cfg.sc_end) ? `SC ${cfg.sc_start}–${cfg.sc_end}` : '';
    const rTop = s.topHalf ? 10 : 0;
    const rBot = s.topHalf ? 0 : 10;
    // Rounded-one-side SVG path so top and bottom halves fit flush inside the outer rack box
    const x1 = s.x + 2, y1 = s.y + (s.topHalf ? 2 : 0);
    const w1 = s.w - 4, h1 = s.h - 2;
    const boxPath = s.topHalf
      ? `M ${x1 + rTop} ${y1} H ${x1 + w1 - rTop} Q ${x1 + w1} ${y1} ${x1 + w1} ${y1 + rTop} V ${y1 + h1} H ${x1} V ${y1 + rTop} Q ${x1} ${y1} ${x1 + rTop} ${y1} Z`
      : `M ${x1} ${y1} H ${x1 + w1} V ${y1 + h1 - rBot} Q ${x1 + w1} ${y1 + h1} ${x1 + w1 - rBot} ${y1 + h1} H ${x1 + rBot} Q ${x1} ${y1 + h1} ${x1} ${y1 + h1 - rBot} Z`;

    if (isTarget) {
      return `
        <g id="svg-slot-${s.code}" data-slot="${s.code}" data-active="true" class="ptl-svg-rack-active" style="transform-box: fill-box; transform-origin: center; cursor: pointer;" onclick="window.testQuickSlot('${s.code}')">
          <path d="${boxPath}" fill="#dcfce7" stroke="#059669" stroke-width="2.5" filter="url(#ptl-svg-glow-green)" />
          <circle cx="${s.x + 20}" cy="${s.y + 22}" r="5.5" fill="#059669" />
          <text x="${cx}" y="${s.y + 28}" text-anchor="middle" fill="#065f46" font-family="Montserrat, Inter, sans-serif" font-weight="900" font-size="18" letter-spacing="0.8">${s.code}</text>
          <text x="${cx}" y="${s.y + 46}" text-anchor="middle" fill="#047857" font-family="Inter, sans-serif" font-weight="800" font-size="10.5">${s.group} - ${s.tier} &bull; AMBIL!</text>
          <text x="${cx}" y="${s.y + 62}" text-anchor="middle" fill="#065f46" font-family="Inter, sans-serif" font-weight="700" font-size="9.5">🔊 titt.. titt..${rangeText ? ' &bull; ' + rangeText : ''}</text>
        </g>
      `;
    }

    if (isSelectedInactive || !isEnabled) {
      return `
        <g id="svg-slot-${s.code}" data-slot="${s.code}" data-active="false" style="cursor: pointer;" onclick="window.testQuickSlot('${s.code}')">
          <path d="${boxPath}" fill="${isSelectedInactive ? '#fef3c7' : '#f8fafc'}" stroke="${isSelectedInactive ? '#d97706' : '#e2e8f0'}" stroke-width="${isSelectedInactive ? '2' : '1'}" />
          <text x="${cx}" y="${s.y + 29}" text-anchor="middle" fill="${isSelectedInactive ? '#92400e' : '#94a3b8'}" font-family="Montserrat, Inter, sans-serif" font-weight="800" font-size="16">${s.code}</text>
          <text x="${cx}" y="${s.y + 47}" text-anchor="middle" fill="${isSelectedInactive ? '#b45309' : '#94a3b8'}" font-family="Inter, sans-serif" font-weight="700" font-size="10">${s.group} - ${s.tier} (Nonaktif)</text>
          ${rangeText ? `<text x="${cx}" y="${s.y + 62}" text-anchor="middle" fill="#94a3b8" font-family="Inter, sans-serif" font-weight="600" font-size="9">${rangeText}</text>` : ''}
        </g>
      `;
    }

    return `
      <g id="svg-slot-${s.code}" data-slot="${s.code}" data-active="false" style="cursor: pointer;" onclick="window.testQuickSlot('${s.code}')">
        <path class="ptl-svg-rack-idle-rect" d="${boxPath}" fill="#ffffff" stroke="#e2e8f0" stroke-width="1" />
        <text class="ptl-svg-rack-idle-title" x="${cx}" y="${s.y + 29}" text-anchor="middle" fill="#1e293b" font-family="Montserrat, Inter, sans-serif" font-weight="800" font-size="16" letter-spacing="0.5">${s.code}</text>
        <text class="ptl-svg-rack-idle-pin" x="${cx}" y="${s.y + 47}" text-anchor="middle" fill="#475569" font-family="Inter, sans-serif" font-weight="600" font-size="10">${s.group} - ${s.tier}</text>
        ${rangeText ? `<text x="${cx}" y="${s.y + 62}" text-anchor="middle" fill="#94a3b8" font-family="Inter, sans-serif" font-weight="500" font-size="9">${rangeText}</text>` : ''}
      </g>
    `;
  }).join('');

  // Horizontal divider lines between Tingkat 1 & Tingkat 2 inside each rack
  const tierDividersSvg = `
    <g stroke="#cbd5e1" stroke-width="1.5" pointer-events="none">
      <line x1="26" y1="102" x2="254" y2="102" />
      <line x1="426" y1="102" x2="654" y2="102" />
      <line x1="26" y1="328" x2="254" y2="328" />
    </g>
  `;

  const activeFlowSvg = effectiveActive ? `
    <g id="svg-flowing-guide-group">
      <!-- Soft Underlay Highlight Path -->
      <path d="${activePathD}" fill="none" stroke="#0284c7" stroke-width="13" stroke-opacity="0.18" stroke-linecap="round" stroke-linejoin="round" />
      <!-- Hidden reference path for animateMotion -->
      <path id="ptl-active-motion-path" d="${activePathD}" fill="none" stroke="none" />
      <!-- Flowing Animated Dashed Beam (Komputer -> Target Slot) -->
      <path class="ptl-flowing-beam" d="${activePathD}" fill="none" stroke="url(#ptl-beam-grad)" stroke-width="6" stroke-dasharray="16 14" stroke-linecap="round" stroke-linejoin="round" />
      <!-- Entry Arrowhead at Target Compartment -->
      <polygon points="${entryArrowPts}" fill="#059669" class="ptl-svg-rack-active" />
      <!-- 3 High-Contrast Traveling Directional Arrows along path from Komputer -> Target Slot -->
      <g>
        <polygon points="-7,-5 8,0 -7,5 -3,0" fill="#d97706">
          <animateMotion dur="1.8s" begin="0s" repeatCount="indefinite" rotate="auto">
            <mpath href="#ptl-active-motion-path" />
          </animateMotion>
        </polygon>
        <polygon points="-7,-5 8,0 -7,5 -3,0" fill="#059669">
          <animateMotion dur="1.8s" begin="-0.6s" repeatCount="indefinite" rotate="auto">
            <mpath href="#ptl-active-motion-path" />
          </animateMotion>
        </polygon>
        <polygon points="-7,-5 8,0 -7,5 -3,0" fill="#0284c7">
          <animateMotion dur="1.8s" begin="-1.2s" repeatCount="indefinite" rotate="auto">
            <mpath href="#ptl-active-motion-path" />
          </animateMotion>
        </polygon>
      </g>
    </g>
  ` : '';

  const bannerIdleMsg = !isSlotEnabled
    ? `Slot ${slotKey} sedang nonaktif di Rak Maket (Lampu LED & Buzzer tidak dinyalakan)`
    : 'Jalur Penunjuk Arah Siaga (Lampu & Buzzer Dimatikan)';

  return `
    <!-- Banner Panduan Rute -->
    <div class="ptl-route-banner ${effectiveActive ? 'ptl-route-banner--active' : 'ptl-route-banner--idle'}">
      <div class="${effectiveActive ? 'ptl-route-text--active' : 'ptl-route-text--idle'}">
        <i class="fa-solid ${effectiveActive ? 'fa-route' : 'fa-circle-pause'}" style="color:${effectiveActive ? '#059669' : '#64748b'};"></i>
        <span>${effectiveActive ? routeHint : bannerIdleMsg}</span>
      </div>
      ${effectiveActive ? `
        <span class="ptl-route-badge--active ptl-svg-rack-active">
          <i class="fa-solid fa-volume-high"></i> SINKRON 1150ms (LED + BUZZER)
        </span>
      ` : `
        <span class="ptl-route-badge--idle">
          ${!isSlotEnabled ? 'SLOT NONAKTIF' : 'STANDBY / OFF'}
        </span>
      `}
    </div>

    <!-- Interactive SVG Floor Map (Layout 2x2 + Lorong Tengah Huruf "I" — Light Theme) -->
    <div class="ptl-svg-stage">
      <svg id="ptl-floor-map-svg" viewBox="0 0 680 424" style="width: 100%; max-width: 680px; height: auto; display: block;" role="img" aria-label="Denah Gudang Maket Rak A, B, C dan Komputer">
        <defs>
          <filter id="ptl-svg-glow-green" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="ptl-beam-grad" x1="100%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stop-color="#0284c7" />
            <stop offset="50%" stop-color="#0d9488" />
            <stop offset="100%" stop-color="#059669" />
          </linearGradient>
        </defs>

        <!-- Subtle Light Blueprint Background Lines -->
        <g stroke="#e2e8f0" stroke-width="1" opacity="0.85">
          <line x1="0" y1="215" x2="680" y2="215" stroke-dasharray="4 6" />
          <line x1="340" y1="0" x2="340" y2="424" stroke-dasharray="4 6" />
        </g>

        <!-- Base Neutral Corridors: Exact Letter "I" Geometry (Top Bar + Center Vertical Spine + Bottom Bar) -->
        <g id="svg-base-corridors" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <!-- Outer corridor border -->
          <path d="M 256 102 L 424 102" stroke="#cbd5e1" stroke-width="14" />
          <path d="M 340 102 L 340 328" stroke="#cbd5e1" stroke-width="14" />
          <path d="M 256 328 L 424 328" stroke="#cbd5e1" stroke-width="14" />
          <!-- Inner corridor track -->
          <path d="M 256 102 L 424 102" stroke="#eef2f6" stroke-width="6" />
          <path d="M 340 102 L 340 328" stroke="#eef2f6" stroke-width="6" />
          <path d="M 256 328 L 424 328" stroke="#eef2f6" stroke-width="6" />
          <!-- Junction nodes of the "I" spine -->
          <circle cx="340" cy="102" r="6" fill="#94a3b8" stroke="#ffffff" stroke-width="2" />
          <circle cx="340" cy="328" r="6" fill="#94a3b8" stroke="#ffffff" stroke-width="2" />
        </g>

        <!-- 3 Rack Group Containers (Rak B Top-Left, Rak C Top-Right, Rak A Bottom-Left) -->
        ${groupFramesSvg}

        <!-- 6 Individual Slot Compartments (B1, B2, C1, C2, A1, A2) -->
        ${slotBoxesSvg}

        <!-- Crisp Horizontal Divider Between Tingkat 1 & Tingkat 2 -->
        ${tierDividersSvg}

        <!-- Active Looping Flowing Guide Path (drawn above corridors & borders) -->
        ${activeFlowSvg}

        <!-- KOMPUTER Box (Pojok Bawah Kanan — 1 Kotak Utuh Titik Mulai Operator) -->
        <g id="svg-komputer-node">
          <text x="540" y="245" text-anchor="middle" fill="#0369a1" font-family="Montserrat, Inter, sans-serif" font-weight="800" font-size="12" letter-spacing="1.1">POSISI OPERATOR</text>
          <rect x="424" y="254" width="232" height="148" rx="12" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.5" />
          <circle cx="424" cy="328" r="6" fill="#0284c7" stroke="#ffffff" stroke-width="2" />
          <text x="540" y="318" text-anchor="middle" fill="#0c4a6e" font-family="Montserrat, Inter, sans-serif" font-weight="900" font-size="20" letter-spacing="0.8">💻 Komputer</text>
          <text x="540" y="342" text-anchor="middle" fill="#0369a1" font-family="Inter, sans-serif" font-weight="700" font-size="11.5">Meja Operator</text>
          <text x="540" y="362" text-anchor="middle" fill="#0284c7" font-family="Inter, sans-serif" font-weight="600" font-size="10">(Titik Awal Pengambilan)</text>
        </g>
      </svg>
    </div>
  `;
};

window.buildFloorMapContainerHtml = function (light, isStillActive) {
  const currentSlotCode = window.resolveFloorMapSlotCode(light);
  const svgFloorMapHtml = window.renderPickToLightFloorMapSvg(currentSlotCode, isStillActive, light);
  const rakSlots = typeof window.getRakMaketConfig === 'function' ? window.getRakMaketConfig() : [];
  const enabledMap = {};
  rakSlots.forEach(s => {
    enabledMap[String(s.id || '').replace('-', '').toUpperCase()] = Boolean(s.aktif);
  });

  const quickSlots = [
    { code: 'A1', label: 'A1 (Rak A Tk.1)' },
    { code: 'A2', label: 'A2 (Rak A Tk.2)' },
    { code: 'B1', label: 'B1 (Rak B Tk.1)' },
    { code: 'B2', label: 'B2 (Rak B Tk.2)' },
    { code: 'C1', label: 'C1 (Rak C Tk.1)' },
    { code: 'C2', label: 'C2 (Rak C Tk.2)' }
  ];

  const buttonsHtml = quickSlots.map(qs => {
    const isEnabled = enabledMap[qs.code] !== false;
    const isAct = isStillActive && currentSlotCode === qs.code && isEnabled;
    const bg = !isEnabled ? '#94a3b8' : (isAct ? '#059669' : '#0284c7');
    return `
      <button type="button" onclick="window.testQuickSlot('${qs.code}')" style="background: ${bg}; color: #ffffff; border: none; font-size: 10.5px; font-weight: 700; padding: 6px 10px; border-radius: 6px; cursor: pointer;">
        ${qs.label}${!isEnabled ? ' • Off' : ''}
      </button>
    `;
  }).join('');

  return `
    ${svgFloorMapHtml}

    <!-- Quick Test Bar 6 Slot Rak Maket (A1, A2, B1, B2, C1, C2) -->
    <div class="ptl-quick-test-bar">
      <div class="ptl-quick-test-label">
        <i class="fa-solid fa-bolt"></i> Uji Cepat Jalur Aliran &amp; Hardware ESP32 (Klik Slot di Denah atau Tombol):
      </div>
      <div style="display: flex; gap: 7px; flex-wrap: wrap;">
        ${buttonsHtml}
        <button type="button" onclick="window.dismissPickToLight('ALL')" style="background: #ef4444; color: #ffffff; border: none; font-size: 10.5px; font-weight: 700; padding: 6px 10px; border-radius: 6px; cursor: pointer;">
          Padamkan Semua (OFF)
        </button>
      </div>
    </div>
  `;
};

window.openDigitalTwinModal = function (txCode) {
  const modal = document.getElementById('modal-digital-twin-rack');
  if (!modal) return;

  let light = window.activePickToLights.find(l => l.txCode === txCode);
  if (!light && window.activePickToLights.length > 0) {
    light = window.activePickToLights[0];
  }
  if (!light) {
    const inactiveRef = window.lastInactiveFloorMapPayload || null;
    const lastTx = window.lastCompletedTxLog || (window.transactionLogs && window.transactionLogs[0]) || {};
    const stockCode = (inactiveRef && inactiveRef.stockCode) || lastTx.stock_code || '1328';
    const matchedRak = typeof window.resolveRakMaketForStockCode === 'function'
      ? window.resolveRakMaketForStockCode(stockCode)
      : null;
    const binloc = (inactiveRef && inactiveRef.binloc) || lastTx.binloc || '020307';
    const coord = window.parseBinlocClient(binloc);
    const slotCode = (inactiveRef && inactiveRef.rakSlotCode)
      || (matchedRak ? String(matchedRak.id).replace('-', '').toUpperCase() : window.resolveFloorMapSlotCode({ stockCode, lamp_number: coord.lamp_number }));
    const rakLabel = (inactiveRef && inactiveRef.rakMaketLabel)
      || (matchedRak ? `${matchedRak.rak} - Tingkat ${matchedRak.tingkat}` : coord.rack);
    light = {
      txCode: (inactiveRef && inactiveRef.txCode) || lastTx.tx_code || `STANDBY-${slotCode}`,
      stockCode: stockCode,
      namaMaterial: (inactiveRef && inactiveRef.namaMaterial) || lastTx.namaMaterial || lastTx.item_name || 'BEARING 6205',
      qty: (inactiveRef && inactiveRef.qty) || lastTx.qty || 1,
      binloc: binloc,
      rack: rakLabel,
      rakMaketId: (inactiveRef && inactiveRef.rakMaketId) || (matchedRak ? matchedRak.id : null),
      rakSlotCode: slotCode,
      rakMaketLabel: rakLabel,
      rakAktif: inactiveRef ? Boolean(inactiveRef.rakAktif) : (matchedRak ? Boolean(matchedRak.aktif) : true),
      level: coord.level,
      slot: coord.slot,
      zone: coord.zone,
      led_index: coord.led_index,
      lamp_number: (matchedRak && matchedRak.hw_rack) || coord.lamp_number,
      gpio_pin: coord.gpio_pin,
      led_gpio: coord.led_gpio,
      buzzer_gpio: coord.buzzer_gpio,
      audio_pattern: coord.audio_pattern,
      color_hex: '#00d2ff',
      color_name: 'Cyan Biru',
      status: 'INACTIVE'
    };
  }

  const slotCode = window.resolveFloorMapSlotCode(light);
  light.rakSlotCode = slotCode;

  window.currentViewingTxCode = light.txCode;
  window.currentFloorMapLight = light;

  const isStillActive = window.activePickToLights.some(l => l.txCode === light.txCode) && light.rakAktif !== false;
  const mirrorNote = light.lamp_number === 5 ? ' / Mirror D21' : (light.lamp_number === 6 ? ' / Mirror D22' : '');

  // Render Telemetry metadata (Stock Code, Nama Material, Binloc, Qty Ambil, Hardware Pins)
  const metaContainer = document.getElementById('digital-twin-meta');
  if (metaContainer) {
    metaContainer.innerHTML = `
      <div class="ptl-meta-card">
        <div class="ptl-meta-label">Stock Code &amp; Material</div>
        <div class="ptl-meta-value-stock" title="${light.stockCode} - ${light.namaMaterial}">
          <span class="ptl-meta-code">[${light.stockCode || '-'}]</span> ${light.namaMaterial}
        </div>
      </div>
      <div class="ptl-meta-card">
        <div class="ptl-meta-label">Slot Maket &amp; Binloc</div>
        <div class="ptl-meta-value-binloc">
          <strong>${slotCode}</strong> (${light.rack}) &bull; ${light.binloc}
        </div>
      </div>
      <div class="ptl-meta-card">
        <div class="ptl-meta-label">Qty Ambil</div>
        <div class="ptl-meta-value-qty">
          ${light.qty || 1} Unit
        </div>
      </div>
      <div class="ptl-meta-card">
        <div class="ptl-meta-label">Aktuator ESP32 (COM7)</div>
        <div class="ptl-meta-value-actuator">
          <span><i class="fa-solid fa-lightbulb" style="color: ${isStillActive ? '#059669' : '#64748b'};"></i> LED: <b>GPIO ${light.led_gpio || light.gpio_pin}</b> (${isStillActive ? 'Kedip Sinkron' : 'Mati'})</span>
          <span><i class="fa-solid fa-volume-high" style="color: ${isStillActive ? '#d97706' : '#64748b'};"></i> Buzzer: <b>GPIO ${light.buzzer_gpio || 14}${mirrorNote}</b></span>
        </div>
      </div>
    `;
  }

  // Update Rack Title
  const titleEl = document.getElementById('digital-twin-rack-title');
  if (titleEl) {
    titleEl.textContent = `Denah Alir Komputer -> Slot ${slotCode} (${light.rack})`;
  }

  // Render Interactive Floor Map SVG + Quick Test Bar
  const gridContainer = document.getElementById('digital-twin-rack-grid');
  if (gridContainer) {
    gridContainer.innerHTML = window.buildFloorMapContainerHtml(light, isStillActive);
  }

  // Update Footer Button & Status
  const btnTurnOff = document.getElementById('btn-dt-turn-off');
  const statusEl = document.getElementById('digital-twin-footer-status');

  if (btnTurnOff) {
    if (isStillActive) {
      btnTurnOff.disabled = false;
      btnTurnOff.style.opacity = '1';
      btnTurnOff.style.cursor = 'pointer';
      btnTurnOff.innerHTML = '<i class="fa-solid fa-power-off"></i> Selesai Ambil / Matikan Lampu &amp; Buzzer';
    } else {
      btnTurnOff.disabled = true;
      btnTurnOff.style.opacity = '0.5';
      btnTurnOff.style.cursor = 'not-allowed';
      btnTurnOff.innerHTML = '<i class="fa-solid fa-check"></i> Lampu &amp; Buzzer Telah Mati';
    }
  }

  if (statusEl) {
    if (isStillActive) {
      statusEl.innerHTML = `<span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #059669; box-shadow: 0 0 6px rgba(5, 150, 105, 0.55); animation: ptl-sync-rhythm 1.15s infinite;"></span> Garis penunjuk mengalir ke <strong>Slot ${slotCode} (${light.rack})</strong> &bull; LED &amp; Buzzer berkedip sinkron`;
    } else if (light.rakAktif === false) {
      statusEl.innerHTML = `<span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #d97706;"></span> Slot <strong>${slotCode} (${light.rack})</strong> sedang nonaktif di Rak Maket &bull; LED &amp; Buzzer tidak dinyalakan`;
    } else {
      statusEl.innerHTML = `<span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #64748b;"></span> Aliran arah dihentikan &bull; Indikator lampu &amp; buzzer rak mati`;
    }
  }

  modal.style.display = 'flex';
};

window.closeDigitalTwinModal = function () {
  const modal = document.getElementById('modal-digital-twin-rack');
  if (modal) {
    modal.style.display = 'none';
  }
};


