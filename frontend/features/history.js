/**
 * History Feature Module
 * Capstone Smart Warehouse Dashboard
 * Renders transaction history table, handles IR status, slip reprint, and local Excel export
 */

function parseRecordTimestamp(record) {
  if (!record) return 0;
  if (typeof record.timestamp === 'number') return record.timestamp;
  const rawDate = record.date || record.waktu || '';
  if (!rawDate) return 0;
  const parsed = Date.parse(rawDate);
  if (!isNaN(parsed)) return parsed;
  return 0;
}

window.renderHistory = function() {
  const container = document.getElementById('tbody-belum-terbit') || document.getElementById('historyTableBody');
  const badgeBelumTerbit = document.getElementById('badge-belum-terbit');
  if (!container) return;

  const rawLogs = window.transactionLogs || [];
  const logs = Array.isArray(rawLogs) ? [...rawLogs] : Object.values(rawLogs);

  // Update badge count
  const belumTerbitCount = logs.filter(l => l.status === 'Belum Terbit' || l.jenis === 'Belum Terbit').length;
  if (badgeBelumTerbit) {
    if (belumTerbitCount > 0) {
      badgeBelumTerbit.textContent = belumTerbitCount;
      badgeBelumTerbit.style.display = 'inline-block';
    } else {
      badgeBelumTerbit.style.display = 'none';
    }
  }

  const searchInput = document.getElementById('historySearchInput');
  const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';

  const filterEl = document.getElementById('filter-ir-belum-terbit');
  const filterUnit = filterEl ? filterEl.value : 'ALL';

  const filteredLogs = logs.filter(log => {
    if (!log) return false;

    // Search query filter
    if (searchTerm) {
      const txCode = String(log.tx_code || log.kodeTx || '').toLowerCase();
      const stockCode = String(log.stock_code || log.stockCode || '').toLowerCase();
      const itemName = String(log.item_name || log.namaMaterial || '').toLowerCase();
      const userName = String(log.user_name || log.teknisi || '').toLowerCase();

      if (!stockCode.includes(searchTerm) && !itemName.includes(searchTerm) && !txCode.includes(searchTerm) && !userName.includes(searchTerm)) {
        return false;
      }
    }

    // Unit filter
    if (filterUnit !== 'ALL') {
      const wh = String(log.warehouse_unit || log.binloc || '').toUpperCase();
      if (filterUnit === 'GP' && !(wh.includes('1') || wh.includes('2') || wh.includes('GP'))) {
        return false;
      } else if (filterUnit === 'PT' && !(wh.includes('9') || wh.includes('PT'))) {
        return false;
      }
    }

    return true;
  });

  if (filteredLogs.length === 0) {
    container.innerHTML = `
      <tr>
        <td colspan="10" style="text-align: center; padding: 2.5rem; color: #64748b;">
          <i class="fa-solid fa-clock-rotate-left" style="font-size: 2rem; color: #0284c7; margin-bottom: 0.5rem; display: block;"></i>
          Belum ada riwayat transaksi material. Silakan ambil barang di tab "Cari & Ambil Barang".
        </td>
      </tr>
    `;
    return;
  }

  container.innerHTML = filteredLogs.map((log) => {
    const txCode = log.tx_code || log.kodeTx || '-';
    const isSudahTerbit = log.status === 'Sudah Terbit' || log.jenis === 'Sudah Terbit' || Boolean(log.ir_number);

    let jenisBadge = isSudahTerbit 
      ? `<span class="badge-jenis-status" style="color: #10b981; font-weight: 700; background: #ecfdf5; padding: 4px 8px; border-radius: 4px; border: 1px solid #a7f3d0; font-size: 0.78rem; display: inline-flex; align-items: center; gap: 4px;"><i class="fa-solid fa-circle-check"></i> Sudah Terbit ${log.ir_number ? `(${log.ir_number})` : ''}</span>`
      : `<span class="badge-jenis-status" style="color: #ef4444; font-weight: 700; background: #fef2f2; padding: 4px 8px; border-radius: 4px; border: 1px solid #fecaca; font-size: 0.78rem; display: inline-flex; align-items: center; gap: 4px;"><i class="fa-solid fa-clock"></i> Belum Terbit</span>`;

    return `
      <tr class="row-urgent">
        <td style="white-space: nowrap; font-size: 11px;">${log.date || log.waktu || '-'}</td>
        <td><span class="tx-badge" style="color: #0284c7; font-weight: 800; font-family: monospace;">${txCode}</span></td>
        <td style="font-weight: 800; color: #0284c7;">${log.stock_code || log.stockCode || '-'}</td>
        <td style="font-weight: 700; text-align: left;">${log.item_name || log.namaMaterial || '-'}</td>
        <td style="font-weight: 800; color: #d97706; text-align: center;">${log.qty || log.jumlah || 0} ${log.unit || 'PCS'}</td>
        <td>${log.user_name || log.teknisi || '-'}</td>
        <td>${log.helper_name || log.helper || '-'}</td>
        <td>${log.bidang || log.bidangKerja || '-'}</td>
        <td style="text-align: center;">${jenisBadge}</td>
        <td style="white-space: nowrap; text-align: center;">
          <div style="display: flex; gap: 6px; align-items: center; justify-content: center;">
            ${!isSudahTerbit ? `
            <button class="btn btn-sm btn-yellow" onclick="window.terbitkanIR('${txCode}')" title="Tandai IR Terbit" style="padding: 4px 8px; font-size: 11px; cursor: pointer;">
              <i class="fa-solid fa-check"></i> Terbitkan IR
            </button>` : ''}
            <button class="btn btn-sm btn-outline" onclick="window.reprintSlip('${txCode}')" title="Cetak Ulang Slip" style="padding: 4px 8px; font-size: 11px; cursor: pointer;">
              <i class="fa-solid fa-print"></i> Slip
            </button>
            <button class="btn btn-sm btn-red" onclick="window.batalkanTransaksi('${txCode}')" title="Batalkan & Kembalikan Stok" style="padding: 4px 8px; font-size: 11px; cursor: pointer;">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
};

window.reprintSlip = function(txCode) {
  const logs = window.transactionLogs || [];
  const log = logs.find(l => (l.tx_code || l.kodeTx) === txCode);
  if (!log) {
    alert("Transaksi tidak ditemukan!");
    return;
  }
  if (typeof window.renderSlipModal === 'function') {
    window.renderSlipModal(log);
  }
};

window.terbitkanIR = function(txCode) {
  const logs = window.transactionLogs || [];
  const log = logs.find(l => (l.tx_code || l.kodeTx) === txCode);
  if (!log) return;

  const irNumber = prompt(`Masukkan Nomor IR Resmi untuk Transaksi ${txCode}:`, `IR-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`);
  if (!irNumber) return;

  log.status = 'Sudah Terbit';
  log.jenis = 'Sudah Terbit';
  log.ir_number = irNumber.trim();

  try {
    localStorage.setItem('capstone_tx_logs', JSON.stringify(logs));
  } catch (e) {}

  window.renderHistory();
  if (typeof window.updateKPIs === 'function') window.updateKPIs();
  if (typeof window.renderVisualisasiCharts === 'function') window.renderVisualisasiCharts();
  alert(`Nomor IR (${irNumber}) berhasil disimpan untuk transaksi ${txCode}!`);
};

window.batalkanTransaksi = async function(txCode) {
  const logs = window.transactionLogs || [];
  const index = logs.findIndex(l => (l.tx_code || l.kodeTx) === txCode);
  if (index === -1) return;

  const log = logs[index];
  const confirmCancel = confirm(`Batalkan transaksi ${txCode} (${log.item_name} x ${log.qty})?\n\nStok sebanyak ${log.qty} akan dikembalikan ke SOH rak.`);
  if (!confirmCancel) return;

  // Restore SOH in dataset
  const dataset = window.warehouseData || [];
  const targetItem = dataset.find(i => i.stock_code === log.stock_code);
  if (targetItem) {
    targetItem.soh = (parseInt(targetItem.soh || 0, 10)) + (parseInt(log.qty || 1, 10));
    await window.saveMasterDataToDB(dataset);
  }

  // Remove from logs
  logs.splice(index, 1);
  window.transactionLogs = logs;

  try {
    localStorage.setItem('capstone_tx_logs', JSON.stringify(logs));
  } catch (e) {}

  window.renderHistory();
  if (typeof window.renderCatalog === 'function') window.renderCatalog();
  if (typeof window.updateKPIs === 'function') window.updateKPIs();
  if (typeof window.renderVisualisasiCharts === 'function') window.renderVisualisasiCharts();

  if (typeof window.addNotification === 'function') {
    window.addNotification(`Transaksi ${txCode} dibatalkan. Stok ${log.item_name} dipulihkan.`);
  }
};

window.hapusSemuaTransaksi = async function() {
  if (!confirm("⚠️ PERINGATAN: Apakah Anda yakin ingin MENGHAPUS SEMUA riwayat transaksi lokal?\n\n(Catatan: SOH yang telah berkurang tidak akan otomatis bertambah kembali jika memilih reset massal ini).")) {
    return;
  }

  window.transactionLogs = [];
  try {
    localStorage.removeItem('capstone_tx_logs');
  } catch (e) {}

  if (window.API && typeof window.API.resetLogs === 'function') {
    window.API.resetLogs().catch(() => {});
  }

  window.renderHistory();
  if (typeof window.updateKPIs === 'function') window.updateKPIs();
  if (typeof window.renderVisualisasiCharts === 'function') window.renderVisualisasiCharts();
  alert("Seluruh riwayat transaksi telah dibersihkan.");
};

window.exportHistoryExcel = function() {
  const logs = window.transactionLogs || [];
  if (logs.length === 0) {
    alert("Tidak ada data riwayat transaksi untuk diekspor.");
    return;
  }

  if (typeof XLSX === 'undefined') {
    alert("Library XLSX belum siap.");
    return;
  }

  const exportData = logs.map((log, idx) => ({
    "No": idx + 1,
    "Kode Transaksi": log.tx_code || log.kodeTx || '-',
    "Waktu": log.date || log.waktu || '-',
    "Stock Code": log.stock_code || '-',
    "Nama Material": log.item_name || '-',
    "Jumlah": log.qty || 0,
    "Satuan": log.unit || 'PCS',
    "Pemohon / Teknisi": log.user_name || '-',
    "Helper Gudang": log.helper_name || '-',
    "Bidang": log.bidang || '-',
    "Binloc": log.binloc || '-',
    "Status IR": log.status || log.jenis || 'Belum Terbit',
    "Nomor IR": log.ir_number || '-'
  }));

  const ws = XLSX.utils.json_to_sheet(exportData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Riwayat Transaksi");
  XLSX.writeFile(wb, `Riwayat_Pengambilan_Barang_${new Date().toISOString().slice(0, 10)}.xlsx`);
};

document.addEventListener('DOMContentLoaded', () => {
  const searchInput = document.getElementById('historySearchInput');
  const clearBtn = document.getElementById('clearHistoryBtn');
  const filterUnit = document.getElementById('filter-ir-belum-terbit');

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      if (clearBtn) clearBtn.style.display = searchInput.value ? 'inline-block' : 'none';
      window.renderHistory();
    });
  }

  if (clearBtn && searchInput) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      clearBtn.style.display = 'none';
      window.renderHistory();
    });
  }

  if (filterUnit) {
    filterUnit.addEventListener('change', () => {
      window.renderHistory();
    });
  }
});

