<!-- TAB 3: PENGELUARAN TANPA IR (Kartu 3 'Bidang' + Live Filter TANPA 'Terapkan') -->
<section id="view-tanpa-ir" class="tab-content">
  <div class="sikat-page-header">
    <div>
      <h1 class="sikat-h1">Pengeluaran Tanpa IR</h1>
      <p class="sikat-subtitle">Pengeluaran yang belum memiliki IR. Batas penerbitan IR adalah 2 &times; 24 jam sejak pengambilan.</p>
    </div>
  </div>

  <!-- 3 Kartu Ringkasan (Rata Tengah Besar + Kartu Bidang Daftar Vertikal) -->
  <div class="wb-kpi-grid-3">
    <div class="wb-kpi-card wb-kpi-card--centered">
      <div class="wb-kpi-head-row">
        <div class="wb-kpi-icon wb-kpi-icon--red">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg>
        </div>
        <div class="wb-kpi-label">Belum memiliki IR</div>
      </div>
      <div class="wb-kpi-value" id="tanpa-ir-total">0</div>
    </div>

    <div class="wb-kpi-card wb-kpi-card--centered">
      <div class="wb-kpi-head-row">
        <div class="wb-kpi-icon wb-kpi-icon--amber">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3M3 12a9 9 0 1018 0 9 9 0 00-18 0"/></svg>
        </div>
        <div class="wb-kpi-label">Melewati 2 hari</div>
      </div>
      <div class="wb-kpi-value" id="tanpa-ir-overdue">0</div>
    </div>

    <!-- Kartu 3 Khusus: 'Bidang' menampilkan daftar poin vertikal rapi -->
    <div class="wb-kpi-card tanpa-ir-bidang-card">
      <div class="tanpa-ir-bidang-header">
        <div class="wb-kpi-icon wb-kpi-icon--pln">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 21h18M5 21V7l7-4 7 4v14"/></svg>
        </div>
        <div class="wb-kpi-label" style="font-size: 13.5px; font-weight: 700; color: var(--pln-900);">Bidang</div>
      </div>
      <ul id="tanpa-ir-bidang-list" class="tanpa-ir-bidang-ul">
        <li style="font-size: 13px; color: #94a3b8;">Belum ada transaksi</li>
      </ul>
    </div>
  </div>

  <!-- Filter & Pengurutan Otomatis Real-Time (TANPA tombol Terapkan, tetap ada Reset) -->
  <div class="wb-filter-bar">
    <div style="min-width: 195px;">
      <label for="tanpa-ir-search-sku" class="wb-label-xs">Stock Code</label>
      <input type="text" id="tanpa-ir-search-sku" class="wb-input" placeholder="Ketik stock code / deskripsi...">
    </div>
    <div style="min-width: 190px;">
      <label for="tanpa-ir-filter-bidang" class="wb-label-xs">Bidang</label>
      <select id="tanpa-ir-filter-bidang" class="wb-select">
        <option value="ALL">Semua bidang</option>
      </select>
    </div>
    <div style="min-width: 215px;">
      <label for="tanpa-ir-sort" class="wb-label-xs">Urutkan</label>
      <select id="tanpa-ir-sort" class="wb-select">
        <option value="age_desc">Umur (hari): Terbesar</option>
        <option value="age_asc">Umur (hari): Terkecil</option>
        <option value="date_desc">Tanggal: Terbaru</option>
        <option value="date_asc">Tanggal: Terlama</option>
      </select>
    </div>
    <label style="display: inline-flex; align-items: center; gap: 8px; font-size: 13.5px; color: #334155; padding-bottom: 8px; cursor: pointer; user-select: none;">
      <input type="checkbox" id="tanpa-ir-only-overdue" style="width: 16px; height: 16px; accent-color: var(--pln-700);">
      <span>Hanya yang melewati 2 hari</span>
    </label>
    <div style="margin-left: auto;">
      <button type="button" id="btn-reset-tanpa-ir" class="wb-btn-outline">Reset</button>
    </div>
  </div>

  <div class="wb-table-wrap">
    <table class="wb-table">
      <thead>
        <tr>
          <th id="th-tanpa-ir-date" class="wb-th-sortable" title="Klik untuk mengurutkan berdasarkan Tanggal" onclick="window.toggleTanpaIrHeaderSort('date')">
            Tanggal <span id="sort-ind-date" class="wb-sort-arrow">&#8645;</span>
          </th>
          <th>Bidang</th>
          <th>Stock Code</th>
          <th>Deskripsi</th>
          <th style="text-align: right;">Jumlah</th>
          <th id="th-tanpa-ir-age" class="wb-th-sortable wb-th-sortable--active" style="text-align: right;" title="Klik untuk mengurutkan berdasarkan Umur (hari)" onclick="window.toggleTanpaIrHeaderSort('age')">
            Umur (hari) <span id="sort-ind-age" class="wb-sort-arrow">&#9660;</span>
          </th>
          <th>Penanda</th>
        </tr>
      </thead>
      <tbody id="tbody-tanpa-ir"></tbody>
    </table>
  </div>
</section>

<!-- TAB BARU: ROP (RE ORDER POINT) — 3 KOTAK INTERAKTIF + KARTU GANTUNG -->
<section id="view-rop" class="tab-content">
  <div class="sikat-page-header">
    <div>
      <h1 class="sikat-h1">ROP (Re Order Point)</h1>
      <p class="sikat-subtitle">Pemantauan status stok aktual (SOH) terhadap batas pemesanan ulang (ROP). <span style="color:#64748b; font-style:italic;">Catatan: Nilai ROP per material menggunakan asumsi awal deterministik pada material stok aktif (SOH &gt; 0) untuk simulasi pemantauan.</span></p>
    </div>
  </div>

  <!-- 3 Kotak Klasifikasi Interaktif: Kiri (Aman), Tengah (Segera), Kanan (Darurat) -->
  <div class="rop-boxes-grid" role="tablist" aria-label="Klasifikasi ROP">
    <div id="rop-box-aman" class="rop-box rop-box--aman" role="tab" tabindex="0" onclick="window.toggleRopCategory('aman')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.toggleRopCategory('aman');}">
      <div class="rop-box-icon"><i class="fa-solid fa-circle-check"></i></div>
      <h2 class="rop-box-title">Aman</h2>
      <div class="rop-box-rule">SOH &gt; ROP</div>
      <div class="rop-box-count" id="rop-count-aman">0</div>
      <div class="rop-box-hint"><span>Klik untuk lihat kartu gantung</span> <i class="fa-solid fa-chevron-down"></i></div>
    </div>

    <div id="rop-box-segera" class="rop-box rop-box--segera" role="tab" tabindex="0" onclick="window.toggleRopCategory('segera')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.toggleRopCategory('segera');}">
      <div class="rop-box-icon"><i class="fa-solid fa-clock"></i></div>
      <h2 class="rop-box-title">Segera</h2>
      <div class="rop-box-rule">SOH = ROP</div>
      <div class="rop-box-count" id="rop-count-segera">0</div>
      <div class="rop-box-hint"><span>Klik untuk lihat kartu gantung</span> <i class="fa-solid fa-chevron-down"></i></div>
    </div>

    <div id="rop-box-darurat" class="rop-box rop-box--darurat" role="tab" tabindex="0" onclick="window.toggleRopCategory('darurat')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.toggleRopCategory('darurat');}">
      <div class="rop-box-icon"><i class="fa-solid fa-triangle-exclamation"></i></div>
      <h2 class="rop-box-title">Darurat</h2>
      <div class="rop-box-rule">SOH &lt; ROP</div>
      <div class="rop-box-count" id="rop-count-darurat">0</div>
      <div class="rop-box-hint"><span>Klik untuk lihat kartu gantung</span> <i class="fa-solid fa-chevron-down"></i></div>
    </div>
  </div>

  <!-- Panel Kartu Gantung yang Muncul Keluar dari Kotak Klasifikasi -->
  <div id="rop-cards-drawer" class="rop-drawer-shell" data-status="aman">
    <div id="rop-drawer-pointer" class="rop-drawer-pointer" aria-hidden="true"></div>
    <div class="rop-drawer-panel">
      <div class="rop-drawer-head">
        <div>
          <h2 id="rop-drawer-title" style="margin: 0; font-size: 17px; font-weight: 800; color: var(--pln-900);">Daftar Kartu Gantung</h2>
          <div id="rop-drawer-subtitle" style="font-size: 12.5px; color: #64748b; margin-top: 2px;">Menampilkan material sesuai klasifikasi ROP.</div>
        </div>
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <div style="position: relative; min-width: 240px;">
            <input type="text" id="rop-panel-search" class="wb-input" placeholder="Cari Stock Code, Nama, Bidang, Binloc..." oninput="window.onRopPanelSearch(this.value)" style="padding-left: 34px;">
            <i class="fa-solid fa-magnifying-glass" style="position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: #94a3b8; font-size: 13px;"></i>
          </div>
          <button type="button" class="wb-btn-outline" onclick="window.closeRopDrawer()">
            <i class="fa-solid fa-xmark"></i> Tutup
          </button>
        </div>
      </div>

      <div id="rop-cards-grid" class="catalog-grid"></div>

      <div id="rop-load-more-wrap" style="display: none; text-align: center; margin-top: 20px;">
        <button type="button" id="btn-rop-load-more" class="wb-btn-outline-pln" onclick="window.loadMoreRopCards()">
          <i class="fa-solid fa-angles-down"></i> Muat Lebih Banyak
        </button>
      </div>
    </div>
  </div>
</section>

<!-- TAB 4: ADMINISTRASI IR (TANPA Checkbox, Klik Baris Langsung, HANYA Nomor IR) -->
<section id="view-admin-ir" class="tab-content">
  <div class="sikat-page-header">
    <div>
      <h1 class="sikat-h1">Administrasi IR</h1>
      <p class="sikat-subtitle">Klik langsung baris material untuk memilih, lalu isi Nomor IR atau konfirmasi Issue selesai.</p>
    </div>
  </div>

  <div class="wb-pill-tabs" role="tablist">
    <button type="button" class="wb-pill-tab active" data-ir-tab="ir_belum" onclick="window.switchAdminIrTab('ir_belum')">
      IR belum terbit <span class="wb-pill-count" id="count-ir-belum">0</span>
    </button>
    <button type="button" class="wb-pill-tab" data-ir-tab="issue_belum" onclick="window.switchAdminIrTab('issue_belum')">
      IR terbit, Issue belum selesai <span class="wb-pill-count" id="count-issue-belum">0</span>
    </button>
    <button type="button" class="wb-pill-tab" data-ir-tab="closed" onclick="window.switchAdminIrTab('closed')">
      Closed <span class="wb-pill-count" id="count-closed">0</span>
    </button>
  </div>

  <div id="admin-ir-layout" class="wb-grid-3" style="margin-bottom: 0;">
    <!-- Tabel Kiri (TANPA kolom checkbox!) -->
    <div id="admin-ir-table-col" class="wb-col-span-2">
      <div class="wb-table-wrap">
        <table class="wb-table">
          <thead id="thead-admin-ir"></thead>
          <tbody id="tbody-admin-ir"></tbody>
        </table>
      </div>

      <!-- Tombol Konfirmasi Issue (Hanya tampil di tab 'issue_belum') -->
      <div id="admin-issue-actions" style="display: none; margin-top: 14px; justify-content: space-between; align-items: center; gap: 10px;">
        <span style="font-size: 13px; color: #475569;">Klik baris untuk memilih rincian yang telah selesai Issue. Terpilih: <strong id="issue-selected-count">0</strong></span>
        <button type="button" id="btn-update-status-issue" class="wb-btn-primary" disabled onclick="window.openConfirmIssueModal()">
          Update Status Issue
        </button>
      </div>
    </div>

    <!-- Panel Kanan: Input Data IR (HANYA tampil di tab 'ir_belum', HANYA input Nomor IR!) -->
    <div id="admin-ir-panel-col">
      <button type="button" id="btn-buka-panel-ir" class="wb-btn-primary" style="width: 100%; padding: 10px 16px;" disabled onclick="window.openInputIrPanel()">
        Input IR untuk rincian terpilih (<span id="btn-ir-count">0</span>)
      </button>

      <div id="panel-input-ir" class="wb-card wb-card-pad" style="display: none; position: sticky; top: 82px;">
        <h2 style="margin: 0 0 4px 0; font-size: 17px; font-weight: 700; color: var(--pln-900);">Input Data IR</h2>
        <p style="margin: 0 0 14px 0; font-size: 12px; color: #64748b;">Klik satu atau beberapa baris pada tabel, lalu masukkan Nomor IR. Tanggal IR dicatat otomatis oleh sistem.</p>

        <div style="margin-bottom: 14px;">
          <label for="input-ir-number" class="wb-label">Nomor IR</label>
          <input type="text" id="input-ir-number" class="wb-input" placeholder="Contoh: IR-2026-0451">
        </div>

        <div style="font-size: 13px; color: #475569; margin-bottom: 14px;">
          Rincian terpilih: <strong id="panel-ir-count">0</strong>
        </div>

        <button type="button" id="btn-simpan-ir" class="wb-btn-primary" style="width: 100%;" disabled onclick="window.submitBatchInputIR()">
          Simpan IR
        </button>
      </div>
    </div>
  </div>
</section>

<!-- TAB 5: RIWAYAT PENGELUARAN (Tombol 'Ekspor Excel' .xlsx Rapi) -->
<section id="view-history" class="tab-content">
  <div class="sikat-page-header">
    <div>
      <h1 class="sikat-h1" id="history-page-title">Riwayat Pengeluaran</h1>
      <p class="sikat-subtitle" id="history-scope-desc">Riwayat pengeluaran material emergency dari seluruh bidang.</p>
    </div>
    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
      <button type="button" id="btn-export-excel-history" class="wb-btn-outline-pln" onclick="window.exportHistoryExcel()">
        <i class="fa-solid fa-file-excel" style="color: #059669;"></i> Ekspor Excel
      </button>
    </div>
  </div>

  <div class="wb-filter-bar">
    <div style="min-width: 160px;">
      <label for="historySearchInput" class="wb-label-xs">Stock Code</label>
      <input type="text" id="historySearchInput" class="wb-input" placeholder="Stock code / material">
    </div>
    <div style="min-width: 165px;">
      <label for="history-filter-user" class="wb-label-xs">Nama Pengambil</label>
      <input type="text" id="history-filter-user" class="wb-input" placeholder="Nama pengambil">
    </div>
    <div>
      <label for="history-filter-date-from" class="wb-label-xs">Dari Tanggal</label>
      <input type="date" id="history-filter-date-from" class="wb-input">
    </div>
    <div>
      <label for="history-filter-date-to" class="wb-label-xs">Sampai Tanggal</label>
      <input type="date" id="history-filter-date-to" class="wb-input">
    </div>
    <div id="history-bidang-filter-wrap" style="min-width: 165px;">
      <label for="history-filter-bidang" class="wb-label-xs">Bidang</label>
      <select id="history-filter-bidang" class="wb-select">
        <option value="ALL">Semua bidang</option>
      </select>
    </div>
    <div style="min-width: 195px;">
      <label for="history-filter-status" class="wb-label-xs">Status</label>
      <select id="history-filter-status" class="wb-select">
        <option value="ALL">Semua status</option>
        <option value="IR belum terbit">IR belum terbit</option>
        <option value="IR terbit, Issue belum selesai">IR terbit, Issue belum selesai</option>
        <option value="Closed">Closed</option>
      </select>
    </div>
    <div style="margin-left: auto;">
      <button type="button" id="btn-reset-history" class="wb-btn-outline">Reset</button>
    </div>
  </div>

  <div class="wb-table-wrap">
    <table class="wb-table" id="tabel-utama-ir">
      <thead id="thead-history"></thead>
      <tbody id="tbody-belum-terbit"></tbody>
    </table>
  </div>
  <table style="display:none;"><tbody id="historyTableBody"></tbody></table>
</section>
