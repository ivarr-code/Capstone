/**
 * Visualisasi Data Feature Module
 * Capstone Smart Warehouse Dashboard
 * Interactive Chart.js visual analytics:
 * 1. Stock Distribution by Category (Bar Chart)
 * 2. Stock Health / Availability Status (Doughnut Chart)
 * 3. Material Pickup Activity Trend (Line Chart)
 * Automatically reacts to local inventory & transaction logs
 */

let chartDistribusiInstance = null;
let chartStatusInstance = null;
let chartTrenInstance = null;

window.renderVisualisasiCharts = function () {
  const dataset = (typeof window.getActiveDataset === 'function' ? window.getActiveDataset() : null) || window.warehouseData || [];
  const logs = window.transactionLogs || [];

  // 1. Calculate Stock Health Metrics
  let countAman = 0;   // SOH > 5
  let countMenipis = 0; // 1 <= SOH <= 5
  let countHabis = 0;  // SOH == 0
  let totalSoh = 0;

  // Bidang & Unit Aggregation (Null-Safe)
  const bidangMap = {};

  dataset.forEach(item => {
    if (!item) return;
    const soh = parseInt(item.soh !== undefined ? item.soh : (item['Stok SOH'] || 0), 10) || 0;
    totalSoh += soh;

    if (soh > 5) countAman++;
    else if (soh > 0) countMenipis++;
    else countHabis++;

    const b = String(item.bidang || item['Bidang'] || item.category || 'Umum - Unit 1 & 2').trim();
    bidangMap[b] = (bidangMap[b] || 0) + soh;
  });

  // Update Summary Indicators in DOM
  const elAman = document.getElementById('visCountAman');
  const elMenipis = document.getElementById('visCountMenipis');
  const elHabis = document.getElementById('visCountHabis');
  const elTotal = document.getElementById('visTotalSoh');

  if (elAman) elAman.textContent = `${countAman} SKU`;
  if (elMenipis) elMenipis.textContent = `${countMenipis} SKU`;
  if (elHabis) elHabis.textContent = `${countHabis} SKU`;
  if (elTotal) elTotal.textContent = `${totalSoh.toLocaleString('id-ID')} Barang`;

  // Detect Theme Colors
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#e2e8f0' : '#1e293b';
  const gridColor = isDark ? '#334155' : '#f1f5f9';
  const mutedColor = isDark ? '#94a3b8' : '#64748b';

  // -------------------------------------------------------------
  // CHART 1: DISTRIBUSI STOK PER BIDANG & UNIT (BAR CHART)
  // -------------------------------------------------------------
  const canvasDistribusi = document.getElementById('chartDistribusiKategori');
  if (canvasDistribusi && typeof Chart !== 'undefined') {
    // Sort bidang by total SOH descending for clean visual presentation
    const bidangList = Object.keys(bidangMap).sort((a, b) => bidangMap[b] - bidangMap[a]);
    const bidangQuantities = bidangList.map(c => bidangMap[c]);

    const modernPalette = [
      '#0284c7', '#0ea5e9', '#06b6d4', '#10b981', '#059669',
      '#f59e0b', '#d97706', '#8b5cf6', '#7c3aed', '#ec4899',
      '#f43f5e', '#64748b', '#475569', '#3b82f6', '#14b8a6'
    ];

    if (chartDistribusiInstance) {
      chartDistribusiInstance.destroy();
    }

    const ctx = canvasDistribusi.getContext('2d');
    chartDistribusiInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: bidangList,
        datasets: [{
          label: 'Total SOH (Kuantitas)',
          data: bidangQuantities,
          backgroundColor: bidangList.map((_, i) => modernPalette[i % modernPalette.length]),
          borderRadius: 6,
          borderSkipped: false
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: isDark ? '#0f172a' : '#1e293b',
            titleColor: '#ffffff',
            bodyColor: '#38bdf8',
            padding: 10,
            callbacks: {
              label: (context) => `Stok: ${context.parsed.y.toLocaleString('id-ID')} Barang`
            }
          }
        },
        scales: {
          x: {
            ticks: { 
              color: mutedColor, 
              font: { family: 'Inter', size: 10, weight: '600' },
              maxRotation: 45,
              minRotation: 20
            },
            grid: { display: false }
          },
          y: {
            ticks: { color: mutedColor, font: { family: 'Inter', size: 11 } },
            grid: { color: gridColor }
          }
        }
      }
    });
  }

  // -------------------------------------------------------------
  // CHART 2: STATUS KETERSEDIAAN STOK (DOUGHNUT CHART)
  // -------------------------------------------------------------
  const canvasStatus = document.getElementById('chartStatusStok');
  if (canvasStatus && typeof Chart !== 'undefined') {
    if (chartStatusInstance) {
      chartStatusInstance.destroy();
    }

    const ctx = canvasStatus.getContext('2d');
    chartStatusInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Stok Aman (> 5)', 'Stok Menipis (1-5)', 'Stok Habis (0)'],
        datasets: [{
          data: [countAman, countMenipis, countHabis],
          backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
          borderColor: isDark ? '#1e293b' : '#ffffff',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: textColor,
              padding: 14,
              font: { family: 'Inter', size: 12, weight: '600' }
            }
          },
          tooltip: {
            callbacks: {
              label: (context) => ` ${context.label}: ${context.parsed} SKU`
            }
          }
        },
        cutout: '65%'
      }
    });
  }

  // -------------------------------------------------------------
  // CHART 3: TREN PENGAMBILAN BARANG (LINE CHART)
  // -------------------------------------------------------------
  const canvasTren = document.getElementById('chartTrenPengambilan');
  if (canvasTren && typeof Chart !== 'undefined') {
    // Group logs by date
    const dateMap = {};
    logs.forEach(log => {
      const rawDate = (log.date || log.waktu || '').slice(0, 10);
      const dateKey = rawDate || 'Lainnya';
      dateMap[dateKey] = (dateMap[dateKey] || 0) + (parseInt(log.qty || 1, 10));
    });

    // Sort dates
    const sortedDates = Object.keys(dateMap).sort();
    const trendValues = sortedDates.map(d => dateMap[d]);

    if (chartTrenInstance) {
      chartTrenInstance.destroy();
    }

    const ctx = canvasTren.getContext('2d');
    chartTrenInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: sortedDates.length > 0 ? sortedDates : ['Belum Ada Transaksi'],
        datasets: [{
          label: 'Kuantitas Barang Diambil',
          data: trendValues.length > 0 ? trendValues : [0],
          borderColor: '#0284c7',
          backgroundColor: 'rgba(2, 132, 199, 0.1)',
          borderWidth: 2.5,
          tension: 0.3,
          fill: true,
          pointBackgroundColor: '#0284c7',
          pointRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: isDark ? '#0f172a' : '#1e293b',
            titleColor: '#ffffff',
            bodyColor: '#38bdf8',
            padding: 10
          }
        },
        scales: {
          x: {
            ticks: { color: mutedColor, font: { family: 'Inter', size: 11 } },
            grid: { display: false }
          },
          y: {
            ticks: { color: mutedColor, font: { family: 'Inter', size: 11 }, precision: 0 },
            grid: { color: gridColor },
            beginAtZero: true
          }
        }
      }
    });
  }
};

