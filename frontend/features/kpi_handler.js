/**
 * KPI Handler Feature Module
 * Capstone Smart Warehouse Dashboard
 * Calculates and updates 4 Dynamic KPI Cards on top of dashboard
 */

window.updateKPIs = function () {
  const dataset = (typeof window.getActiveDataset === 'function' ? window.getActiveDataset() : null) || window.warehouseData || [];
  const logs = window.transactionLogs || [];

  const kpiTotalSkuEl = document.getElementById('kpiTotalSku');
  const kpiTotalSohEl = document.getElementById('kpiTotalSoh');
  const kpiTotalTxEl = document.getElementById('kpiTotalTx');
  const kpiTxDetailEl = document.getElementById('kpiTxDetail');
  const kpiUnitInfoEl = document.getElementById('kpiUnitInfo');

  let totalSoh = 0;
  let countUnit12 = 0;
  let countUnit9 = 0;

  dataset.forEach(item => {
    if (!item) return;
    const sohVal = parseInt(item.soh !== undefined ? item.soh : (item['Stok SOH'] || 0), 10) || 0;
    if (sohVal > 0) totalSoh += sohVal;

    const unit = String(item.unit_kerja || item.warehouse_unit || item.binloc || '').toUpperCase();
    if (unit.includes('9') || unit.includes('PT')) {
      countUnit9++;
    } else {
      countUnit12++;
    }
  });

  // 1. Total Material SKU
  if (kpiTotalSkuEl) {
    kpiTotalSkuEl.textContent = dataset.length.toLocaleString('id-ID');
  }

  // 2. Total SOH
  if (kpiTotalSohEl) {
    kpiTotalSohEl.textContent = totalSoh.toLocaleString('id-ID');
  }

  // 3. Total Transaksi
  if (kpiTotalTxEl) {
    kpiTotalTxEl.textContent = logs.length.toLocaleString('id-ID');
  }
  if (kpiTxDetailEl) {
    const belumTerbitCount = logs.filter(l => l.status === 'Belum Terbit' || l.jenis === 'Belum Terbit').length;
    const sudahTerbitCount = logs.length - belumTerbitCount;
    kpiTxDetailEl.textContent = `Belum Terbit: ${belumTerbitCount} | Sudah Terbit: ${sudahTerbitCount}`;
  }

  // 4. Integrasi Gudang (2 baris vertikal tanpa pemisah '|')
  if (kpiUnitInfoEl) {
    kpiUnitInfoEl.innerHTML = `<span class="kpi-unit-line">Unit 1-2: ${countUnit12.toLocaleString('id-ID')} SKU</span><span class="kpi-unit-line">Unit 9: ${countUnit9.toLocaleString('id-ID')} SKU</span>`;
  }
};

window.updateKPI = window.updateKPIs;

