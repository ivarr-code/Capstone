<!-- TAB 6: RAK MAKET (Rak A/B/C × Tingkat 1/2, Rentang Stock Code, 1 Tombol Simpan Global, TANPA Log Perintah Terakhir) -->
<section id="view-rak-maket" class="tab-content">
  <div class="sikat-page-header">
    <div>
      <h1 class="sikat-h1">Rak Maket</h1>
      <p class="sikat-subtitle">Pemetaan 6 slot rak maket Pick-to-Light (Rak A, B, C &times; Tingkat 1 &amp; 2) berdasarkan rentang Stock Code.</p>
    </div>
    <div style="display: flex; gap: 8px; align-items: center;">
      <button type="button" id="btn-save-rak-maket" class="wb-btn-primary" onclick="window.saveRakMaketConfig()">
        <i class="fa-solid fa-floppy-disk"></i> Simpan
      </button>
    </div>
  </div>

  <div class="wb-table-wrap">
    <table class="wb-table">
      <thead>
        <tr>
          <th>Rak Maket</th>
          <th>Tingkat</th>
          <th>Rentang Stock Code</th>
          <th style="text-align: center;">Aktif</th>
          <th style="text-align: right;">Material Terpetakan</th>
          <th style="text-align: right;">Aksi</th>
        </tr>
      </thead>
      <tbody id="tbody-rak-maket"></tbody>
    </table>
  </div>
</section>

<!-- TAB 7: MANAJEMEN AKUN (Selaras Website B + Pengaturan Password) -->
<section id="view-akun" class="tab-content">
  <div class="sikat-page-header">
    <div>
      <h1 class="sikat-h1">Manajemen Akun</h1>
      <p class="sikat-subtitle">Kelola akun, kata sandi, dan hak akses peran pengguna aplikasi.</p>
    </div>
    <div>
      <button type="button" id="btn-add-rbac-account" class="wb-btn-primary" onclick="window.openAccountFormModal()">
        + Tambah Akun
      </button>
    </div>
  </div>

  <!-- 4 Kartu Ringkasan Jumlah Akun per Peran -->
  <div class="wb-kpi-grid-4">
    <div class="wb-kpi-card">
      <div class="wb-kpi-icon wb-kpi-icon--pln"><i class="fa-solid fa-user-gear"></i></div>
      <div>
        <div class="wb-kpi-label">Inventori Kontrol &amp; Gudang</div>
        <div class="wb-kpi-value" id="akun-count-ikg">0</div>
        <div class="wb-kpi-ket">akun aktif</div>
      </div>
    </div>
    <div class="wb-kpi-card">
      <div class="wb-kpi-icon wb-kpi-icon--amber"><i class="fa-solid fa-clipboard-check"></i></div>
      <div>
        <div class="wb-kpi-label">Rendal</div>
        <div class="wb-kpi-value" id="akun-count-rendal">0</div>
        <div class="wb-kpi-ket">akun aktif</div>
      </div>
    </div>
    <div class="wb-kpi-card">
      <div class="wb-kpi-icon wb-kpi-icon--emerald"><i class="fa-solid fa-users"></i></div>
      <div>
        <div class="wb-kpi-label">User (Operator Bidang)</div>
        <div class="wb-kpi-value" id="akun-count-user">0</div>
        <div class="wb-kpi-ket">akun aktif</div>
      </div>
    </div>
    <div class="wb-kpi-card">
      <div class="wb-kpi-icon wb-kpi-icon--slate"><i class="fa-solid fa-user-slash"></i></div>
      <div>
        <div class="wb-kpi-label">Nonaktif</div>
        <div class="wb-kpi-value" id="akun-count-off">0</div>
      </div>
    </div>
  </div>

  <div class="wb-filter-bar">
    <div style="min-width: 220px;">
      <label for="akun-filter-q" class="wb-label-xs">Nama / username</label>
      <input type="text" id="akun-filter-q" class="wb-input" placeholder="Cari nama atau username...">
    </div>
    <div style="min-width: 220px;">
      <label for="akun-filter-role" class="wb-label-xs">Peran</label>
      <select id="akun-filter-role" class="wb-select">
        <option value="ALL">Semua peran</option>
        <option value="ikg">Inventori Kontrol &amp; Gudang</option>
        <option value="rendal">Rendal</option>
        <option value="user">User</option>
      </select>
    </div>
    <div style="margin-left: auto;">
      <button type="button" id="btn-reset-akun" class="wb-btn-outline">Reset</button>
    </div>
  </div>

  <div class="wb-table-wrap">
    <table class="wb-table">
      <thead>
        <tr>
          <th>Nama</th>
          <th>Username</th>
          <th>Password</th>
          <th>Peran</th>
          <th>Bidang</th>
          <th>Status</th>
          <th style="text-align: right;">Aksi</th>
        </tr>
      </thead>
      <tbody id="tbody-rbac-accounts"></tbody>
    </table>
  </div>
</section>
