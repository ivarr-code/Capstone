/**
 * Main Application Core, IndexedDB Storage, 7-Menu Sidebar Navigation & 3-Role RBAC Gate
 * Sistem Monitoring Pengeluaran Material Emergency · PLN Nusantara Power UP Paiton
 */

window.warehouseData = [];
window.itemsData = [];
window.transactionLogs = [];
window.dataUserList = [];
window.currentActiveItem = null;
window.currentTxDraft = {};
window.currentActiveView = 'view-formulir';

// ==============================================================
// 1. INDEXEDDB ASYNC STORAGE HELPER (CapstoneWarehouseDB — 25,820 SKU)
// ==============================================================
const dbName = "CapstoneWarehouseDB";
const storeName = "masterDataStore";

function initDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      resolve(null);
      return;
    }
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(storeName)) {
        db.createObjectStore(storeName);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

window.saveMasterDataToDB = async function (data) {
  try {
    const db = await initDB();
    if (!db) return;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(data, "excelData");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn("IndexedDB save error:", err);
  }
};

window.getMasterDataFromDB = async function () {
  try {
    const db = await initDB();
    if (!db) return [];
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const request = tx.objectStore(storeName).get("excelData");
      request.onsuccess = () => {
        const result = request.result || [];
        resolve(Array.isArray(result) ? result : []);
      };
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn("IndexedDB get error:", err);
    return [];
  }
};

window.loadMasterDataFromDB = window.getMasterDataFromDB;

// ==============================================================
// 2. HELPER METADATA & DESKRIPSI SANITIZER
// ==============================================================
window.isDimensionString = function (str) {
  if (!str) return false;
  const s = String(str).trim().toUpperCase();
  if (/^\d+([,\.]\d+)?\s*[Xx*]\s*\d+/.test(s)) return true;
  if (/^(\d+([,\.]\d+)?|\d+\/\d+)\s*(MM|CM|M|MTR|INCH|IN|\"|')(\s*DIA)?$/i.test(s)) return true;
  if (/^(DIA|DN|OD|ID|SIZE)[\.\s]*\d+/i.test(s)) return true;
  return false;
};

window.sanitizeSpecLeaking = function (str) {
  if (!str) return str;
  let s = String(str).trim();
  s = s.replace(/\s*\(\d+([,\.]\d+)?\s*(LITER|L|KG|GR|ML|BOT|BTL|CAN|DRUM|BAG|SAK|PCS|EA|SET)[^)]*$/i, '');
  s = s.replace(/\s+\d+([,\.]\d+)?\s*(PPB|PPM|PERCENT|%)([\s\/].*)?$/i, '');
  return s.trim();
};

window.resolveCardItemName = function (item) {
  if (!item) return 'Material Tanpa Nama';
  if (typeof item === 'string') {
    return window.isDimensionString(item) ? 'Material Tanpa Nama' : window.sanitizeSpecLeaking(item);
  }
  const primaryName = String(item['Nama Material'] || item.nama_material || item.name || item.itemName || '').trim();
  if (primaryName && primaryName !== '-' && !window.isDimensionString(primaryName)) {
    return window.sanitizeSpecLeaking(primaryName);
  }
  return item.stock_code ? `Material ${item.stock_code}` : 'Material Tanpa Nama';
};

window.buildCompositeDescription = function (item) {
  if (!item) return '-';
  const desc = item['Deskripsi Tambahan'] || item.description || item['Deskripsi'] || item.deskripsi || item.desc || '-';
  return String(desc).trim() || '-';
};

window.getActiveDataset = function () {
  return window.warehouseData || [];
};

// ==============================================================
// 3. 3-ROLE RBAC ACCOUNT STORE & SESSION MANAGEMENT
// ==============================================================
const AUTH_SESSION_KEY = 'capstone_auth_session';
const AUTH_ACCOUNTS_KEY = 'capstone_auth_accounts';

const DEFAULT_RBAC_ACCOUNTS = [
  { username: 'ikg', password: 'admin123', nama: 'Admin Inventori & Gudang', role: 'ikg', bidang: 'Inventori Kontrol & Gudang', active: true },
  { username: 'admin', password: 'admin123', nama: 'Administrator Gudang', role: 'ikg', bidang: 'Inventori Kontrol & Gudang', active: true },
  { username: 'rendal', password: 'admin123', nama: 'Asisten Manager Rendal', role: 'rendal', bidang: 'Rendal', active: true },
  { username: 'mesin1', password: 'admin123', nama: 'Operator Mesin 1', role: 'user', bidang: 'Mesin 1', active: true },
  { username: 'mesin2', password: 'admin123', nama: 'Operator Mesin 2', role: 'user', bidang: 'Mesin 2', active: true },
  { username: 'kontrol', password: 'admin123', nama: 'Operator Kontrol & Instrumen', role: 'user', bidang: 'Kontrol & Instrumen', active: true },
  { username: 'listrik', password: 'admin123', nama: 'Operator Listrik', role: 'user', bidang: 'Listrik', active: true }
];

window.ROLE_LABELS = {
  ikg: 'Inventori Kontrol & Gudang',
  rendal: 'Rendal',
  user: 'User'
};

window.ROLE_LANDING_VIEW = {
  ikg: 'view-dashboard',
  rendal: 'view-tanpa-ir',
  user: 'view-formulir'
};

window.VIEW_ALLOWED_ROLES = {
  'view-formulir': ['ikg', 'user'],
  'view-dashboard': ['ikg'],
  'view-tanpa-ir': ['ikg', 'rendal'],
  'view-rop': ['ikg', 'rendal'],
  'view-admin-ir': ['ikg'],
  'view-history': ['ikg', 'rendal', 'user'],
  'view-rak-maket': ['ikg'],
  'view-akun': ['ikg']
};

window.VIEW_TITLES = {
  'view-formulir': 'Formulir Pengambilan',
  'view-dashboard': 'Dashboard',
  'view-tanpa-ir': 'Pengeluaran Tanpa IR',
  'view-rop': 'ROP (Re Order Point)',
  'view-admin-ir': 'Administrasi IR',
  'view-history': 'Riwayat Pengeluaran',
  'view-rak-maket': 'Rak Maket',
  'view-akun': 'Manajemen Akun'
};

window.getAuthAccounts = function () {
  try {
    const raw = localStorage.getItem(AUTH_ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  const seeded = DEFAULT_RBAC_ACCOUNTS.map(a => Object.assign({}, a));
  try {
    localStorage.setItem(AUTH_ACCOUNTS_KEY, JSON.stringify(seeded));
  } catch (e) {}
  return seeded;
};

window.saveAuthAccounts = function (accounts) {
  try {
    localStorage.setItem(AUTH_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch (e) {}
  if (window.API && typeof window.API.saveAccounts === 'function') {
    return window.API.saveAccounts(accounts).catch(() => ({ success: false }));
  }
  return Promise.resolve({ success: true });
};

window.syncAccountsFromServer = async function () {
  if (!window.hasRole || !window.hasRole('ikg')) return;
  if (!window.API || typeof window.API.fetchAccounts !== 'function') return;
  try {
    const resp = await window.API.fetchAccounts();
    if (resp && resp.success && Array.isArray(resp.accounts) && resp.accounts.length > 0) {
      localStorage.setItem(AUTH_ACCOUNTS_KEY, JSON.stringify(resp.accounts));
      if (typeof window.renderAkunPage === 'function') window.renderAkunPage();
    }
  } catch (e) {}
};

window.getCurrentAuthSession = function () {
  try {
    const raw = sessionStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const sess = JSON.parse(raw);
    if (!sess) return null;
    if (!sess.role || sess.role === 'Administrator') {
      sess.role = 'ikg';
      sess.nama = sess.nama || 'Administrator Gudang';
      sess.bidang = sess.bidang || 'Inventori Kontrol & Gudang';
      sess.username = sess.username || sess.user || 'admin';
    }
    return sess;
  } catch (e) {
    return null;
  }
};

window.hasRole = function (allowedRoles) {
  const sess = window.getCurrentAuthSession();
  if (!sess) return false;
  if (Array.isArray(allowedRoles)) return allowedRoles.includes(sess.role);
  return sess.role === allowedRoles;
};

window.applyRbacVisibility = function () {
  const sess = window.getCurrentAuthSession();
  const role = sess ? sess.role : 'ikg';

  document.querySelectorAll('[data-roles]').forEach(el => {
    const allowed = String(el.getAttribute('data-roles') || '').split(',').map(s => s.trim()).filter(Boolean);
    el.classList.toggle('rbac-hidden', !allowed.includes(role));
  });

  document.querySelectorAll('.sikat-nav-group').forEach(group => {
    const visibleItems = group.querySelectorAll('.sikat-nav-item:not(.rbac-hidden)');
    group.classList.toggle('rbac-hidden', visibleItems.length === 0);
  });

  // Profile card in sidebar footer
  const avatarEl = document.getElementById('sidebar-avatar');
  const nameEl = document.getElementById('sidebar-user-name');
  const roleEl = document.getElementById('sidebar-user-role');
  if (sess) {
    if (avatarEl) avatarEl.textContent = String(sess.nama || sess.username || 'U').trim().charAt(0).toUpperCase();
    if (nameEl) nameEl.textContent = sess.nama || sess.username;
    if (roleEl) {
      const label = window.ROLE_LABELS[sess.role] || sess.role;
      roleEl.textContent = sess.role === 'user' && sess.bidang ? `User · ${sess.bidang}` : label;
    }
  }

  // Dynamic label for History tab per Website B
  const navHistLabel = document.getElementById('nav-history-label');
  const histPageTitle = document.getElementById('history-page-title');
  const histDesc = document.getElementById('history-scope-desc');
  const histBidangWrap = document.getElementById('history-bidang-filter-wrap');

  if (sess && sess.role === 'user') {
    if (navHistLabel) navHistLabel.textContent = 'Riwayat Pengambilan';
    if (histPageTitle) histPageTitle.textContent = 'Riwayat Pengambilan';
    if (histDesc) histDesc.textContent = `Riwayat pengambilan bidang ${sess.bidang || '-'}.`;
    if (histBidangWrap) histBidangWrap.style.display = 'none';
  } else {
    if (navHistLabel) navHistLabel.textContent = 'Riwayat Pengeluaran';
    if (histPageTitle) histPageTitle.textContent = 'Riwayat Pengeluaran';
    if (histDesc) histDesc.textContent = 'Riwayat pengeluaran material emergency dari seluruh bidang.';
    if (histBidangWrap) histBidangWrap.style.display = '';
  }

  // Lock Bidang on Formulir Pengambilan for role 'user'
  if (typeof window.syncFormulirBidangForRole === 'function') {
    window.syncFormulirBidangForRole();
  }
};

// ==============================================================
// 4. SIDEBAR 7-MENU NAVIGATION CONTROLLER
// ==============================================================
window.toggleMobileSidebar = function (forceState) {
  const sidebar = document.getElementById('sikat-sidebar');
  const backdrop = document.getElementById('sikat-backdrop');
  if (!sidebar) return;
  const shouldOpen = typeof forceState === 'boolean' ? forceState : !sidebar.classList.contains('open');
  sidebar.classList.toggle('open', shouldOpen);
  if (backdrop) backdrop.classList.toggle('show', shouldOpen);
};

window.navigateToView = function (targetViewId, opts) {
  const sess = window.getCurrentAuthSession();
  const role = sess ? sess.role : 'user';
  const allowed = window.VIEW_ALLOWED_ROLES[targetViewId] || ['ikg'];
  const isAllowed = allowed.includes(role);
  const resolvedView = isAllowed ? targetViewId : (window.ROLE_LANDING_VIEW[role] || 'view-formulir');

  if (!isAllowed && !(opts && opts.silent)) {
    const blockedTitle = window.VIEW_TITLES[targetViewId] || targetViewId;
    if (typeof window.addNotification === 'function') {
      window.addNotification(`Akses ditolak: peran Anda tidak diizinkan membuka ${blockedTitle}.`);
    }
  }

  window.currentActiveView = resolvedView;
  try {
    if (window.location && window.location.hash !== `#${resolvedView}`) {
      window.history.replaceState(null, '', `#${resolvedView}`);
    }
  } catch (e) {}

  document.querySelectorAll('.sikat-nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-view') === resolvedView);
  });

  document.querySelectorAll('.tab-content').forEach(sec => {
    const secId = sec.id;
    const secAllowed = (window.VIEW_ALLOWED_ROLES[secId] || ['ikg']).includes(role);
    sec.classList.toggle('active', secAllowed && secId === resolvedView);
  });

  const titleEl = document.getElementById('topbar-page-title');
  if (titleEl) {
    if (resolvedView === 'view-history' && role === 'user') {
      titleEl.textContent = 'Riwayat Pengambilan';
    } else {
      titleEl.textContent = window.VIEW_TITLES[resolvedView] || 'Dashboard';
    }
  }

  window.toggleMobileSidebar(false);

  if (resolvedView === 'view-formulir') {
    if (typeof window.syncFormulirBidangForRole === 'function') window.syncFormulirBidangForRole();
    if (typeof window.renderCatalog === 'function') window.renderCatalog();
  } else if (resolvedView === 'view-dashboard') {
    if (typeof window.renderDashboardPage === 'function') setTimeout(() => window.renderDashboardPage(), 20);
  } else if (resolvedView === 'view-tanpa-ir') {
    if (typeof window.renderTanpaIr === 'function') window.renderTanpaIr();
  } else if (resolvedView === 'view-rop') {
    if (typeof window.renderRopPage === 'function') window.renderRopPage();
  } else if (resolvedView === 'view-admin-ir') {
    if (typeof window.renderAdminIr === 'function') window.renderAdminIr();
  } else if (resolvedView === 'view-history') {
    if (typeof window.renderHistory === 'function') window.renderHistory();
  } else if (resolvedView === 'view-rak-maket') {
    if (typeof window.renderRakMaket === 'function') window.renderRakMaket();
  } else if (resolvedView === 'view-akun') {
    if (typeof window.renderAkunPage === 'function') window.renderAkunPage();
  }
};

window.navigateToDefaultView = function () {
  const sess = window.getCurrentAuthSession();
  const role = sess ? sess.role : 'ikg';
  window.navigateToView(window.ROLE_LANDING_VIEW[role] || 'view-dashboard');
};

window.initTabNavigation = function () {
  document.querySelectorAll('.sikat-nav-item[data-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetView = btn.getAttribute('data-view');
      if (targetView) window.navigateToView(targetView);
    });
  });

  // Guard direct URL hash navigation (#view-rop, #view-akun, etc.) against RBAC bypass
  window.addEventListener('hashchange', () => {
    const sess = window.getCurrentAuthSession();
    if (!sess) return;
    const hashView = String(window.location.hash || '').replace(/^#/, '').trim();
    if (hashView && window.VIEW_ALLOWED_ROLES[hashView]) {
      window.navigateToView(hashView);
    }
  });
};

// ==============================================================
// 5. REALISTIC SEED DATA & 3-LEVEL STATUS NORMALIZATION
// ==============================================================
function buildRealisticSeedLogs() {
  const now = Date.now();
  const daysAgoIso = (d, hr = 8, mn = 15) => {
    const dt = new Date(now - d * 86400000);
    dt.setHours(hr, mn, 0, 0);
    return dt.toISOString();
  };
  const fmtId = (iso) => new Date(iso).toLocaleString('id-ID');

  const d6 = daysAgoIso(6, 21, 10);
  const d4 = daysAgoIso(4, 2, 40);
  const d1 = daysAgoIso(1, 14, 25);
  const d5 = daysAgoIso(5, 19, 15);
  const d3 = daysAgoIso(3, 10, 5);
  const d9 = daysAgoIso(9, 22, 30);
  const d7 = daysAgoIso(7, 11, 20);

  return [
    {
      tx_code: 'TX-202601', kodeTx: 'TX-202601', created_iso: d6, date: fmtId(d6), waktu: fmtId(d6),
      stock_code: '8359', stockCode: '8359', item_name: 'END CONE', namaMaterial: 'END CONE',
      description: '[REFERENC] END CONE FOR CHLOROPAC', qty: 2, jumlah: 2, unit: 'EA',
      user_name: 'Budi Santoso', teknisi: 'Budi Santoso', recorded_by: 'Operator Mesin 1',
      helper_name: 'Ahmad Fauzi (Helper Unit 1-2)', helper: 'Ahmad Fauzi (Helper Unit 1-2)',
      bidang: 'Mesin 1', bidangKerja: 'Mesin 1', binloc: '060309', warehouse_unit: 'GP03',
      status: 'IR belum terbit', jenis: 'IR belum terbit', ir_number: '', ir_date: '',
      user_signature: '', helper_signature: '',
      status_history: [{ status_sebelum: 'Dibuat', status_sesudah: 'IR belum terbit', waktu: fmtId(d6), petugas: 'Operator Mesin 1' }]
    },
    {
      tx_code: 'TX-202602', kodeTx: 'TX-202602', created_iso: d4, date: fmtId(d4), waktu: fmtId(d4),
      stock_code: '9985', stockCode: '9985', item_name: 'SILICA', namaMaterial: 'SILICA',
      description: '[REFERENC] SILICA STANDARD 500 PPB', qty: 1, jumlah: 1, unit: 'BOTL',
      user_name: 'Rudi Hartono', teknisi: 'Rudi Hartono', recorded_by: 'Operator Listrik',
      helper_name: 'Ahmad Fauzi (Helper Unit 1-2)', helper: 'Ahmad Fauzi (Helper Unit 1-2)',
      bidang: 'Listrik', bidangKerja: 'Listrik', binloc: 'PCB 080305', warehouse_unit: 'GP03',
      status: 'IR belum terbit', jenis: 'IR belum terbit', ir_number: '', ir_date: '',
      user_signature: '', helper_signature: '',
      status_history: [{ status_sebelum: 'Dibuat', status_sesudah: 'IR belum terbit', waktu: fmtId(d4), petugas: 'Operator Listrik' }]
    },
    {
      tx_code: 'TX-202603', kodeTx: 'TX-202603', created_iso: d1, date: fmtId(d1), waktu: fmtId(d1),
      stock_code: '10652', stockCode: '10652', item_name: 'HOSE ASSEMBLY', namaMaterial: 'HOSE ASSEMBLY',
      description: '[REFERENC] HOSE ASSY CLAMP', qty: 1, jumlah: 1, unit: 'EA',
      user_name: 'Dedi Kurniawan', teknisi: 'Dedi Kurniawan', recorded_by: 'Operator Kontrol & Instrumen',
      helper_name: 'Slamet Riyadi (Helper Unit 9)', helper: 'Slamet Riyadi (Helper Unit 9)',
      bidang: 'Kontrol & Instrumen', bidangKerja: 'Kontrol & Instrumen', binloc: 'PCB 060207', warehouse_unit: 'GP03',
      status: 'IR belum terbit', jenis: 'IR belum terbit', ir_number: '', ir_date: '',
      user_signature: '', helper_signature: '',
      status_history: [{ status_sebelum: 'Dibuat', status_sesudah: 'IR belum terbit', waktu: fmtId(d1), petugas: 'Operator Kontrol & Instrumen' }]
    },
    {
      tx_code: 'TX-202604', kodeTx: 'TX-202604', created_iso: d5, date: fmtId(d5), waktu: fmtId(d5),
      stock_code: '10355', stockCode: '10355', item_name: 'BOLT, HEX HEAD', namaMaterial: 'BOLT, HEX HEAD',
      description: '[DRESSER] BOLT, SPLIT LINK', qty: 4, jumlah: 4, unit: 'EA',
      user_name: 'Agus Prasetyo', teknisi: 'Agus Prasetyo', recorded_by: 'Operator Mesin 1',
      helper_name: 'Ahmad Fauzi (Helper Unit 1-2)', helper: 'Ahmad Fauzi (Helper Unit 1-2)',
      bidang: 'Mesin 1', bidangKerja: 'Mesin 1', binloc: '010108', warehouse_unit: 'GP03',
      status: 'IR terbit, Issue belum selesai', jenis: 'IR terbit, Issue belum selesai',
      ir_number: 'IR-2026-0412', ir_date: new Date(now - 3 * 86400000).toISOString().slice(0, 10),
      user_signature: '', helper_signature: '',
      status_history: [
        { status_sebelum: 'Dibuat', status_sesudah: 'IR belum terbit', waktu: fmtId(d5), petugas: 'Operator Mesin 1' },
        { status_sebelum: 'IR belum terbit', status_sesudah: 'IR terbit, Issue belum selesai', waktu: fmtId(d3), petugas: 'Admin Inventori & Gudang' }
      ]
    },
    {
      tx_code: 'TX-202605', kodeTx: 'TX-202605', created_iso: d9, date: fmtId(d9), waktu: fmtId(d9),
      stock_code: '11346', stockCode: '11346', item_name: 'BEARING, ROLLER', namaMaterial: 'BEARING, ROLLER',
      description: '[FAG] BEARING, ROLLER', qty: 1, jumlah: 1, unit: 'EA',
      user_name: 'Eko Wahyudi', teknisi: 'Eko Wahyudi', recorded_by: 'Operator Mesin 2',
      helper_name: 'Bambang Supriyanto (Helper Logistik)', helper: 'Bambang Supriyanto (Helper Logistik)',
      bidang: 'Mesin 2', bidangKerja: 'Mesin 2', binloc: '050306', warehouse_unit: 'GP03',
      status: 'Closed', jenis: 'Closed', ir_number: 'IR-2026-0398', ir_date: new Date(now - 8 * 86400000).toISOString().slice(0, 10),
      user_signature: '', helper_signature: '',
      status_history: [
        { status_sebelum: 'Dibuat', status_sesudah: 'IR belum terbit', waktu: fmtId(d9), petugas: 'Operator Mesin 2' },
        { status_sebelum: 'IR belum terbit', status_sesudah: 'IR terbit, Issue belum selesai', waktu: fmtId(daysAgoIso(8, 9, 30)), petugas: 'Admin Inventori & Gudang' },
        { status_sebelum: 'IR terbit, Issue belum selesai', status_sesudah: 'Closed', waktu: fmtId(d7), petugas: 'Admin Inventori & Gudang' }
      ]
    },
    {
      tx_code: 'TX-202606', kodeTx: 'TX-202606', created_iso: daysAgoIso(12, 16, 45), date: fmtId(daysAgoIso(12, 16, 45)), waktu: fmtId(daysAgoIso(12, 16, 45)),
      stock_code: '9977', stockCode: '9977', item_name: 'MOLYBDO VANADATE', namaMaterial: 'MOLYBDO VANADATE',
      description: '[REFERENC] MOLYBDO VANADATE (1 L / BOTOL)', qty: 1, jumlah: 1, unit: 'BOTL',
      user_name: 'Hendra Saputra', teknisi: 'Hendra Saputra', recorded_by: 'Operator Mesin 1',
      helper_name: 'Ahmad Fauzi (Helper Unit 1-2)', helper: 'Ahmad Fauzi (Helper Unit 1-2)',
      bidang: 'Mesin 1', bidangKerja: 'Mesin 1', binloc: 'PCB 080306', warehouse_unit: 'GP03',
      status: 'Closed', jenis: 'Closed', ir_number: 'IR-2026-0375', ir_date: new Date(now - 11 * 86400000).toISOString().slice(0, 10),
      user_signature: '', helper_signature: '',
      status_history: [
        { status_sebelum: 'Dibuat', status_sesudah: 'IR belum terbit', waktu: fmtId(daysAgoIso(12, 16, 45)), petugas: 'Operator Mesin 1' },
        { status_sebelum: 'IR belum terbit', status_sesudah: 'IR terbit, Issue belum selesai', waktu: fmtId(daysAgoIso(11, 10, 10)), petugas: 'Admin Inventori & Gudang' },
        { status_sebelum: 'IR terbit, Issue belum selesai', status_sesudah: 'Closed', waktu: fmtId(daysAgoIso(10, 15, 0)), petugas: 'Admin Inventori & Gudang' }
      ]
    }
  ];
}

window.normalizeTransactionLog = function (log) {
  if (!log || typeof log !== 'object') return null;
  const uName = String(log.user_name || log.teknisi || '').trim();
  if (uName.toLowerCase() === 'ppp') return null;

  const copy = Object.assign({}, log);
  const rawStatus = String(copy.status || copy.jenis || '').trim();
  if (rawStatus === 'Closed' || rawStatus === 'Sudah Terbit') {
    copy.status = 'Closed';
  } else if (rawStatus === 'IR terbit, Issue belum selesai') {
    copy.status = 'IR terbit, Issue belum selesai';
  } else if (copy.ir_number && rawStatus !== 'Closed') {
    copy.status = 'IR terbit, Issue belum selesai';
  } else {
    copy.status = 'IR belum terbit';
  }
  copy.jenis = copy.status;

  if (!copy.created_iso) {
    const parsed = Date.parse(copy.date || copy.waktu || '');
    copy.created_iso = !isNaN(parsed) ? new Date(parsed).toISOString() : new Date().toISOString();
  }
  if (!copy.recorded_by) {
    copy.recorded_by = copy.user_name || copy.teknisi || 'Petugas Gudang';
  }
  if (!Array.isArray(copy.status_history) || copy.status_history.length === 0) {
    const hist = [
      { status_sebelum: 'Dibuat', status_sesudah: 'IR belum terbit', waktu: copy.date || copy.waktu || '-', petugas: copy.recorded_by }
    ];
    if (copy.status === 'IR terbit, Issue belum selesai' || copy.status === 'Closed') {
      hist.push({ status_sebelum: 'IR belum terbit', status_sesudah: 'IR terbit, Issue belum selesai', waktu: copy.ir_date || copy.date || '-', petugas: 'Admin Inventori & Gudang' });
    }
    if (copy.status === 'Closed') {
      hist.push({ status_sebelum: 'IR terbit, Issue belum selesai', status_sesudah: 'Closed', waktu: copy.closed_at || copy.date || '-', petugas: 'Admin Inventori & Gudang' });
    }
    copy.status_history = hist;
  }
  return copy;
};

// ==============================================================
// 6. APPLICATION INITIALIZATION & DATA HYDRATION
// ==============================================================
window.initApp = async function () {
  let items = [];
  let logs = [];
  let users = [];
  let serverRespondedWithLogs = false;
  let dbWasReplaced = false;
  let serverLastUpdatedWib = '';

  try {
    dbWasReplaced = localStorage.getItem('capstone_db_replaced') === '1';
  } catch (e) {}

  // 1. Prioritize live backend (/api/data — Supabase Cloud) so data ALWAYS persists across restarts & F5!
  try {
    const apiData = await window.API.fetchData();
    if (apiData) {
      if (Array.isArray(apiData.items) && apiData.items.length > 0) {
        items = apiData.items;
        await window.saveMasterDataToDB(items);
      }
      if (typeof apiData.total_sku_count === 'number' && apiData.total_sku_count > 0) {
        window.totalMasterSkuCount = apiData.total_sku_count;
      } else {
        window.totalMasterSkuCount = items.length;
      }
      if (Array.isArray(apiData.rak_maket) && apiData.rak_maket.length > 0) {
        window.rakMaketServerSlots = apiData.rak_maket;
        try {
          localStorage.setItem('capstone_rak_maket_config_v2', JSON.stringify(apiData.rak_maket));
        } catch (e) {}
      }
      if (Array.isArray(apiData.logs)) {
        logs = apiData.logs;
        serverRespondedWithLogs = true;
      }
      if (apiData.db_replaced) {
        dbWasReplaced = true;
        try { localStorage.setItem('capstone_db_replaced', '1'); } catch (e) {}
      }
      if (apiData.last_updated_wib) {
        serverLastUpdatedWib = String(apiData.last_updated_wib);
        try { localStorage.setItem('capstone_last_update_wib', serverLastUpdatedWib); } catch (e) {}
      }
      if (Array.isArray(apiData.users) && apiData.users.length > 0) {
        users = apiData.users;
      }
    }
  } catch (err) {
    console.warn("Backend fetch notice:", err);
  }

  // 2. Fallback to IndexedDB ONLY if server did not provide items (offline / Vercel static mode)
  if (items.length === 0) {
    try {
      const cachedItems = await window.getMasterDataFromDB();
      if (Array.isArray(cachedItems) && cachedItems.length > 0) {
        items = cachedItems;
      }
    } catch (e) {}
  }

  // 3. Fallback to localStorage logs ONLY if server did not authoritatively respond with a logs array
  try {
    if (!serverRespondedWithLogs) {
      const savedLogs = localStorage.getItem('capstone_tx_logs');
      if (savedLogs) logs = JSON.parse(savedLogs);
    }
    const savedUsers = localStorage.getItem('capstone_users');
    if (savedUsers && users.length === 0) users = JSON.parse(savedUsers);
  } catch (e) {}

  if (items.length === 0) {
    try {
      const fallbackRes = await fetch('database/sample_items.json');
      if (fallbackRes.ok) {
        items = await fallbackRes.json();
        await window.saveMasterDataToDB(items);
      }
    } catch (e) {}
  }

  logs = (Array.isArray(logs) ? logs : []).map(window.normalizeTransactionLog).filter(Boolean);
  // NEVER re-seed ghost demo transactions if database was explicitly replaced/reset or server returned authoritative []!
  if (logs.length === 0 && !dbWasReplaced && !serverRespondedWithLogs) {
    logs = buildRealisticSeedLogs();
  }

  if (!Array.isArray(users) || users.length === 0) {
    users = [
      { nama: 'Budi Santoso', bidang: 'Mesin 1', unit: 'Unit 1&2', wa: '081200001001' },
      { nama: 'Rudi Hartono', bidang: 'Listrik', unit: 'Unit 1&2', wa: '081200001002' },
      { nama: 'Dedi Kurniawan', bidang: 'Kontrol & Instrumen', unit: 'Unit 9', wa: '081200001003' },
      { nama: 'Agus Prasetyo', bidang: 'Mesin 1', unit: 'Unit 1&2', wa: '081200001004' },
      { nama: 'Eko Wahyudi', bidang: 'Mesin 2', unit: 'Unit 1&2', wa: '081200001005' }
    ];
  }

  window.warehouseData = items;
  window.itemsData = items;
  window.transactionLogs = logs;
  window.dataUserList = users;

  try {
    localStorage.setItem('capstone_tx_logs', JSON.stringify(logs));
    localStorage.setItem('capstone_users', JSON.stringify(users));
  } catch (e) {}

  // Populate User autocomplete datalist
  const dl = document.getElementById('listNamaUser');
  if (dl) {
    dl.innerHTML = users.map(u => `<option value="${String(u.nama || '').replace(/"/g, '&quot;')}"></option>`).join('');
  }

  const timeLastUpdate = document.getElementById('timeLastUpdate');
  if (timeLastUpdate) {
    let savedWib = serverLastUpdatedWib;
    if (!savedWib) {
      try { savedWib = localStorage.getItem('capstone_last_update_wib') || ''; } catch (e) {}
    }
    timeLastUpdate.textContent = savedWib || (new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB');
  }

  if (typeof window.initFormulirPengambilan === 'function') {
    window.initFormulirPengambilan();
  }

  window.applyRbacVisibility();
  window.refreshAllViews();

  if (window.getCurrentAuthSession()) {
    window.syncAccountsFromServer();
    window.navigateToDefaultView();
  }
};

window.refreshAllViews = function () {
  if (typeof window.updateSidebarBadges === 'function') window.updateSidebarBadges();
  if (typeof window.renderDashboardPage === 'function') window.renderDashboardPage();
  if (typeof window.renderCatalog === 'function') window.renderCatalog();
  if (typeof window.renderTanpaIr === 'function') window.renderTanpaIr();
  if (typeof window.renderRopPage === 'function') window.renderRopPage();
  if (typeof window.renderAdminIr === 'function') window.renderAdminIr();
  if (typeof window.renderHistory === 'function') window.renderHistory();
  if (typeof window.renderRakMaket === 'function') window.renderRakMaket();
  if (typeof window.renderAkunPage === 'function') window.renderAkunPage();
};

// Keep compatibility alias for dynamic_excel.js after uploading a new Data Master.xlsx
window.updateKPIs = function () {
  if (typeof window.updateSidebarBadges === 'function') window.updateSidebarBadges();
  if (typeof window.renderDashboardPage === 'function') window.renderDashboardPage();
  if (typeof window.renderRopPage === 'function') window.renderRopPage();
  if (typeof window.renderRakMaket === 'function') window.renderRakMaket();
};
window.updateKPI = window.updateKPIs;

// ==============================================================
// 7. AUTHENTICATION GATE (3-ROLE RBAC + PASSWORD & ACTIVE CHECK)
// ==============================================================
window.initAuthGate = function () {
  const overlay = document.getElementById('auth-login-overlay');
  const form = document.getElementById('auth-login-form');
  const userInput = document.getElementById('auth-username');
  const passInput = document.getElementById('auth-password');
  const errorBox = document.getElementById('auth-login-error');

  if (!overlay || !form) return;

  window.getAuthAccounts();

  const existingSession = window.getCurrentAuthSession();
  if (existingSession) {
    document.documentElement.classList.add('auth-authenticated');
    document.documentElement.classList.remove('auth-locked');
    document.body.style.overflow = '';
    window.applyRbacVisibility();
  } else {
    document.documentElement.classList.remove('auth-authenticated');
    document.documentElement.classList.add('auth-locked');
    document.body.style.overflow = 'hidden';
    if (userInput) setTimeout(() => userInput.focus(), 50);
  }

  const clearError = () => { if (errorBox) errorBox.style.display = 'none'; };
  if (userInput) userInput.addEventListener('input', clearError);
  if (passInput) passInput.addEventListener('input', clearError);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const u = userInput ? userInput.value.trim().toLowerCase() : '';
    const p = passInput ? passInput.value : '';
    const submitBtn = document.getElementById('auth-login-submit');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Memverifikasi...'; }

    let sessionObj = null;
    try {
      // 1. Verify directly against Supabase akun_pengguna via /api/auth/login
      if (window.API && typeof window.API.loginAuth === 'function') {
        const res = await window.API.loginAuth(u, p);
        if (res && res.fromServer) {
          if (!res.ok) {
            if (errorBox) {
              errorBox.textContent = res.message || 'Username atau kata sandi salah.';
              errorBox.style.display = 'block';
            }
            if (passInput) { passInput.value = ''; passInput.focus(); }
            return;
          }
          sessionObj = res.session;
        }
      }

      // 2. Offline fallback ONLY if server is unreachable
      if (!sessionObj) {
        const accounts = window.getAuthAccounts();
        const matched = accounts.find(acc => String(acc.username || '').trim().toLowerCase() === u);
        if (!matched || matched.password !== p) {
          if (errorBox) {
            errorBox.textContent = 'Username atau kata sandi salah.';
            errorBox.style.display = 'block';
          }
          if (passInput) { passInput.value = ''; passInput.focus(); }
          return;
        }
        if (matched.active === false) {
          if (errorBox) {
            errorBox.textContent = 'Akun ini sedang dinonaktifkan. Hubungi Inventori Kontrol & Gudang.';
            errorBox.style.display = 'block';
          }
          if (passInput) { passInput.value = ''; passInput.focus(); }
          return;
        }
        sessionObj = {
          username: matched.username,
          user: matched.username,
          nama: matched.nama || matched.username,
          role: matched.role || 'user',
          bidang: matched.bidang || 'Mesin 1',
          loggedInAt: new Date().toISOString()
        };
      }
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Masuk'; }
    }

    try {
      sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(sessionObj));
    } catch (err) {}

    if (errorBox) errorBox.style.display = 'none';
    document.documentElement.classList.remove('auth-locked');
    document.body.style.overflow = '';
    overlay.classList.add('auth-overlay-hiding');

    setTimeout(() => {
      document.documentElement.classList.add('auth-authenticated');
      overlay.classList.remove('auth-overlay-hiding');
      if (passInput) passInput.value = '';
      window.applyRbacVisibility();
      window.syncAccountsFromServer();
      window.navigateToDefaultView();
      window.dispatchEvent(new Event('resize'));
    }, 180);
  });
};

window.handleAppLogout = function () {
  try {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  } catch (e) {}

  const overlay = document.getElementById('auth-login-overlay');
  const userInput = document.getElementById('auth-username');
  const passInput = document.getElementById('auth-password');
  const errorBox = document.getElementById('auth-login-error');

  if (overlay) overlay.classList.remove('auth-overlay-hiding');
  if (errorBox) errorBox.style.display = 'none';
  if (userInput) userInput.value = '';
  if (passInput) passInput.value = '';

  document.documentElement.classList.remove('auth-authenticated');
  document.documentElement.classList.add('auth-locked');
  document.body.style.overflow = 'hidden';

  if (userInput) setTimeout(() => userInput.focus(), 50);
};

document.addEventListener('DOMContentLoaded', () => {
  window.initAuthGate();
  window.initTabNavigation();
  window.initApp();
});
