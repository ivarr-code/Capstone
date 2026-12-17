/**
 * Vercel Serverless API Router — SIKAT Smart Warehouse Dashboard (PLN UP Paiton)
 * Zero-dependency Node.js handler backed 100% by Supabase PostgREST HTTPS API.
 * Env vars required: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (optional: SUPABASE_ANON_KEY)
 */

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const ROLE_LABELS = {
  ikg: 'Inventori Kontrol & Gudang',
  rendal: 'Rendal',
  user: 'User'
};

function sendJson(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, X-User-Role, X-User-Name');
  res.end(JSON.stringify(obj));
}

function getRole(req) {
  return String(req.headers['x-user-role'] || '').trim().toLowerCase();
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  try { return JSON.parse(raw); } catch { return {}; }
}

function assertConfigured() {
  if (!SUPABASE_URL || !SERVICE_KEY) {
    throw new Error('Supabase environment variables (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) belum dikonfigurasi.');
  }
}

async function sbFetch(path, options = {}) {
  assertConfigured();
  const method = options.method || 'GET';
  const headers = Object.assign({
    'apikey': SERVICE_KEY,
    'Authorization': `Bearer ${SERVICE_KEY}`,
    'Content-Type': 'application/json'
  }, options.headers || {});

  const fetchOpts = { method, headers };
  if (options.body !== undefined) {
    fetchOpts.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
  }

  const resp = await fetch(`${SUPABASE_URL}${path}`, fetchOpts);
  const text = await resp.text();
  let json = null;
  if (text && text.trim()) {
    try { json = JSON.parse(text); } catch { json = text; }
  }
  if (!resp.ok) {
    const msg = (json && (json.message || json.error || json.details)) || text || `HTTP ${resp.status}`;
    const err = new Error(`Supabase ${method} ${path} failed (${resp.status}): ${msg}`);
    err.status = resp.status;
    throw err;
  }
  return { status: resp.status, data: json, headers: resp.headers };
}

function parseTotalFromContentRange(headerVal) {
  if (!headerVal) return 0;
  const parts = String(headerVal).split('/');
  if (parts.length < 2) return 0;
  const n = parseInt(parts[1], 10);
  return Number.isFinite(n) ? n : 0;
}

function getWibNow() {
  const d = new Date(Date.now() + 7 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const hh = pad(d.getUTCHours());
  const mm = pad(d.getUTCMinutes());
  const yyyy = d.getUTCFullYear();
  const mo = pad(d.getUTCMonth() + 1);
  const dd = pad(d.getUTCDate());
  return {
    wibLabel: `${hh}.${mm} WIB`,
    isoDate: `${yyyy}-${mo}-${dd}`,
    isoFull: `${yyyy}-${mo}-${dd}T${hh}:${mm}:${pad(d.getUTCSeconds())}+07:00`,
    displayId: `${dd}/${mo}/${yyyy}, ${hh}.${mm}.${pad(d.getUTCSeconds())}`
  };
}

function hashStockCode(str) {
  let h = 2166136261;
  const s = String(str || '0');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0);
}

function computeDeterministicRop(sc, sohVal) {
  const soh = Math.max(0, Math.round(Number(sohVal || 0)));
  if (soh <= 0) return 0;
  const h = hashStockCode(sc);
  const bucket = h % 100;
  if (bucket < 60) {
    if (soh <= 1) return 0;
    const ratio = 0.35 + ((h % 35) / 100);
    return Math.max(1, Math.min(soh - 1, Math.floor(soh * ratio)));
  }
  if (bucket < 80) return soh;
  const extra = Math.max(1, Math.ceil(soh * (0.25 + ((h % 30) / 100))));
  return soh + extra;
}

function mapMaterialToFrontend(row, idx) {
  const soh = Number(row.soh || 0);
  const wh = row.warehouse || row.unit_gudang || 'GP03';
  const bid = row.bidang || 'Umum';
  return {
    id: idx + 1,
    stock_code: row.stock_code,
    name: row.nama_material || 'Material Item',
    brand: row.brand || '-',
    part_no: row.part_no || '-',
    description: row.deskripsi || '-',
    kondisi: row.kondisi || 'Baik',
    soh: soh,
    unit: row.satuan || 'PCS',
    binloc: row.bin_code || 'NO_BIN',
    warehouse_unit: wh,
    unit_kerja: wh,
    bidang: bid,
    category: bid,
    rop: Number(row.rop ?? computeDeterministicRop(row.stock_code, soh))
  };
}

function normalizeMaterialForSupabase(it) {
  const sc = String(it.stock_code ?? it['Stock Code'] ?? '').trim();
  if (!sc) return null;
  const soh = Math.max(0, Math.round(Number(it.soh ?? it['Stok SOH'] ?? 0) || 0));
  const wh = String(it.warehouse || it.warehouse_unit || it.unit_kerja || it['Gudang'] || 'GP03').trim().slice(0, 50);
  const ropVal = (it.rop !== undefined && it.rop !== null && it.rop !== '')
    ? Math.max(0, Math.round(Number(it.rop) || 0))
    : computeDeterministicRop(sc, soh);

  return {
    stock_code: sc,
    nama_material: String(it.nama_material || it.name || it['Nama Material'] || 'Material Item').trim().slice(0, 255),
    deskripsi: String(it.deskripsi || it.description || it['Deskripsi'] || '-').trim(),
    brand: String(it.brand || it['Mnemonic'] || '-').trim().slice(0, 100),
    part_no: String(it.part_no || it['Part No'] || '-').trim().slice(0, 100),
    satuan: (String(it.satuan || it.unit || it['Satuan'] || 'PCS').trim().toUpperCase() || 'PCS').slice(0, 30),
    warehouse: wh,
    bin_code: String(it.bin_code || it.binloc || it['Lokasi Rak'] || 'NO_BIN').trim().slice(0, 100),
    soh: soh,
    bidang: String(it.bidang || it['Bidang'] || it.category || 'Umum').trim().slice(0, 120),
    kondisi: String(it.kondisi || it['Kondisi'] || 'Baik').trim().slice(0, 50),
    unit_gudang: wh,
    rop: ropVal,
    updated_at: new Date().toISOString()
  };
}

async function fetchAvailableMaterials() {
  const selectCols = 'stock_code,nama_material,deskripsi,brand,part_no,satuan,warehouse,bin_code,soh,bidang,kondisi,unit_gudang,rop';
  const [totalResp, availCountResp] = await Promise.all([
    sbFetch('/rest/v1/materials?select=stock_code', { headers: { 'Range': '0-0', 'Prefer': 'count=exact' } }),
    sbFetch('/rest/v1/materials?select=stock_code&soh=gt.0', { headers: { 'Range': '0-0', 'Prefer': 'count=exact' } })
  ]);

  const totalSkus = parseTotalFromContentRange(totalResp.headers.get('content-range'));
  const availSkus = parseTotalFromContentRange(availCountResp.headers.get('content-range'));

  const pageSize = 1000;
  const pageCount = Math.ceil(availSkus / pageSize);
  const pagePromises = [];
  for (let p = 0; p < pageCount; p++) {
    const start = p * pageSize;
    const end = start + pageSize - 1;
    pagePromises.push(
      sbFetch(`/rest/v1/materials?select=${selectCols}&soh=gt.0&order=stock_code.asc`, {
        headers: { 'Range': `${start}-${end}` }
      }).then(r => Array.isArray(r.data) ? r.data : [])
    );
  }
  const pages = await Promise.all(pagePromises);
  const flat = pages.flat();
  return {
    totalSkus,
    availSkus,
    items: flat.map((r, i) => mapMaterialToFrontend(r, i))
  };
}

async function fetchTransactionLogs() {
  const [pengResp, rincResp, riwResp] = await Promise.all([
    sbFetch('/rest/v1/pengeluaran?select=*&order=id.desc'),
    sbFetch('/rest/v1/rincian_pengeluaran?select=*&order=id.desc'),
    sbFetch('/rest/v1/riwayat_status?select=*&order=id.asc')
  ]);

  const pengMap = new Map();
  (Array.isArray(pengResp.data) ? pengResp.data : []).forEach(p => pengMap.set(p.id, p));

  const riwByRincian = new Map();
  (Array.isArray(riwResp.data) ? riwResp.data : []).forEach(rw => {
    if (!riwByRincian.has(rw.rincian_id)) riwByRincian.set(rw.rincian_id, []);
    riwByRincian.get(rw.rincian_id).push({
      status_sebelum: rw.status_sebelum,
      status_sesudah: rw.status_sesudah,
      waktu: rw.waktu,
      petugas: rw.petugas
    });
  });

  const rows = Array.isArray(rincResp.data) ? rincResp.data : [];
  return rows.map(rc => {
    const p = pengMap.get(rc.pengeluaran_id) || {};
    const tglIso = p.tanggal_pengambilan
      ? `${String(p.tanggal_pengambilan).slice(0, 10)}T08:00:00+07:00`
      : (p.created_at || rc.updated_at || new Date().toISOString());
    const dObj = new Date(p.created_at || tglIso);
    const displayDate = !isNaN(dObj.getTime())
      ? dObj.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })
      : String(p.tanggal_pengambilan || '-');

    const hist = riwByRincian.get(rc.id) || [
      { status_sebelum: 'Dibuat', status_sesudah: rc.status || 'IR belum terbit', waktu: displayDate, petugas: p.created_by || p.nama_pengambil || 'Petugas Gudang' }
    ];

    return {
      id: rc.id,
      pengeluaran_id: rc.pengeluaran_id,
      tx_code: rc.tx_code,
      kodeTx: rc.tx_code,
      created_iso: p.tanggal_pengambilan ? `${String(p.tanggal_pengambilan).slice(0, 10)}T08:00:00+07:00` : tglIso,
      date: displayDate,
      waktu: displayDate,
      stock_code: rc.stock_code,
      stockCode: rc.stock_code,
      item_name: rc.nama_material || rc.deskripsi || 'Material',
      namaMaterial: rc.nama_material || rc.deskripsi || 'Material',
      description: rc.deskripsi || '-',
      qty: Number(rc.jumlah || 0),
      jumlah: Number(rc.jumlah || 0),
      unit: rc.satuan || 'PCS',
      user_name: p.nama_pengambil || 'User Teknisi',
      teknisi: p.nama_pengambil || 'User Teknisi',
      recorded_by: p.created_by || p.nama_pengambil || 'Petugas Gudang',
      helper_name: p.helper_gudang || 'Helper Gudang',
      helper: p.helper_gudang || 'Helper Gudang',
      bidang: p.bidang || 'Umum',
      bidangKerja: p.bidang || 'Umum',
      binloc: rc.bin_code || '-',
      warehouse_unit: rc.warehouse || 'GP03',
      status: rc.status || 'IR belum terbit',
      jenis: rc.status || 'IR belum terbit',
      ir_number: rc.nomor_ir || '',
      ir_date: rc.tanggal_ir || '',
      user_signature: p.tanda_tangan || '',
      helper_signature: p.tanda_tangan_helper || '',
      status_history: hist
    };
  });
}

async function fetchRakMaketWithCounts() {
  const [rakResp, rpcResp] = await Promise.all([
    sbFetch('/rest/v1/rak_maket?select=*&order=id.asc'),
    sbFetch('/rest/v1/rpc/get_rak_maket_mapped_counts', { method: 'POST', body: {} }).catch(() => ({ data: [] }))
  ]);

  const countsMap = new Map();
  (Array.isArray(rpcResp.data) ? rpcResp.data : []).forEach(c => {
    countsMap.set(c.slot_code, Number(c.mapped_count || 0));
  });

  const rows = Array.isArray(rakResp.data) ? rakResp.data : [];
  return rows.map(r => ({
    id: r.slot_code,
    rak: r.nama_rak,
    tingkat: Number(r.tingkat || 1),
    sc_start: String(r.stock_code_min || ''),
    sc_end: String(r.stock_code_max || ''),
    aktif: r.aktif !== false,
    hw_rack: Number(r.pin_slot || 5),
    mapped_count: countsMap.has(r.slot_code) ? countsMap.get(r.slot_code) : null
  }));
}

async function fetchDatabaseMeta() {
  try {
    const r = await sbFetch('/rest/v1/app_meta?key=eq.database_state&select=value');
    if (Array.isArray(r.data) && r.data[0] && r.data[0].value) {
      return r.data[0].value;
    }
  } catch (e) {}
  return {};
}

async function clearTransactionalAndMaterialTables() {
  // Delete in FK-safe order (NEVER touch akun_pengguna or rak_maket!)
  await sbFetch('/rest/v1/riwayat_status?id=gt.0', { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } });
  await sbFetch('/rest/v1/rincian_pengeluaran?id=gt.0', { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } });
  await sbFetch('/rest/v1/pengeluaran?id=gt.0', { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } });
  await sbFetch('/rest/v1/materials?stock_code=not.is.null', { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } });
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return sendJson(res, 200, { ok: true });
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const routeParam = parsedUrl.searchParams.get('__route');
  const path = routeParam
    ? ('/api/' + routeParam.replace(/^\/+|\/+$/g, ''))
    : (parsedUrl.pathname.replace(/\/+$/, '') || '/api');

  try {
    // 1. Health Check
    if (req.method === 'GET' && (path === '/api/health' || path === '/api')) {
      const meta = await fetchDatabaseMeta();
      return sendJson(res, 200, {
        success: true,
        backend: 'vercel-supabase-rest',
        supabase_configured: Boolean(SUPABASE_URL && SERVICE_KEY),
        meta
      });
    }

    // 2. Login Verification against Supabase akun_pengguna
    if (req.method === 'POST' && path === '/api/auth/login') {
      const body = await readBody(req);
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!username || !password) {
        return sendJson(res, 400, { success: false, message: 'Username dan kata sandi wajib diisi.' });
      }

      const r = await sbFetch(`/rest/v1/akun_pengguna?username=eq.${encodeURIComponent(username)}&select=*`);
      const acc = Array.isArray(r.data) ? r.data[0] : null;
      if (!acc || String(acc.password) !== password) {
        return sendJson(res, 401, { success: false, message: 'Username atau kata sandi salah.' });
      }
      if (acc.aktif === false) {
        return sendJson(res, 403, { success: false, message: 'Akun ini sedang dinonaktifkan. Hubungi Inventori Kontrol & Gudang.' });
      }

      return sendJson(res, 200, {
        success: true,
        session: {
          username: acc.username,
          user: acc.username,
          nama: acc.nama || acc.username,
          role: acc.role_code || 'user',
          peran: acc.peran || ROLE_LABELS[acc.role_code] || 'User',
          bidang: acc.bidang || 'Mesin 1',
          loggedInAt: new Date().toISOString()
        }
      });
    }

    // 3. Bootstrap / Data Fetch (Materials SOH>0 + Exact Total Count + Transactions + Rak Maket + Meta)
    if (req.method === 'GET' && path === '/api/data') {
      const [matResult, logs, rakMaket, meta] = await Promise.all([
        fetchAvailableMaterials(),
        fetchTransactionLogs(),
        fetchRakMaketWithCounts(),
        fetchDatabaseMeta()
      ]);

      return sendJson(res, 200, {
        success: true,
        source: 'supabase',
        items: matResult.items,
        total_sku_count: matResult.totalSkus,
        available_sku_count: matResult.availSkus,
        logs: logs,
        rak_maket: rakMaket,
        users: [],
        ir_list: [],
        db_replaced: Boolean(meta.db_replaced !== undefined ? meta.db_replaced : true),
        last_updated_wib: meta.last_updated_wib || ''
      });
    }

    // 4. Take Item / Save Formulir Pengambilan (+ Dual Signature + SOH Deduction in Supabase)
    if (req.method === 'POST' && path === '/api/take-item') {
      const body = await readBody(req);
      const nowWib = getWibNow();
      const tanggal = String(body.tanggalPengambilan || nowWib.isoDate).slice(0, 10);
      const bidang = String(body.userBidang || body.bidang || 'Umum').trim();
      const namaPengambil = String(body.userName || body.nama_pengambil || 'User Teknisi').trim();
      const helperName = String(body.helperName || body.helper_gudang || 'Helper Gudang').trim();
      const recordedBy = String(body.recordedBy || req.headers['x-user-name'] || namaPengambil).trim();
      const userSig = String(body.userSignature || '');
      const helperSig = String(body.helperSignature || '');

      const reqItems = Array.isArray(body.items) && body.items.length > 0
        ? body.items
        : [{
          txCode: body.txCode,
          stockCode: body.stockCode || body.stock_code,
          itemName: body.itemName || body.namaMaterial,
          qtyTaken: body.qtyTaken || body.qty || 1,
          binLoc: body.binLoc || body.binloc || '-',
          unit: body.unit || 'PCS'
        }];

      const baseCode = String(body.txCode || `TX-${Date.now().toString().slice(-6)}`);

      // Validate stock availability in Supabase first
      const resolvedRows = [];
      for (let i = 0; i < reqItems.length; i++) {
        const it = reqItems[i];
        const sc = String(it.stockCode || it.stock_code || '').trim();
        const qty = Math.max(1, parseInt(it.qtyTaken || it.qty || 1, 10));
        const mResp = await sbFetch(`/rest/v1/materials?stock_code=eq.${encodeURIComponent(sc)}&select=*`);
        const mat = Array.isArray(mResp.data) ? mResp.data[0] : null;
        if (!mat) {
          return sendJson(res, 404, { success: false, message: `Material dengan Stock Code ${sc} tidak ditemukan di Supabase.` });
        }
        const curSoh = Number(mat.soh || 0);
        if (curSoh < qty) {
          return sendJson(res, 400, { success: false, message: `Stok ${sc} tidak mencukupi (sisa ${curSoh}, diminta ${qty}).` });
        }
        const itemTxCode = it.txCode || (reqItems.length > 1 ? `${baseCode}-${i + 1}` : baseCode);
        resolvedRows.push({ mat, sc, qty, curSoh, itemTxCode });
      }

      // Insert pengeluaran header
      const pengResp = await sbFetch('/rest/v1/pengeluaran', {
        method: 'POST',
        headers: { 'Prefer': 'return=representation' },
        body: {
          tx_code: baseCode,
          tanggal_pengambilan: tanggal,
          bidang: bidang,
          nama_pengambil: namaPengambil,
          helper_gudang: helperName,
          tanda_tangan: userSig,
          tanda_tangan_helper: helperSig,
          created_by: recordedBy
        }
      });
      const pengRow = Array.isArray(pengResp.data) ? pengResp.data[0] : pengResp.data;
      const pengId = pengRow.id;

      // Insert rincian_pengeluaran, riwayat_status, and deduct SOH in materials
      const createdLogs = [];
      const updatedSohMap = {};
      for (const row of resolvedRows) {
        const newSoh = Math.max(0, row.curSoh - row.qty);
        await sbFetch(`/rest/v1/materials?stock_code=eq.${encodeURIComponent(row.sc)}`, {
          method: 'PATCH',
          headers: { 'Prefer': 'return=minimal' },
          body: { soh: newSoh, updated_at: new Date().toISOString() }
        });
        updatedSohMap[row.sc] = newSoh;

        const rincResp = await sbFetch('/rest/v1/rincian_pengeluaran', {
          method: 'POST',
          headers: { 'Prefer': 'return=representation' },
          body: {
            pengeluaran_id: pengId,
            tx_code: row.itemTxCode,
            stock_code: row.sc,
            nama_material: row.mat.nama_material || 'Material',
            deskripsi: row.mat.deskripsi || '-',
            satuan: row.mat.satuan || 'PCS',
            warehouse: row.mat.warehouse || 'GP03',
            bin_code: row.mat.bin_code || '-',
            jumlah: row.qty,
            status: 'IR belum terbit',
            nomor_ir: '',
            tanggal_ir: ''
          }
        });
        const rincRow = Array.isArray(rincResp.data) ? rincResp.data[0] : rincResp.data;

        await sbFetch('/rest/v1/riwayat_status', {
          method: 'POST',
          headers: { 'Prefer': 'return=minimal' },
          body: {
            rincian_id: rincRow.id,
            petugas: recordedBy,
            status_sebelum: 'Dibuat',
            status_sesudah: 'IR belum terbit',
            waktu: nowWib.displayId
          }
        });

        createdLogs.push({
          id: rincRow.id,
          pengeluaran_id: pengId,
          tx_code: row.itemTxCode,
          stock_code: row.sc,
          new_soh: newSoh
        });
      }

      return sendJson(res, 200, {
        success: true,
        message: 'Transaksi pengeluaran tersimpan permanen di Supabase.',
        pengeluaran_id: pengId,
        created: createdLogs,
        updated_soh: updatedSohMap
      });
    }

    // 5. Administrasi IR — Input Nomor IR (IKG ONLY)
    if (req.method === 'POST' && path === '/api/transactions/input-ir') {
      if (getRole(req) !== 'ikg') {
        return sendJson(res, 403, { success: false, error: 'Forbidden', message: 'Hanya Inventori Kontrol & Gudang yang dapat menginput Nomor IR.' });
      }
      const body = await readBody(req);
      const txCodes = Array.isArray(body.txCodes) ? body.txCodes.filter(Boolean) : [];
      const irNumber = String(body.irNumber || '').trim();
      const nowWib = getWibNow();
      const irDate = String(body.irDate || nowWib.isoDate).slice(0, 10);
      const petugas = String(body.petugas || req.headers['x-user-name'] || 'Admin Inventori & Gudang');

      if (!txCodes.length || !irNumber) {
        return sendJson(res, 400, { success: false, message: 'txCodes dan irNumber wajib diisi.' });
      }

      let updatedCount = 0;
      for (const code of txCodes) {
        const rResp = await sbFetch(`/rest/v1/rincian_pengeluaran?tx_code=eq.${encodeURIComponent(code)}&select=id,status`);
        const rinc = Array.isArray(rResp.data) ? rResp.data[0] : null;
        if (!rinc) continue;

        await sbFetch(`/rest/v1/rincian_pengeluaran?id=eq.${rinc.id}`, {
          method: 'PATCH',
          headers: { 'Prefer': 'return=minimal' },
          body: {
            nomor_ir: irNumber,
            tanggal_ir: irDate,
            status: 'IR terbit, Issue belum selesai',
            updated_at: new Date().toISOString()
          }
        });

        await sbFetch('/rest/v1/riwayat_status', {
          method: 'POST',
          headers: { 'Prefer': 'return=minimal' },
          body: {
            rincian_id: rinc.id,
            petugas: petugas,
            status_sebelum: rinc.status || 'IR belum terbit',
            status_sesudah: 'IR terbit, Issue belum selesai',
            waktu: nowWib.displayId
          }
        });
        updatedCount++;
      }

      return sendJson(res, 200, { success: true, updated: updatedCount, ir_number: irNumber, ir_date: irDate });
    }

    // 6. Administrasi IR — Konfirmasi Issue Selesai -> Closed (IKG ONLY)
    if (req.method === 'POST' && path === '/api/transactions/confirm-issue') {
      if (getRole(req) !== 'ikg') {
        return sendJson(res, 403, { success: false, error: 'Forbidden', message: 'Hanya Inventori Kontrol & Gudang yang dapat mengonfirmasi Issue selesai.' });
      }
      const body = await readBody(req);
      const txCodes = Array.isArray(body.txCodes) ? body.txCodes.filter(Boolean) : [];
      const petugas = String(body.petugas || req.headers['x-user-name'] || 'Admin Inventori & Gudang');
      const nowWib = getWibNow();

      let updatedCount = 0;
      for (const code of txCodes) {
        const rResp = await sbFetch(`/rest/v1/rincian_pengeluaran?tx_code=eq.${encodeURIComponent(code)}&select=id,status`);
        const rinc = Array.isArray(rResp.data) ? rResp.data[0] : null;
        if (!rinc) continue;

        await sbFetch(`/rest/v1/rincian_pengeluaran?id=eq.${rinc.id}`, {
          method: 'PATCH',
          headers: { 'Prefer': 'return=minimal' },
          body: {
            status: 'Closed',
            updated_at: new Date().toISOString()
          }
        });

        await sbFetch('/rest/v1/riwayat_status', {
          method: 'POST',
          headers: { 'Prefer': 'return=minimal' },
          body: {
            rincian_id: rinc.id,
            petugas: petugas,
            status_sebelum: rinc.status || 'IR terbit, Issue belum selesai',
            status_sesudah: 'Closed',
            waktu: nowWib.displayId
          }
        });
        updatedCount++;
      }

      return sendJson(res, 200, { success: true, updated: updatedCount });
    }

    // 7. Rak Maket (GET / POST)
    if (req.method === 'GET' && path === '/api/rak-maket') {
      const slots = await fetchRakMaketWithCounts();
      return sendJson(res, 200, { success: true, slots });
    }

    if (req.method === 'POST' && path === '/api/rak-maket') {
      if (getRole(req) !== 'ikg') {
        return sendJson(res, 403, { success: false, error: 'Forbidden', message: 'Hanya Inventori Kontrol & Gudang yang dapat menyimpan Rak Maket.' });
      }
      const body = await readBody(req);
      const slots = Array.isArray(body.slots) ? body.slots : [];
      if (slots.length === 0) {
        return sendJson(res, 400, { success: false, message: 'Daftar slot Rak Maket tidak boleh kosong.' });
      }

      const upsertRows = slots.map(s => ({
        slot_code: String(s.id || s.slot_code),
        nama_rak: String(s.rak || s.nama_rak || 'Rak A'),
        tingkat: Number(s.tingkat || 1),
        stock_code_min: String(s.sc_start ?? s.stock_code_min ?? '1').trim(),
        stock_code_max: String(s.sc_end ?? s.stock_code_max ?? '999999').trim(),
        aktif: s.aktif !== false,
        pin_slot: Number(s.hw_rack || s.pin_slot || 5),
        updated_at: new Date().toISOString()
      }));

      await sbFetch('/rest/v1/rak_maket?on_conflict=slot_code', {
        method: 'POST',
        headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
        body: upsertRows
      });

      const refreshed = await fetchRakMaketWithCounts();
      return sendJson(res, 200, { success: true, count: refreshed.length, slots: refreshed });
    }

    // 8. Manajemen Akun (STRICT IKG ONLY — 403 for Rendal & User)
    if (req.method === 'GET' && path === '/api/accounts') {
      if (getRole(req) !== 'ikg') {
        return sendJson(res, 403, {
          success: false,
          error: 'Forbidden',
          message: 'Akses ditolak (403): Manajemen Akun hanya untuk peran Inventori Kontrol & Gudang.'
        });
      }
      const r = await sbFetch('/rest/v1/akun_pengguna?select=*&order=id.asc');
      const accounts = (Array.isArray(r.data) ? r.data : []).map(a => ({
        id: a.id,
        username: a.username,
        password: a.password,
        nama: a.nama,
        role: a.role_code,
        peran: a.peran,
        bidang: a.bidang,
        active: a.aktif !== false
      }));
      return sendJson(res, 200, { success: true, count: accounts.length, accounts });
    }

    if (req.method === 'POST' && path === '/api/accounts') {
      if (getRole(req) !== 'ikg') {
        return sendJson(res, 403, {
          success: false,
          error: 'Forbidden',
          message: 'Akses ditolak (403): Pengelolaan akun hanya untuk peran Inventori Kontrol & Gudang.'
        });
      }
      const body = await readBody(req);
      const list = Array.isArray(body.accounts) ? body.accounts : null;
      if (!list || list.length === 0) {
        return sendJson(res, 400, { success: false, message: 'Format daftar akun tidak valid.' });
      }

      const upsertRows = list
        .filter(a => a && String(a.username || '').trim())
        .map(a => {
          const rc = String(a.role || a.role_code || 'user').trim().toLowerCase();
          return {
            nama: String(a.nama || a.username).trim(),
            username: String(a.username).trim().toLowerCase(),
            password: String(a.password || 'admin123'),
            peran: ROLE_LABELS[rc] || String(a.peran || 'User'),
            role_code: rc,
            bidang: String(a.bidang || 'Mesin 1').trim(),
            aktif: a.active !== false,
            updated_at: new Date().toISOString()
          };
        });

      await sbFetch('/rest/v1/akun_pengguna?on_conflict=username', {
        method: 'POST',
        headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
        body: upsertRows
      });

      return sendJson(res, 200, { success: true, count: upsertRows.length, message: 'Daftar akun berhasil disimpan di Supabase.' });
    }

    // 9. ROP Guard Endpoint (ONLY IKG & RENDAL — 403 for User)
    if (req.method === 'GET' && path === '/api/rop') {
      const role = getRole(req);
      if (role !== 'ikg' && role !== 'rendal') {
        return sendJson(res, 403, {
          success: false,
          error: 'Forbidden',
          message: 'Akses ditolak (403): Halaman ROP hanya untuk peran Inventori Kontrol & Gudang atau Rendal.'
        });
      }
      return sendJson(res, 200, { success: true, role });
    }

    // 10. Upload Database Baru — CHUNKED FULL RESET & REPLACE (Safe for Vercel 4.5MB / 10s limits)
    if (req.method === 'POST' && path === '/api/upload-database/reset') {
      if (getRole(req) !== 'ikg') {
        return sendJson(res, 403, { success: false, error: 'Forbidden', message: 'Akses ditolak (403): Upload Database Baru hanya untuk Inventori Kontrol & Gudang.' });
      }
      const body = await readBody(req);
      const expected = Number(body.expected_count || 0);
      if (!expected || expected < 1) {
        return sendJson(res, 400, { success: false, message: 'Validasi gagal: jumlah SKU baru harus >= 1.' });
      }
      await clearTransactionalAndMaterialTables();
      return sendJson(res, 200, { success: true, reset: true });
    }

    if (req.method === 'POST' && path === '/api/upload-database/batch') {
      if (getRole(req) !== 'ikg') {
        return sendJson(res, 403, { success: false, error: 'Forbidden', message: 'Akses ditolak (403).' });
      }
      const body = await readBody(req);
      const rawItems = Array.isArray(body.items) ? body.items : [];
      const rows = rawItems.map(normalizeMaterialForSupabase).filter(Boolean);
      if (rows.length === 0) {
        return sendJson(res, 400, { success: false, message: 'Batch kosong atau tidak memiliki Stock Code valid.' });
      }
      await sbFetch('/rest/v1/materials?on_conflict=stock_code', {
        method: 'POST',
        headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
        body: rows
      });
      return sendJson(res, 200, { success: true, inserted: rows.length });
    }

    if (req.method === 'POST' && path === '/api/upload-database/finalize') {
      if (getRole(req) !== 'ikg') {
        return sendJson(res, 403, { success: false, error: 'Forbidden', message: 'Akses ditolak (403).' });
      }
      const body = await readBody(req);
      const nowWib = getWibNow();
      const [totalResp, availResp, rakMaket] = await Promise.all([
        sbFetch('/rest/v1/materials?select=stock_code', { headers: { 'Range': '0-0', 'Prefer': 'count=exact' } }),
        sbFetch('/rest/v1/materials?select=stock_code&soh=gt.0', { headers: { 'Range': '0-0', 'Prefer': 'count=exact' } }),
        fetchRakMaketWithCounts()
      ]);
      const totalSkus = parseTotalFromContentRange(totalResp.headers.get('content-range'));
      const availSkus = parseTotalFromContentRange(availResp.headers.get('content-range'));

      await sbFetch('/rest/v1/app_meta?on_conflict=key', {
        method: 'POST',
        headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
        body: [{
          key: 'database_state',
          value: {
            db_replaced: true,
            total_skus: totalSkus,
            available_skus: availSkus,
            last_updated_iso: nowWib.isoFull,
            last_updated_wib: nowWib.wibLabel,
            source: String(body.filename || 'Uploaded Database')
          },
          updated_at: new Date().toISOString()
        }]
      });

      return sendJson(res, 200, {
        success: true,
        count: totalSkus,
        available_count: availSkus,
        transactions_cleared: true,
        last_updated_wib: nowWib.wibLabel,
        rak_maket: rakMaket
      });
    }

    // Single-call Upload Database Baru (for small files <= 2000 rows or direct API tests)
    if (req.method === 'POST' && path === '/api/upload-database') {
      if (getRole(req) !== 'ikg') {
        return sendJson(res, 403, { success: false, error: 'Forbidden', message: 'Akses ditolak (403): Fitur Upload Database Baru hanya untuk peran Inventori Kontrol & Gudang.' });
      }
      const body = await readBody(req);
      const rawItems = Array.isArray(body.items) ? body.items : [];
      const rows = rawItems.map(normalizeMaterialForSupabase).filter(Boolean);
      if (rows.length === 0) {
        return sendJson(res, 400, { success: false, message: 'Validasi gagal: file database kosong atau tidak memiliki Stock Code valid.' });
      }
      await clearTransactionalAndMaterialTables();
      for (let i = 0; i < rows.length; i += 500) {
        await sbFetch('/rest/v1/materials?on_conflict=stock_code', {
          method: 'POST',
          headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
          body: rows.slice(i, i + 500)
        });
      }
      const nowWib = getWibNow();
      const availSkus = rows.filter(r => r.soh > 0).length;
      await sbFetch('/rest/v1/app_meta?on_conflict=key', {
        method: 'POST',
        headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
        body: [{
          key: 'database_state',
          value: {
            db_replaced: true,
            total_skus: rows.length,
            available_skus: availSkus,
            last_updated_iso: nowWib.isoFull,
            last_updated_wib: nowWib.wibLabel,
            source: String(body.filename || 'Uploaded Database')
          },
          updated_at: new Date().toISOString()
        }]
      });
      const rakMaket = await fetchRakMaketWithCounts();
      return sendJson(res, 200, {
        success: true,
        count: rows.length,
        available_count: availSkus,
        transactions_cleared: true,
        last_updated_wib: nowWib.wibLabel,
        rak_maket: rakMaket
      });
    }

    // 11. Reset Logs (IKG ONLY)
    if (req.method === 'POST' && path === '/api/reset-logs') {
      if (getRole(req) !== 'ikg') {
        return sendJson(res, 403, { success: false, error: 'Forbidden' });
      }
      await sbFetch('/rest/v1/riwayat_status?id=gt.0', { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } });
      await sbFetch('/rest/v1/rincian_pengeluaran?id=gt.0', { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } });
      await sbFetch('/rest/v1/pengeluaran?id=gt.0', { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } });
      return sendJson(res, 200, { success: true, message: 'Seluruh riwayat pengeluaran berhasil direset di Supabase.' });
    }

    // 12. Pick-to-Light Cloud Graceful Fallback (Hardware COM7 handled via localhost:8090 / ntfy.sh Cloud Relay)
    if (path.startsWith('/api/pick-to-light/')) {
      return sendJson(res, 200, {
        success: true,
        cloudMode: true,
        active: path.endsWith('/trigger'),
        has_active: path.endsWith('/trigger'),
        active_lights: [],
        message: 'Cloud mode aktif (sinyal hardware diteruskan melalui Cloud Relay / USB Serial Bridge lokal).'
      });
    }

    return sendJson(res, 404, { success: false, error: 'Not Found', path });
  } catch (err) {
    console.error('[API ERROR]', path, err);
    return sendJson(res, err.status || 500, {
      success: false,
      error: err.message || 'Internal Server Error'
    });
  }
};
