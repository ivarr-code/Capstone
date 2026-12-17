<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate">
  <meta http-equiv="Pragma" content="no-cache">
  <meta http-equiv="Expires" content="0">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="csrf-token" content="{{ csrf_token() }}">
  <title>@yield('title', 'Sistem Monitoring Pengeluaran Material Emergency · UP Paiton')</title>

  <!-- EARLY THEME & AUTH ANTI-FLICKER INITIALIZATION SCRIPT -->
  <script>
    (function() {
      try {
        document.documentElement.setAttribute('data-theme', 'light');
      } catch (e) {}
      try {
        if (sessionStorage.getItem('capstone_auth_session')) {
          document.documentElement.classList.add('auth-authenticated');
        } else {
          document.documentElement.classList.add('auth-locked');
        }
      } catch (e) {
        document.documentElement.classList.add('auth-locked');
      }
    })();
  </script>

  <!-- Google Fonts & FontAwesome 6 -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Montserrat:wght@600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">

  <!-- Stylesheet -->
  <link rel="stylesheet" href="{{ asset('assets/css/style.css?v=wb15') }}">

  <!-- Third-Party Libraries (Chart.js + SheetJS with Cell Styling) -->
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js"></script>
</head>
<body class="sikat-body">

  <!-- Full-Screen Login Hak Akses Overlay (PLN Nusantara Power UP Paiton) -->
  <div id="auth-login-overlay" class="auth-login-overlay" role="dialog" aria-modal="true" aria-labelledby="auth-login-title">
    <div class="auth-login-card">
      <div class="auth-brand-icon" aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z" fill="#facc15" stroke="#facc15" stroke-width="1.2" stroke-linejoin="round"/>
        </svg>
      </div>
      <div class="auth-instansi">PLN NUSANTARA POWER &middot; UP PAITON</div>
      <h2 id="auth-login-title" class="auth-title">Sistem Monitoring Pengeluaran<br>Material Emergency</h2>
      <div class="auth-accent-bar" aria-hidden="true"></div>

      <form id="auth-login-form" class="auth-form" novalidate>
        <div class="auth-field">
          <label for="auth-username" class="auth-label">Username</label>
          <input type="text" id="auth-username" name="username" class="auth-input" autocomplete="username" autofocus required>
        </div>
        <div class="auth-field">
          <label for="auth-password" class="auth-label">Kata Sandi</label>
          <input type="password" id="auth-password" name="password" class="auth-input" autocomplete="current-password" required>
        </div>
        <div id="auth-login-error" class="auth-error-alert" role="alert" style="display: none;">
          Username atau kata sandi salah.
        </div>
        <button type="submit" id="auth-login-submit" class="auth-submit-btn">Masuk</button>
      </form>

      <div class="auth-footer">PLN Nusantara Power UP Paiton &middot; Tim SIKAT</div>
      <details class="auth-demo-toggle">
        <summary><i class="fa-solid fa-circle-info"></i> Info Akun Uji Coba</summary>
        <div class="auth-demo-box">
          <strong>Inventori Kontrol &amp; Gudang:</strong> <code>ikg</code> / <code>admin</code><br>
          <strong>Rendal:</strong> <code>rendal</code><br>
          <strong>User Bidang:</strong> <code>mesin1</code>, <code>mesin2</code>, <code>kontrol</code>, <code>listrik</code><br>
          <em>Kata sandi default seluruh akun: <code>admin123</code></em>
        </div>
      </details>
    </div>
  </div>

  <!-- Mobile Sidebar Backdrop -->
  <div id="sikat-backdrop" class="sikat-backdrop" onclick="window.toggleMobileSidebar(false)"></div>

  <!-- APP SHELL: SIDEBAR KIRI 7 MENU + TOPBAR BERSIH + 7 HALAMAN -->
  <div class="sikat-shell">

    <!-- Fixed Left Sidebar Partial -->
    @include('partials.header')

    <!-- Right Main Column -->
    <div class="sikat-main-col">

      <!-- Clean Topbar (TANPA kolom input 'Cari stock code...') -->
      <header class="sikat-topbar">
        <div class="sikat-topbar-left">
          <button type="button" class="sikat-mobile-toggle" onclick="window.toggleMobileSidebar()" aria-label="Menu">
            <i class="fa-solid fa-bars"></i>
          </button>
          <div class="sikat-breadcrumb">
            Sistem Monitoring Pengeluaran Material Emergency <span style="margin: 0 5px; color: #cbd5e1;">/</span>
            <span id="topbar-page-title" class="sikat-breadcrumb-active">Formulir Pengambilan</span>
          </div>
        </div>

        <div class="sikat-topbar-right">
          <div class="sikat-last-update" title="Status Pembaruan Database Lokal">
            <span style="width: 7px; height: 7px; border-radius: 50%; background: #10b981; display: inline-block;"></span>
            <span>Terakhir Update: <span id="timeLastUpdate">Memuat...</span></span>
          </div>

          <button id="btn-buka-modal-upload" type="button" class="sikat-upload-btn" data-roles="ikg" title="Unggah Database Master Baru (.xlsx)">
            <i class="fa-solid fa-file-excel" style="color: #059669;"></i>
            <span>Upload Database Baru</span>
          </button>

          <!-- Lonceng Notifikasi Global -->
          <div id="notif-wrapper" style="position: relative; cursor: pointer; display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 999px; background: #ffffff; border: 1px solid #cbd5e1;" title="Notifikasi Aktivitas">
            <i class="fa-solid fa-bell" style="font-size: 15px; color: #334155;"></i>
            <span id="notif-badge" class="tab-badge badge-red" style="display: none; top: -5px; right: -5px;">0</span>
            <div id="notif-dropdown" style="display: none; position: absolute; right: 0; top: 42px; width: 320px; background: white; border-radius: 10px; box-shadow: 0 10px 25px rgba(0,0,0,0.14); border: 1px solid #e2e8f0; z-index: 1000; overflow: hidden; text-align: left;">
              <div style="padding: 11px 14px; font-weight: 700; border-bottom: 1px solid #e2e8f0; background: #f8fafc; display: flex; justify-content: space-between; align-items: center; color: #1e293b; font-size: 13px;">
                <span>Riwayat Aktivitas</span>
                <span style="font-size: 11px; color: #64748b; font-weight: 500;">Terbaru</span>
              </div>
              <div id="notif-list" style="max-height: 320px; overflow-y: auto; padding: 0;"></div>
            </div>
          </div>
        </div>
      </header>

      <!-- Signature 4px PLN Gradient Accent Bar -->
      <div class="sikat-topbar-gradient"></div>

      <!-- Main Dynamic Content -->
      <main class="sikat-main-content">
        @yield('content')
      </main>
    </div>
  </div>

  <!-- Modals & Overlay Partials -->
  @include('partials.modals')

  <style>
    @keyframes ptl-pulse-glow {
      0% { transform: scale(0.98); box-shadow: 0 0 8px rgba(0, 107, 133, 0.25); }
      50% { transform: scale(1.02); box-shadow: 0 0 18px rgba(5, 150, 105, 0.45); }
      100% { transform: scale(0.98); box-shadow: 0 0 8px rgba(0, 107, 133, 0.25); }
    }
    @keyframes ptl-dot-blink {
      0%, 100% { opacity: 1; filter: drop-shadow(0 0 4px rgba(5, 150, 105, 0.55)); }
      50% { opacity: 0.45; filter: none; }
    }
    @keyframes ptl-flow-dash {
      from { stroke-dashoffset: 30; }
      to { stroke-dashoffset: 0; }
    }
    .ptl-flowing-beam { animation: ptl-flow-dash 0.75s linear infinite; }
    @keyframes ptl-sync-rhythm {
      0%, 12.17% { opacity: 1; filter: drop-shadow(0 0 7px rgba(5, 150, 105, 0.55)); }
      12.18%, 22.60% { opacity: 0.58; filter: none; }
      22.61%, 34.78% { opacity: 1; filter: drop-shadow(0 0 7px rgba(5, 150, 105, 0.55)); }
      34.79%, 45.21% { opacity: 0.58; filter: none; }
      45.22%, 57.39% { opacity: 1; filter: drop-shadow(0 0 7px rgba(5, 150, 105, 0.55)); }
      57.40%, 100% { opacity: 0.58; filter: none; }
    }
    .ptl-svg-rack-active { animation: ptl-sync-rhythm 1.15s infinite; }
  </style>

  <!-- Toast Pop-up Container -->
  <div id="toast-container" style="position: fixed; bottom: 24px; right: 24px; z-index: 99999; display: flex; flex-direction: column; gap: 10px; pointer-events: none;"></div>

  <!-- JavaScript Modules in Order (Cache Busting ?v=wb15) -->
  <script src="{{ asset('core/api.js?v=wb15') }}"></script>
  <script src="{{ asset('core/main.js?v=wb15') }}"></script>
  <script src="{{ asset('features/notif.js?v=wb15') }}"></script>
  <script src="{{ asset('features/catalog.js?v=wb15') }}"></script>
  <script src="{{ asset('features/urgent_flow.js?v=wb15') }}"></script>
  <script src="{{ asset('features/dynamic_excel.js?v=wb15') }}"></script>
  <script src="{{ asset('features/sikat_app.js?v=wb15') }}"></script>
</body>
</html>
