/**
 * Dynamic Excel / CSV Reader & Full Reset + Replace Pipeline Module
 * Capstone Smart Warehouse Dashboard (PLN Nusantara Power UP Paiton)
 * Supports uploading Master Inventory (.xlsx / .xls / .csv) with:
 *   1. Strict RBAC (Inventori Kontrol & Gudang ONLY)
 *   2. Safe Validation BEFORE deleting any existing data
 *   3. Explicit user confirmation before Full Reset & Replace
 *   4. Complete wipe of old materials, transactions, IR, notifications & browser caches
 *      while preserving Manajemen Akun (accounts/passwords), active login session, & Rak Maket config
 */

const sanitizeNumber = (val) => {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val && val !== 0) return 0;
  const s = String(val).trim().replace(/[^\d,.-]/g, '');
  if (!s) return 0;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) {
    return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0;
  }
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) {
    return parseFloat(s.replace(/,/g, '')) || 0;
  }
  if (/^\d+,\d+$/.test(s)) {
    return parseFloat(s.replace(',', '.')) || 0;
  }
  return parseFloat(s) || 0;
};

const normalizeStockCode = (val) => {
  if (val === undefined || val === null) return '';
  const s = String(val).trim();
  if (!s) return '';
  if (s.toUpperCase().startsWith('P') || !/^\d+$/.test(s)) {
    return s;
  }
  return s.replace(/^0+/, '') || '0';
};

const readFileAsArrayBuffer = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = (e) => resolve(new Uint8Array(e.target.result));
  reader.onerror = (e) => reject(e);
  reader.readAsArrayBuffer(file);
});

const processInChunks = async (array, chunkSize, processFn, onProgress) => {
  const total = array.length;
  for (let i = 0; i < total; i += chunkSize) {
    const chunk = array.slice(i, i + chunkSize);
    processFn(chunk, i, total);
    if (onProgress) {
      onProgress(Math.min(i + chunkSize, total), total);
    }
    await new Promise(resolve => setTimeout(resolve, 0));
  }
};

window.openUploadModal = function () {
  if (typeof window.hasRole === 'function' && !window.hasRole('ikg')) {
    alert('Akses ditolak: hanya peran Inventori Kontrol & Gudang yang dapat mengunggah database baru.');
    return;
  }
  const modal = document.getElementById('modal-upload-dual');
  if (modal) {
    modal.style.display = 'flex';
  }
  const fileInput = document.getElementById('file-master-excel') || document.getElementById('file-pljm01');
  if (fileInput) fileInput.value = '';
  const msgEl = document.getElementById('upload-status-msg');
  if (msgEl) msgEl.textContent = '';
};

window.closeUploadModal = function () {
  const modal = document.getElementById('modal-upload-dual');
  if (modal) {
    modal.style.display = 'none';
  }
  const msgEl = document.getElementById('upload-status-msg');
  if (msgEl) msgEl.textContent = '';
};

window.processExcelUpload = async function () {
  if (typeof window.hasRole === 'function' && !window.hasRole('ikg')) {
    alert('Akses ditolak (403): hanya peran Inventori Kontrol & Gudang yang dapat mengunggah database baru.');
    return;
  }

  const masterInput = document.getElementById('file-master-excel');
  const fallbackInput = document.getElementById('file-pljm01');
  const msgEl = document.getElementById('upload-status-msg');
  const btnProcess = document.getElementById('btn-proses-dual');

  const file = (masterInput && masterInput.files && masterInput.files[0]) ||
               (fallbackInput && fallbackInput.files && fallbackInput.files[0]) ||
               null;

  if (!file) {
    alert('Silakan pilih file database baru (.xlsx / .xls / .csv) terlebih dahulu!');
    return;
  }

  if (btnProcess) {
    btnProcess.disabled = true;
    btnProcess.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Memvalidasi File...';
  }
  if (msgEl) {
    msgEl.style.color = '#0284c7';
    msgEl.textContent = `Membaca & memvalidasi ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)...`;
  }

  try {
    // =========================================================================
    // STEP 1: SAFE PARSE & VALIDATION BEFORE TOUCHING ANY OLD DATA
    // =========================================================================
    const buffer = await readFileAsArrayBuffer(file);
    await new Promise(resolve => setTimeout(resolve, 30));

    let wb;
    try {
      wb = XLSX.read(buffer, { type: 'array' });
    } catch (parseErr) {
      throw new Error('File tidak dapat dibaca atau rusak. Pastikan format .xlsx, .xls, atau .csv valid. Data lama tidak dihapus.');
    }

    if (!wb || !Array.isArray(wb.SheetNames) || wb.SheetNames.length === 0) {
      throw new Error('File tidak memiliki lembar kerja (sheet) yang valid. Data lama tidak dihapus.');
    }

    const targetSheetName = wb.SheetNames.includes('Data Master') ? 'Data Master' : wb.SheetNames[0];
    const ws = wb.Sheets[targetSheetName];
    if (!ws) {
      throw new Error(`Sheet '${targetSheetName}' tidak ditemukan. Data lama tidak dihapus.`);
    }

    const rawRows = XLSX.utils.sheet_to_json(ws);
    if (!rawRows || rawRows.length === 0) {
      throw new Error('File kosong (0 baris data). Proses dibatalkan dan data lama tetap aman.');
    }

    if (msgEl) {
      msgEl.textContent = `Memvalidasi ${rawRows.length.toLocaleString('id-ID')} baris material...`;
    }

    const rawItems = [];
    const chunkSize = 2500;

    await processInChunks(rawRows, chunkSize, (chunk, startIndex) => {
      chunk.forEach((r, idx) => {
        const rawSc = r['Stock Code'] !== undefined ? r['Stock Code']
          : (r['stock_code'] !== undefined ? r['stock_code']
            : (r['STOCK CODE'] !== undefined ? r['STOCK CODE']
              : (r['Kode Barang'] !== undefined ? r['Kode Barang']
                : (r['SKU'] !== undefined ? r['SKU'] : r['stockcode']))));
        const sc = normalizeStockCode(rawSc);
        if (!sc) return;

        const nm = String(r['Nama Material'] || r['nama_material'] || r['name'] || r['Nama Barang'] || r['Material'] || r['Deskripsi'] || 'Material Item').trim();
        const brand = String(r['Mnemonic'] || r['Brand'] || r['brand'] || r['Merk'] || '-').trim();
        const desc = String(r['Deskripsi'] || r['description'] || r['Deskripsi Tambahan'] || r['desc'] || nm || '-').trim();
        const partNo = String(r['Part No'] || r['part_no'] || r['Part Number'] || '-').trim();
        const kondisi = String(r['Kondisi'] || r['kondisi'] || r['Status Mat'] || 'Baik').trim();

        const sohRaw = r['Stok SOH'] !== undefined ? r['Stok SOH']
          : (r['soh'] !== undefined ? r['soh']
            : (r['Quantity'] !== undefined ? r['Quantity']
              : (r['SOH'] !== undefined ? r['SOH']
                : (r['Stok'] !== undefined ? r['Stok'] : (r['Qty'] || 0)))));
        const soh = Math.max(0, Math.round(sanitizeNumber(sohRaw)));

        const unit = String(r['Satuan'] || r['unit'] || r['Unit Of Issue'] || r['Unit of Issue'] || r['UoM'] || 'PCS').trim().toUpperCase() || 'PCS';
        const binloc = String(r['Lokasi Rak'] || r['Binloc'] || r['binloc'] || r['Bin Code'] || r['bin_code'] || r['Lokasi'] || 'NO_BIN').trim();
        const gudang = String(r['Gudang'] || r['Warehouse'] || r['warehouse'] || r['unit_kerja'] || r['Unit Kerja'] || 'GP03').trim();
        const bidangVal = String(r['Bidang'] || r['bidang'] || r['Kategori'] || r['category'] || (gudang === 'PT01' || sc.toUpperCase().startsWith('P') ? 'Umum - Unit 9' : 'Umum - Unit 1 & 2')).trim();

        rawItems.push({
          id: startIndex + idx + 1,
          stock_code: sc,
          name: nm,
          brand: brand,
          part_no: partNo,
          description: desc,
          kondisi: kondisi,
          soh: soh,
          unit: unit,
          binloc: binloc,
          warehouse_unit: gudang,
          unit_kerja: gudang,
          bidang: bidangVal,
          category: bidangVal
        });
      });
    }, (processed, total) => {
      const pct = Math.round((processed / total) * 100);
      if (msgEl) {
        msgEl.textContent = `Memvalidasi kolom & baris: ${processed.toLocaleString('id-ID')} / ${total.toLocaleString('id-ID')} (${pct}%)...`;
      }
    });

    if (rawItems.length === 0) {
      throw new Error('Kolom wajib "Stock Code" (atau SKU / Kode Barang) tidak ditemukan atau kosong. Data lama tidak dihapus.');
    }

    // Deduplicate by stock_code cleanly
    const itemMap = new Map();
    rawItems.forEach(item => {
      if (itemMap.has(item.stock_code)) {
        const existing = itemMap.get(item.stock_code);
        existing.soh += item.soh;
        if (existing.binloc === 'NO_BIN' && item.binloc !== 'NO_BIN') {
          existing.binloc = item.binloc;
        }
        if ((!existing.bidang || existing.bidang.startsWith('Umum')) && item.bidang && !item.bidang.startsWith('Umum')) {
          existing.bidang = item.bidang;
          existing.category = item.bidang;
        }
      } else {
        itemMap.set(item.stock_code, item);
      }
    });

    const finalItems = Array.from(itemMap.values());
    finalItems.forEach((it, idx) => { it.id = idx + 1; });
    const availSohCount = finalItems.filter(it => Number(it.soh || 0) > 0).length;

    // =========================================================================
    // STEP 2: EXPLICIT CONFIRMATION BEFORE FULL RESET & REPLACE
    // =========================================================================
    const confirmed = window.confirm(
      `Mengunggah database baru ("${file.name}" — ${finalItems.length.toLocaleString('id-ID')} SKU valid, ${availSohCount.toLocaleString('id-ID')} SOH > 0) akan mereset seluruh data stok dan riwayat transaksi sebelumnya (Pengeluaran Tanpa IR, Administrasi IR, Riwayat Pengeluaran, dan Notifikasi) serta menggantinya 100% dengan isi file ini.\n\nAkun pengguna (Manajemen Akun) dan konfigurasi Rak Maket tetap dipertahankan.\n\nLanjutkan?`
    );

    if (!confirmed) {
      if (msgEl) {
        msgEl.style.color = '#64748b';
        msgEl.textContent = 'Proses dibatalkan oleh pengguna. Data lama tidak berubah.';
      }
      return;
    }

    // =========================================================================
    // STEP 3: FULL RESET & REPLACE ON BACKEND FIRST (ATOMIC & RBAC-GUARDED)
    // =========================================================================
    if (btnProcess) {
      btnProcess.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Mereset & Menyimpan Database Baru...';
    }
    if (msgEl) {
      msgEl.style.color = '#0284c7';
      msgEl.textContent = `Mereset data lama & menyimpan ${finalItems.length.toLocaleString('id-ID')} SKU ke server...`;
    }

    let serverResp = null;
    if (window.API && typeof window.API.uploadDatabaseChunked === 'function') {
      serverResp = await window.API.uploadDatabaseChunked(
        finalItems,
        { filename: file.name },
        (progressText) => {
          if (msgEl) msgEl.textContent = progressText;
        }
      );
    } else if (window.API && typeof window.API.uploadDatabaseServer === 'function') {
      serverResp = await window.API.uploadDatabaseServer(finalItems, { filename: file.name });
    }

    // =========================================================================
    // STEP 4: TOTAL FRONTEND MEMORY & CACHE RESET (PRESERVE AUTH & RAK MAKET!)
    // =========================================================================
    // 4a. Save new master items to IndexedDB (CapstoneWarehouseDB)
    if (typeof window.saveMasterDataToDB === 'function') {
      await window.saveMasterDataToDB(finalItems);
    }

    // 4b. Wipe old transaction / IR / ROP / form state in memory
    window.warehouseData = finalItems;
    window.itemsData = finalItems;
    window.totalMasterSkuCount = (serverResp && typeof serverResp.count === 'number') ? serverResp.count : finalItems.length;
    if (serverResp && Array.isArray(serverResp.rak_maket) && serverResp.rak_maket.length > 0) {
      window.rakMaketServerSlots = serverResp.rak_maket;
      try { localStorage.setItem('capstone_rak_maket_config_v2', JSON.stringify(serverResp.rak_maket)); } catch (e) {}
    }
    window.transactionLogs = [];
    window.currentTxDraft = null;
    window.selectedIrTxCodes = new Set();
    window.irPanelExpanded = false;
    window.pendingConfirmIssueCodes = [];
    window.fpCatalogSearchTerm = '';
    window.catalogCurrentPage = 1;
    window.activeRopStatus = null;
    window.__ropBaselineBySku = {};
    window.__lastRopGroups = null;

    // 4c. Wipe old transaction & notification caches in localStorage
    //     (STRICTLY PRESERVE capstone_auth_accounts, capstone_rak_maket_config_v2, & sessionStorage auth!)
    const nowWib = (serverResp && serverResp.last_updated_wib)
      ? serverResp.last_updated_wib
      : (new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB');

    try {
      localStorage.setItem('capstone_tx_logs', JSON.stringify([]));
      localStorage.setItem('capstone_db_replaced', '1');
      localStorage.setItem('capstone_last_update_wib', nowWib);
    } catch (e) {}

    if (typeof window.clearAllNotifications === 'function') {
      window.clearAllNotifications();
    }

    // 4d. Reset Formulir Pengambilan rows, ROP drawer, & tab filters so no stale state lingers
    if (typeof window.resetFormulirPengambilan === 'function') {
      window.resetFormulirPengambilan(true);
    }
    if (typeof window.closeRopDrawer === 'function') {
      window.closeRopDrawer();
    }
    const fpBid = document.getElementById('fp-bidang');
    if (fpBid && !fpBid.disabled) fpBid.value = '';
    const dashBid = document.getElementById('dash-bidang-filter');
    if (dashBid) dashBid.value = 'ALL';
    if (typeof window.resetTanpaIrFilters === 'function') window.resetTanpaIrFilters();
    if (typeof window.resetHistoryFilters === 'function') window.resetHistoryFilters();

    // 4e. Update 'Terakhir Update' timestamp
    const timeEl = document.getElementById('timeLastUpdate');
    if (timeEl) timeEl.textContent = nowWib;

    // 4f. Refresh EVERY view (Sidebar badges -> 0, Formulir Katalog, Dashboard, Tanpa IR, Admin IR, Riwayat, ROP, Rak Maket)
    if (typeof window.refreshAllViews === 'function') {
      window.refreshAllViews();
    } else {
      if (typeof window.updateKPIs === 'function') window.updateKPIs();
      if (typeof window.renderCatalog === 'function') window.renderCatalog();
    }

    // 4g. Emit clean summary notification
    const summaryMsg = `Database berhasil direset & diganti (${finalItems.length.toLocaleString('id-ID')} SKU total, ${availSohCount.toLocaleString('id-ID')} SKU SOH > 0). Seluruh transaksi lama direset ke 0.`;
    if (typeof window.addNotification === 'function') {
      window.addNotification(summaryMsg);
    }

    if (msgEl) {
      msgEl.style.color = '#10b981';
      msgEl.textContent = `Berhasil: ${finalItems.length.toLocaleString('id-ID')} SKU dimuat (${availSohCount.toLocaleString('id-ID')} SOH > 0). Riwayat lama telah direset.`;
    }

    setTimeout(() => {
      window.closeUploadModal();
    }, 500);

  } catch (err) {
    console.error('Excel Upload Error:', err);
    if (msgEl) {
      msgEl.style.color = '#ef4444';
      msgEl.textContent = `Gagal: ${err.message}`;
    }
    alert('Gagal memproses file database: ' + err.message);
  } finally {
    if (btnProcess) {
      btnProcess.disabled = false;
      btnProcess.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Proses &amp; Muat Data Master';
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const btnOpenModal = document.getElementById('btn-buka-modal-upload');
  const btnCloseModal = document.getElementById('btn-tutup-modal-upload');
  const btnCancelModal = document.getElementById('btn-batal-modal-upload');
  const btnProcess = document.getElementById('btn-proses-dual');
  const masterInput = document.getElementById('file-master-excel');

  if (btnOpenModal) btnOpenModal.addEventListener('click', window.openUploadModal);
  if (btnCloseModal) btnCloseModal.addEventListener('click', window.closeUploadModal);
  if (btnCancelModal) btnCancelModal.addEventListener('click', window.closeUploadModal);
  if (btnProcess) btnProcess.addEventListener('click', window.processExcelUpload);

  if (masterInput) {
    masterInput.addEventListener('change', () => {
      const msgEl = document.getElementById('upload-status-msg');
      if (masterInput.files && masterInput.files[0]) {
        const f = masterInput.files[0];
        if (msgEl) {
          msgEl.style.color = '#0284c7';
          msgEl.textContent = `File terpilih: ${f.name} (${(f.size / 1024 / 1024).toFixed(2)} MB)`;
        }
      }
    });
  }
});
