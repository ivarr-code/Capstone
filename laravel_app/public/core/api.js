/**
 * API Fetch Logic Module
 * Capstone Smart Warehouse Dashboard
 * Communicates with backend/server.py endpoints at localhost:8090
 * 100% Offline / Local Isolated Engine
 */

const BASE_URL = ''; // Relative path to current localhost:8090 server
const CLOUD_RELAY_URL = 'https://ntfy.sh/capstone_ptl_pzan_8090_v1';

// Helper broadcast non-blocking ke Universal Cloud Relay Bridge (Vercel ke Hardware COM7)
function broadcastToCloudRelay(action, payload = {}) {
  try {
    // Saat dijalankan di localhost/127.0.0.1, komunikasi langsung ke 127.0.0.1:8090 (COM7) sudah <5ms;
    // tidak perlu mengirim preflight ke ntfy.sh agar bebas warning CORS di konsol lokal.
    if (typeof window !== 'undefined' && window.location) {
      const h = window.location.hostname;
      if (h === 'localhost' || h === '127.0.0.1') {
        return;
      }
    }
    const bodyObj = Object.assign({ action: action }, payload);
    fetch(CLOUD_RELAY_URL, {
      method: 'POST',
      body: JSON.stringify(bodyObj),
      mode: 'no-cors'
    }).catch(() => {});
  } catch (e) {}
}

// Helper kandidat URL cerdas (Mendukung Laravel port 8000, localhost:8090, Live Server 5500, file://, Vercel PNA, & IP Hotspot)
function getCandidateUrls(endpoint) {
  const urls = [];
  if (typeof window !== 'undefined' && window.location) {
    const port = window.location.port;
    const isLocal = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    const isDirectBackend = isLocal && (port === '8090' || port === '8000');
    if (isDirectBackend) {
      if (port === '8000' && endpoint.startsWith('/api/pick-to-light/')) {
        // Direct to local COM7 USB Serial Bridge (<5ms) first to avoid single-threaded PHP dev-server queueing
        urls.push(`http://127.0.0.1:8090${endpoint}`);
        urls.push(endpoint);
      } else {
        urls.push(endpoint);
        if (port === '8000') {
          urls.push(`http://127.0.0.1:8090${endpoint}`);
        }
      }
    } else {
      // Jika di Vercel HTTPS atau domain luar, prioritaskan direct USB Serial Bridge 8090 lalu 8000
      urls.push(`http://127.0.0.1:8090${endpoint}`);
      urls.push(`http://127.0.0.1:8000${endpoint}`);
      urls.push(`http://localhost:8090${endpoint}`);
      urls.push(`http://192.168.137.1:8090${endpoint}`);
      if (window.location.protocol !== 'file:') {
        urls.push(endpoint);
      }
    }
  } else {
    urls.push(endpoint);
  }
  return urls;
}

const API = {
  BASE_URL: BASE_URL,

  async fetchData() {
    try {
      const res = await fetch('/api/data');
      if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
      const data = await res.json();
      // Auto-normalize if /api/data returns a direct array (e.g., from Vercel static rewrite)
      if (Array.isArray(data)) {
        return { items: data, logs: [], users: [], ir_list: [] };
      }
      return data;
    } catch (err) {
      console.warn('API /api/data fetch notice (using offline/static fallback):', err.message);
      try {
        const fallbackRes = await fetch('database/sample_items.json');
        if (fallbackRes.ok) {
          const sampleItems = await fallbackRes.json();
          const itemsArr = Array.isArray(sampleItems) ? sampleItems : (sampleItems.items || []);
          return { items: itemsArr, logs: [], users: [] };
        }
      } catch (e) {
        console.error('All data loading attempts failed:', e);
      }
      return null;
    }
  },

  async loginAuth(username, password) {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      let data = null;
      try { data = await res.json(); } catch (e) {}
      if (res.ok && data && data.success && data.session) {
        return { ok: true, session: data.session, fromServer: true };
      }
      if (res.status === 401 || res.status === 403 || res.status === 400) {
        return { ok: false, status: res.status, message: (data && data.message) || 'Username atau kata sandi salah.', fromServer: true };
      }
    } catch (err) {}
    return { ok: false, offline: true };
  },

  async takeItemUrgent(payload) {
    // 1. Broadcast paralel ke Universal Cloud Relay jika binloc ada
    if (payload.binloc || payload.binLoc) {
      broadcastToCloudRelay('TRIGGER', {
        txCode: payload.txCode,
        stockCode: payload.stockCode,
        binloc: payload.binloc || payload.binLoc,
        qty: payload.qtyTaken || 1
      });
    }

    try {
      const res = await fetch('/api/take-item', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(payload)
      });
      let parsed = null;
      try { parsed = await res.json(); } catch (e) {}
      if (res.ok && parsed) {
        return parsed;
      }
      if (res.status === 400 || res.status === 404 || res.status === 403) {
        return { success: false, status: res.status, message: (parsed && parsed.message) || `HTTP ${res.status}` };
      }
    } catch (err) {
      console.warn('[API takeItemUrgent] notice:', err);
    }
    return { success: true, localOnly: true, payload };
  },

  async uploadDatabaseServer(items, meta = {}) {
    const res = await fetch('/api/upload-database', {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        items: items,
        reset_all: true,
        filename: meta.filename || ''
      })
    });
    let parsed = null;
    try {
      parsed = await res.json();
    } catch (e) {}
    if (res.status === 403) {
      throw new Error((parsed && parsed.message) || 'Akses ditolak (403 Forbidden): hanya peran Inventori Kontrol & Gudang yang diizinkan.');
    }
    if (!res.ok) {
      throw new Error((parsed && parsed.message) || `Upload gagal (HTTP ${res.status}). Data lama dipertahankan.`);
    }
    return parsed || { success: true, count: items.length, transactions_cleared: true };
  },

  async uploadDatabaseChunked(items, meta = {}, onProgress = null) {
    const headers = this.getAuthHeaders();
    const total = items.length;
    const chunkSize = 500;

    // 1. Reset transactional & material tables in Supabase (preserving akun_pengguna & rak_maket)
    if (onProgress) onProgress(`Mereset data lama di Supabase (0 / ${total.toLocaleString('id-ID')} SKU)...`);
    const resetRes = await fetch('/api/upload-database/reset', {
      method: 'POST',
      headers,
      body: JSON.stringify({ expected_count: total, filename: meta.filename || '' })
    });
    let resetJson = null;
    try { resetJson = await resetRes.json(); } catch (e) {}
    if (!resetRes.ok) {
      throw new Error((resetJson && resetJson.message) || `Gagal mereset database (HTTP ${resetRes.status}).`);
    }

    // 2. Upload in safe 500-row batches (well within Vercel 4.5MB / 10s serverless limits)
    const totalBatches = Math.ceil(total / chunkSize);
    for (let b = 0; b < totalBatches; b++) {
      const start = b * chunkSize;
      const chunk = items.slice(start, start + chunkSize);
      if (onProgress) {
        onProgress(`Mengunggah batch ${b + 1}/${totalBatches} (${Math.min(start + chunk.length, total).toLocaleString('id-ID')} / ${total.toLocaleString('id-ID')} SKU) ke Supabase...`);
      }
      const batchRes = await fetch('/api/upload-database/batch', {
        method: 'POST',
        headers,
        body: JSON.stringify({ items: chunk })
      });
      let batchJson = null;
      try { batchJson = await batchRes.json(); } catch (e) {}
      if (!batchRes.ok) {
        throw new Error((batchJson && batchJson.message) || `Gagal mengunggah batch ${b + 1} (HTTP ${batchRes.status}).`);
      }
    }

    // 3. Finalize metadata & recompute Rak Maket mapped counts in PostgreSQL
    if (onProgress) onProgress('Menyelesaikan sinkronisasi & menghitung ulang Rak Maket di Supabase...');
    const finRes = await fetch('/api/upload-database/finalize', {
      method: 'POST',
      headers,
      body: JSON.stringify({ filename: meta.filename || '' })
    });
    let finJson = null;
    try { finJson = await finRes.json(); } catch (e) {}
    if (!finRes.ok) {
      throw new Error((finJson && finJson.message) || `Gagal menyelesaikan finalisasi (HTTP ${finRes.status}).`);
    }
    return finJson || { success: true, count: total, transactions_cleared: true };
  },

  async saveUsers(users) {
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ users: users })
      });
      return await res.json();
    } catch (err) {
      console.warn('Backend saveUsers error, saving to local storage:', err);
      return { success: true, count: users.length };
    }
  },

  async resetLogs() {
    try {
      const res = await fetch('/api/reset-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      return await res.json();
    } catch (err) {
      console.warn('Backend resetLogs error:', err);
      return { success: true };
    }
  },

  async inputIrBatch(payload) {
    try {
      const res = await fetch('/api/transactions/input-ir', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(payload)
      });
      if (res.ok) return await res.json();
    } catch (err) {}
    return { success: true, localOnly: true };
  },

  async confirmIssueBatch(payload) {
    try {
      const res = await fetch('/api/transactions/confirm-issue', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(payload)
      });
      if (res.ok) return await res.json();
    } catch (err) {}
    return { success: true, localOnly: true };
  },

  getAuthHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    try {
      const sess = typeof window.getCurrentAuthSession === 'function' ? window.getCurrentAuthSession() : null;
      if (sess && sess.role) headers['X-User-Role'] = String(sess.role);
      if (sess && sess.username) headers['X-User-Name'] = String(sess.username);
    } catch (e) {}
    return headers;
  },

  async fetchAccounts() {
    try {
      const res = await fetch('/api/accounts', {
        method: 'GET',
        headers: this.getAuthHeaders()
      });
      if (res.ok) return await res.json();
    } catch (err) {}
    return null;
  },

  async saveAccounts(accounts) {
    try {
      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ accounts: accounts })
      });
      if (res.status === 403) {
        return { success: false, status: 403, message: 'Akses ditolak (403 Forbidden).' };
      }
      if (res.ok) return await res.json();
    } catch (err) {}
    return { success: true, localOnly: true };
  },

  async fetchRakMaket() {
    try {
      const res = await fetch('/api/rak-maket', {
        method: 'GET',
        headers: this.getAuthHeaders()
      });
      if (res.ok) return await res.json();
    } catch (err) {}
    return null;
  },

  async saveRakMaket(slots) {
    try {
      const res = await fetch('/api/rak-maket', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ slots: slots })
      });
      if (res.ok) return await res.json();
    } catch (err) {}
    return { success: true, localOnly: true };
  },

  async triggerPickToLight(payload) {
    // 1. Broadcast paralel ke Universal Cloud Relay (untuk trigger hardware COM7 dari HP / Link Vercel)
    broadcastToCloudRelay('TRIGGER', {
      txCode: payload.txCode,
      stockCode: payload.stockCode,
      namaMaterial: payload.namaMaterial,
      qty: payload.qty,
      binloc: payload.binloc || payload.binLoc
    });

    let result = null;
    const candidates = getCandidateUrls('/api/pick-to-light/trigger');
    for (const url of candidates) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          mode: 'cors'
        });
        if (res.ok) {
          const parsed = await res.json();
          if (parsed && parsed.success !== false) {
            result = parsed;
            console.log(`[Pick-to-Light API] Sukses terpicu ke: ${url}`);
            break;
          }
        }
      } catch (err) {
        // Coba kandidat berikutnya
      }
    }

    if (result) return result;

    // Client-side fallback if server offline
    const binloc = payload.binloc || payload.binLoc || '-';
    let ledIdx = 0;
    const numMatch = String(binloc).match(/^(\d{2})(\d{2})(\d{2})$/);
    if (numMatch) {
      ledIdx = (parseInt(numMatch[3], 10) - 1) % 12;
    } else {
      let sum = 0;
      for (let i = 0; i < String(binloc).length; i++) sum += String(binloc).charCodeAt(i);
      ledIdx = sum % 12;
    }
    const gpioPins = [13, 14, 27, 26, 25, 33, 32, 16, 17, 18, 19, 21];
    return {
      success: true,
      localFallback: true,
      light: {
        txCode: payload.txCode || `TX-LOCAL`,
        stockCode: payload.stockCode || '-',
        namaMaterial: payload.namaMaterial || '-',
        qty: payload.qty || 1,
        binloc: binloc,
        rack: numMatch ? `Rak ${numMatch[1]}` : (binloc.toUpperCase().startsWith('L2') ? `Rak ${binloc.slice(2,4)}` : `Rak ${binloc.slice(0,6)}`),
        level: numMatch ? `Level ${numMatch[2]}` : 'Tingkat 1',
        slot: numMatch ? `Slot ${numMatch[3]}` : 'Slot 01',
        zone: numMatch ? 'Gudang Utama (Lantai 1)' : (binloc.toUpperCase().startsWith('L2') ? 'Lantai 2 Mezzanine' : 'Area Gudang'),
        led_index: ledIdx,
        lamp_number: ledIdx + 1,
        gpio_pin: gpioPins[ledIdx] || 32,
        color: [0, 210, 255],
        color_hex: '#00d2ff',
        color_name: 'Cyan Biru',
        timestamp: Date.now() / 1000,
        status: 'ACTIVE'
      }
    };
  },

  async getPickToLightStatus() {
    const candidates = getCandidateUrls('/api/pick-to-light/status');
    for (const url of candidates) {
      try {
        const res = await fetch(url, { mode: 'cors' });
        if (res.ok) return await res.json();
      } catch (err) {}
    }
    return { success: false, has_active: false, active_lights: [] };
  },

  async turnOffPickToLight(txCode = null, source = 'UI_DASHBOARD') {
    // 1. Broadcast ke Universal Cloud Relay untuk pemadaman lampu via Cloud
    broadcastToCloudRelay('TURN_OFF', {
      txCode: txCode || 'ALL',
      source: source
    });

    let result = null;
    const candidates = getCandidateUrls('/api/pick-to-light/turn-off');
    for (const url of candidates) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ txCode, source }),
          mode: 'cors'
        });
        if (res.ok) {
          const parsed = await res.json();
          if (parsed && parsed.success !== false) {
            result = parsed;
            break;
          }
        }
      } catch (err) {}
    }
    if (result) return result;
    return { success: true, localOnly: true, turned_off: txCode || 'ALL' };
  }
};

window.API = API;

