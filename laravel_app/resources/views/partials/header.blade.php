<!-- Fixed Left Sidebar (7 Menus — Selaras Website B) -->
<aside id="sikat-sidebar" class="sikat-sidebar" aria-label="Navigasi Utama">
  <div class="sikat-sidebar-brand" onclick="window.navigateToDefaultView()" title="Beranda">
    <div class="sikat-brand-bolt" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z" fill="#ffd23f" stroke="#ffd23f" stroke-width="1.2" stroke-linejoin="round"/>
      </svg>
    </div>
    <div>
      <div class="sikat-brand-name">PLN Nusantara Power</div>
      <div class="sikat-brand-unit">UP Paiton</div>
    </div>
  </div>

  <nav class="sikat-nav-scroll">
    <!-- MENU UTAMA -->
    <div class="sikat-nav-group" data-group="utama">
      <div class="sikat-nav-group-label">MENU UTAMA</div>

      <button type="button" class="sikat-nav-item" id="nav-formulir" data-view="view-formulir" data-title="Formulir Pengambilan" data-roles="ikg,user">
        <span class="sikat-nav-left">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/></svg>
          <span>Formulir Pengambilan</span>
        </span>
      </button>

      <button type="button" class="sikat-nav-item" id="nav-dashboard" data-view="view-dashboard" data-title="Dashboard" data-roles="ikg">
        <span class="sikat-nav-left">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zm10-18v6h8V3h-8z"/></svg>
          <span>Dashboard</span>
        </span>
      </button>

      <button type="button" class="sikat-nav-item" id="nav-tanpa-ir" data-view="view-tanpa-ir" data-title="Pengeluaran Tanpa IR" data-roles="ikg,rendal">
        <span class="sikat-nav-left">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v4m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/></svg>
          <span>Pengeluaran Tanpa IR</span>
        </span>
        <span id="badge-tanpa-ir" class="sikat-nav-badge sikat-nav-badge--red" style="display: none;">0</span>
      </button>

      <button type="button" class="sikat-nav-item" id="nav-rop" data-view="view-rop" data-title="ROP (Re Order Point)" data-roles="ikg,rendal">
        <span class="sikat-nav-left">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
          <span>ROP (Re Order Point)</span>
        </span>
      </button>
    </div>

    <!-- ADMINISTRASI -->
    <div class="sikat-nav-group" data-group="administrasi">
      <div class="sikat-nav-group-label">ADMINISTRASI</div>

      <button type="button" class="sikat-nav-item" id="nav-admin-ir" data-view="view-admin-ir" data-title="Administrasi IR" data-roles="ikg">
        <span class="sikat-nav-left">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6M7 4h10a2 2 0 012 2v14l-3-2-2 2-2-2-2 2-2-2-3 2V6a2 2 0 012-2z"/></svg>
          <span>Administrasi IR</span>
        </span>
        <span id="badge-admin-ir" class="sikat-nav-badge sikat-nav-badge--amber" style="display: none;">0</span>
      </button>

      <button type="button" class="sikat-nav-item" id="nav-history" data-view="view-history" data-title="Riwayat Pengeluaran" data-roles="ikg,rendal,user">
        <span class="sikat-nav-left">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3M3 12a9 9 0 1018 0 9 9 0 00-18 0"/></svg>
          <span id="nav-history-label">Riwayat Pengeluaran</span>
        </span>
      </button>
    </div>

    <!-- PENGATURAN -->
    <div class="sikat-nav-group" data-group="pengaturan">
      <div class="sikat-nav-group-label">PENGATURAN</div>

      <button type="button" class="sikat-nav-item" id="nav-rak-maket" data-view="view-rak-maket" data-title="Rak Maket" data-roles="ikg">
        <span class="sikat-nav-left">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16M6 4v16M18 4v16"/></svg>
          <span>Rak Maket</span>
        </span>
      </button>

      <button type="button" class="sikat-nav-item" id="nav-akun" data-view="view-akun" data-title="Manajemen Akun" data-roles="ikg">
        <span class="sikat-nav-left">
          <svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a4 4 0 00-5-4M9 20H2v-2a4 4 0 015-4m6-4a4 4 0 11-8 0 4 4 0 018 0zm6 2a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
          <span>Manajemen Akun</span>
        </span>
      </button>
    </div>
  </nav>

  <!-- Footer Sidebar Bawah: Profil Akun Login + Logout -->
  <div class="sikat-profile-footer">
    <div class="sikat-avatar" id="sidebar-avatar">A</div>
    <div class="sikat-profile-meta">
      <div class="sikat-profile-name" id="sidebar-user-name">Admin Inventori</div>
      <div class="sikat-profile-role" id="sidebar-user-role">Inventori Kontrol &amp; Gudang</div>
    </div>
    <button id="btn-logout-auth" type="button" class="sikat-logout-btn" onclick="window.handleAppLogout()" title="Keluar" aria-label="Keluar">
      <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
    </button>
  </div>
</aside>
