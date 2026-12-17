<!-- TAB 2: DASHBOARD (Selaras Website B) -->
<section id="view-dashboard" class="tab-content">
  <div class="sikat-page-header">
    <div>
      <h1 class="sikat-h1">Dashboard</h1>
      <p class="sikat-subtitle">Ringkasan status administrasi pengeluaran material emergency. <span id="dash-master-summary" style="color: var(--pln-700); font-weight: 600;"></span></p>
    </div>
    <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
      <select id="dash-bidang-filter" class="wb-select" style="width: auto; min-width: 170px;" onchange="window.renderDashboardPage()">
        <option value="ALL">Semua bidang</option>
      </select>
      <button type="button" class="wb-btn-outline-pln" onclick="window.exportDashboardExcel()">
        Ekspor
      </button>
    </div>
  </div>

  <!-- 4 Kartu Ringkasan (Rata Tengah Proporsional + Angka Besar) -->
  <div class="wb-kpi-grid-4">
    <div class="wb-kpi-card wb-kpi-card--centered">
      <div class="wb-kpi-head-row">
        <div class="wb-kpi-icon wb-kpi-icon--pln">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg>
        </div>
        <div class="wb-kpi-label">Total rincian pengeluaran</div>
      </div>
      <div class="wb-kpi-value" id="dash-kpi-total">0</div>
    </div>

    <div class="wb-kpi-card wb-kpi-card--centered">
      <div class="wb-kpi-head-row">
        <div class="wb-kpi-icon wb-kpi-icon--amber">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3M3 12a9 9 0 1018 0 9 9 0 00-18 0"/></svg>
        </div>
        <div class="wb-kpi-label">Outstanding</div>
      </div>
      <div class="wb-kpi-value" id="dash-kpi-outstanding">0</div>
      <div class="wb-kpi-ket">Issue belum selesai</div>
    </div>

    <div class="wb-kpi-card wb-kpi-card--centered">
      <div class="wb-kpi-head-row">
        <div class="wb-kpi-icon wb-kpi-icon--red">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v4m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/></svg>
        </div>
        <div class="wb-kpi-label">IR belum terbit</div>
      </div>
      <div class="wb-kpi-value" id="dash-kpi-ir-belum">0</div>
      <div class="wb-kpi-ket" id="dash-kpi-overdue-ket">0 melewati 2 hari</div>
    </div>

    <div class="wb-kpi-card wb-kpi-card--centered">
      <div class="wb-kpi-head-row">
        <div class="wb-kpi-icon wb-kpi-icon--emerald">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
        </div>
        <div class="wb-kpi-label">Closed</div>
      </div>
      <div class="wb-kpi-value" id="dash-kpi-closed">0</div>
    </div>
  </div>

  <!-- 2 Grafik Utama -->
  <div class="wb-grid-3">
    <div class="wb-card wb-card-pad wb-col-span-2">
      <h2 style="margin: 0 0 14px 0; font-size: 16px; font-weight: 700; color: var(--pln-900);">Status per Bulan Pengambilan</h2>
      <div style="position: relative; height: 295px;">
        <canvas id="cBulan"></canvas>
      </div>
    </div>
    <div class="wb-card wb-card-pad">
      <h2 style="margin: 0 0 12px 0; font-size: 16px; font-weight: 700; color: var(--pln-900);">Komposisi Status Administrasi</h2>
      <div class="wb-doughnut-wrap">
        <div class="wb-doughnut-canvas-box">
          <canvas id="cStatus"></canvas>
        </div>
        <div id="cStatus-legend" class="wb-doughnut-legend"></div>
      </div>
    </div>
  </div>

  <!-- Bawah: Outstanding per Bidang & Outstanding Terlama -->
  <div class="wb-grid-3" style="margin-bottom: 0;">
    <div class="wb-card wb-card-pad">
      <h2 style="margin: 0 0 14px 0; font-size: 16px; font-weight: 700; color: var(--pln-900);">Outstanding per Bidang</h2>
      <div id="dash-outstanding-bidang"></div>
    </div>

    <div class="wb-card wb-col-span-2" style="overflow: hidden;">
      <div style="padding: 18px 20px 12px 20px; display: flex; justify-content: space-between; align-items: center;">
        <h2 style="margin: 0; font-size: 16px; font-weight: 700; color: var(--pln-900);">Outstanding Terlama</h2>
        <button type="button" onclick="window.navigateToView('view-history')" style="background: none; border: none; color: var(--pln-700); font-size: 13px; font-weight: 600; cursor: pointer;">Lihat semua</button>
      </div>
      <div style="overflow-x: auto;">
        <table class="wb-table">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Bidang</th>
              <th>Stock Code</th>
              <th style="text-align: right;">Jumlah</th>
              <th>Status</th>
              <th style="text-align: right;">Umur</th>
            </tr>
          </thead>
          <tbody id="dash-oldest-tbody"></tbody>
        </table>
      </div>
    </div>
  </div>
</section>
