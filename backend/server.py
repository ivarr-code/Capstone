import os
import sys
import json
import time
import math
import re
import urllib.parse
import urllib.request
import urllib.error
import queue
from concurrent.futures import ThreadPoolExecutor
from http.server import HTTPServer, ThreadingHTTPServer, BaseHTTPRequestHandler
from datetime import datetime, timezone, timedelta

try:
    sys.stdout.reconfigure(line_buffering=True)
except Exception:
    pass

HOST = '0.0.0.0'
PORT = 8090

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND_DIR = os.path.join(BASE_DIR, 'frontend')
DATABASE_DIR = os.path.join(BASE_DIR, 'database')

ITEMS_FILE = os.path.join(DATABASE_DIR, 'sample_items.json')
SHARED_DB_FILE = os.path.join(DATABASE_DIR, 'shared_db.json')
RAK_MAKET_FILE = os.path.join(DATABASE_DIR, 'rak_maket.json')

# ======================================================================================
# SUPABASE CLOUD PERSISTENCE CLIENT (PostgREST HTTPS — Reads .env automatically)
# ======================================================================================
def _load_dotenv_file(env_path):
    if not os.path.exists(env_path):
        return
    try:
        with open(env_path, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith('#') or '=' not in line:
                    continue
                k, v = line.split('=', 1)
                k = k.strip()
                v = v.strip().strip('"').strip("'")
                if k and k not in os.environ:
                    os.environ[k] = v
    except Exception as e:
        print(f"[ENV] Notice reading .env: {e}")

_load_dotenv_file(os.path.join(BASE_DIR, '.env'))

SUPABASE_URL = os.environ.get('SUPABASE_URL', '').rstrip('/')
SUPABASE_SERVICE_ROLE_KEY = os.environ.get('SUPABASE_SERVICE_ROLE_KEY', '')
SUPABASE_ENABLED = bool(SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)

ROLE_LABELS_MAP = {
    'ikg': 'Inventori Kontrol & Gudang',
    'rendal': 'Rendal',
    'user': 'User'
}

def sb_request(path, method='GET', body=None, extra_headers=None, timeout=25):
    url = f"{SUPABASE_URL}{path}"
    headers = {
        'apikey': SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': f'Bearer {SUPABASE_SERVICE_ROLE_KEY}',
        'Content-Type': 'application/json',
    }
    if extra_headers:
        headers.update(extra_headers)
    data = json.dumps(body).encode('utf-8') if body is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode('utf-8')
            parsed = json.loads(raw) if raw.strip() else None
            return resp.status, parsed, {k.lower(): v for k, v in resp.headers.items()}
    except urllib.error.HTTPError as e:
        err_txt = e.read().decode('utf-8', errors='ignore')
        raise RuntimeError(f"Supabase {method} {path} failed ({e.code}): {err_txt}")

def sb_parse_total(headers_dict):
    cr = headers_dict.get('content-range', '')
    if '/' not in cr:
        return 0
    try:
        return int(cr.split('/')[-1])
    except Exception:
        return 0

def _wib_now():
    dt = datetime.now(timezone(timedelta(hours=7)))
    return {
        'wib_label': dt.strftime('%H.%M WIB'),
        'iso_date': dt.strftime('%Y-%m-%d'),
        'iso_full': dt.isoformat(),
        'display_id': dt.strftime('%d/%m/%Y, %H.%M.%S'),
    }

def _hash_sc(s):
    h = 2166136261
    for ch in str(s or '0'):
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h

def _compute_rop(sc, soh):
    soh = max(0, int(round(float(soh or 0))))
    if soh <= 0:
        return 0
    h = _hash_sc(sc)
    bucket = h % 100
    if bucket < 60:
        if soh <= 1:
            return 0
        ratio = 0.35 + ((h % 35) / 100.0)
        return max(1, min(soh - 1, math.floor(soh * ratio)))
    if bucket < 80:
        return soh
    extra = max(1, math.ceil(soh * (0.25 + ((h % 30) / 100.0))))
    return soh + extra

def _sb_map_material(row, idx):
    soh = int(round(float(row.get('soh') or 0)))
    wh = row.get('warehouse') or row.get('unit_gudang') or 'GP03'
    bid = row.get('bidang') or 'Umum'
    return {
        'id': idx + 1,
        'stock_code': row.get('stock_code'),
        'name': row.get('nama_material') or 'Material Item',
        'brand': row.get('brand') or '-',
        'part_no': row.get('part_no') or '-',
        'description': row.get('deskripsi') or '-',
        'kondisi': row.get('kondisi') or 'Baik',
        'soh': soh,
        'unit': row.get('satuan') or 'PCS',
        'binloc': row.get('bin_code') or 'NO_BIN',
        'warehouse_unit': wh,
        'unit_kerja': wh,
        'bidang': bid,
        'category': bid,
        'rop': int(round(float(row.get('rop') if row.get('rop') is not None else _compute_rop(row.get('stock_code'), soh)))),
    }

def _sb_normalize_material(it):
    if not isinstance(it, dict):
        return None
    sc = str(it.get('stock_code') or it.get('Stock Code') or '').strip()
    if not sc:
        return None
    soh = max(0, int(round(float(it.get('soh') or it.get('Stok SOH') or 0))))
    wh = str(it.get('warehouse') or it.get('warehouse_unit') or it.get('unit_kerja') or it.get('Gudang') or 'GP03').strip()[:50]
    raw_rop = it.get('rop')
    rop = max(0, int(round(float(raw_rop)))) if (raw_rop is not None and raw_rop != '') else _compute_rop(sc, soh)
    return {
        'stock_code': sc,
        'nama_material': str(it.get('nama_material') or it.get('name') or it.get('Nama Material') or 'Material Item').strip()[:255],
        'deskripsi': str(it.get('deskripsi') or it.get('description') or it.get('Deskripsi') or '-').strip(),
        'brand': str(it.get('brand') or it.get('Mnemonic') or '-').strip()[:100],
        'part_no': str(it.get('part_no') or it.get('Part No') or '-').strip()[:100],
        'satuan': (str(it.get('satuan') or it.get('unit') or it.get('Satuan') or 'PCS').strip().upper() or 'PCS')[:30],
        'warehouse': wh,
        'bin_code': str(it.get('bin_code') or it.get('binloc') or it.get('Lokasi Rak') or 'NO_BIN').strip()[:100],
        'soh': soh,
        'bidang': str(it.get('bidang') or it.get('Bidang') or it.get('category') or 'Umum').strip()[:120],
        'kondisi': str(it.get('kondisi') or it.get('Kondisi') or 'Baik').strip()[:50],
        'unit_gudang': wh,
        'rop': rop,
        'updated_at': datetime.now(timezone.utc).isoformat(),
    }

def sb_fetch_available_materials():
    cols = 'stock_code,nama_material,deskripsi,brand,part_no,satuan,warehouse,bin_code,soh,bidang,kondisi,unit_gudang,rop'
    _, _, h_tot = sb_request('/rest/v1/materials?select=stock_code', extra_headers={'Range': '0-0', 'Prefer': 'count=exact'})
    _, _, h_avail = sb_request('/rest/v1/materials?select=stock_code&soh=gt.0', extra_headers={'Range': '0-0', 'Prefer': 'count=exact'})
    total_skus = sb_parse_total(h_tot)
    avail_skus = sb_parse_total(h_avail)
    page_size = 1000
    pages = math.ceil(avail_skus / page_size) if avail_skus > 0 else 0

    def _fetch_page(p_idx):
        s = p_idx * page_size
        e = s + page_size - 1
        _, rows, _ = sb_request(f'/rest/v1/materials?select={cols}&soh=gt.0&order=stock_code.asc', extra_headers={'Range': f'{s}-{e}'})
        return rows if isinstance(rows, list) else []

    flat = []
    if pages > 0:
        with ThreadPoolExecutor(max_workers=min(6, pages)) as ex:
            for chunk in ex.map(_fetch_page, range(pages)):
                flat.extend(chunk)
    return total_skus, avail_skus, [_sb_map_material(r, i) for i, r in enumerate(flat)]

def sb_fetch_transaction_logs():
    _, peng_rows, _ = sb_request('/rest/v1/pengeluaran?select=*&order=id.desc')
    _, rinc_rows, _ = sb_request('/rest/v1/rincian_pengeluaran?select=*&order=id.desc')
    _, riw_rows, _ = sb_request('/rest/v1/riwayat_status?select=*&order=id.asc')

    peng_map = {p['id']: p for p in (peng_rows or [])}
    riw_map = {}
    for rw in (riw_rows or []):
        riw_map.setdefault(rw['rincian_id'], []).append({
            'status_sebelum': rw.get('status_sebelum'),
            'status_sesudah': rw.get('status_sesudah'),
            'waktu': rw.get('waktu'),
            'petugas': rw.get('petugas'),
        })

    out = []
    for rc in (rinc_rows or []):
        p = peng_map.get(rc.get('pengeluaran_id'), {})
        tgl_str = str(p.get('tanggal_pengambilan') or '')[:10]
        created_iso = f"{tgl_str}T08:00:00+07:00" if tgl_str else (p.get('created_at') or _wib_now()['iso_full'])
        disp = _wib_now()['display_id']
        if tgl_str:
            parts = tgl_str.split('-')
            if len(parts) == 3:
                disp = f"{parts[2]}/{parts[1]}/{parts[0]}"
        hist = riw_map.get(rc['id']) or [{
            'status_sebelum': 'Dibuat',
            'status_sesudah': rc.get('status') or 'IR belum terbit',
            'waktu': disp,
            'petugas': p.get('created_by') or p.get('nama_pengambil') or 'Petugas Gudang'
        }]
        out.append({
            'id': rc['id'],
            'pengeluaran_id': rc.get('pengeluaran_id'),
            'tx_code': rc.get('tx_code'),
            'kodeTx': rc.get('tx_code'),
            'created_iso': created_iso,
            'date': disp,
            'waktu': disp,
            'stock_code': rc.get('stock_code'),
            'stockCode': rc.get('stock_code'),
            'item_name': rc.get('nama_material') or rc.get('deskripsi') or 'Material',
            'namaMaterial': rc.get('nama_material') or rc.get('deskripsi') or 'Material',
            'description': rc.get('deskripsi') or '-',
            'qty': int(round(float(rc.get('jumlah') or 0))),
            'jumlah': int(round(float(rc.get('jumlah') or 0))),
            'unit': rc.get('satuan') or 'PCS',
            'user_name': p.get('nama_pengambil') or 'User Teknisi',
            'teknisi': p.get('nama_pengambil') or 'User Teknisi',
            'recorded_by': p.get('created_by') or p.get('nama_pengambil') or 'Petugas Gudang',
            'helper_name': p.get('helper_gudang') or 'Helper Gudang',
            'helper': p.get('helper_gudang') or 'Helper Gudang',
            'bidang': p.get('bidang') or 'Umum',
            'bidangKerja': p.get('bidang') or 'Umum',
            'binloc': rc.get('bin_code') or '-',
            'warehouse_unit': rc.get('warehouse') or 'GP03',
            'status': rc.get('status') or 'IR belum terbit',
            'jenis': rc.get('status') or 'IR belum terbit',
            'ir_number': rc.get('nomor_ir') or '',
            'ir_date': rc.get('tanggal_ir') or '',
            'user_signature': p.get('tanda_tangan') or '',
            'helper_signature': p.get('tanda_tangan_helper') or '',
            'status_history': hist,
        })
    return out

def sb_fetch_rak_maket():
    _, rows, _ = sb_request('/rest/v1/rak_maket?select=*&order=id.asc')
    counts_map = {}
    try:
        _, rpc_rows, _ = sb_request('/rest/v1/rpc/get_rak_maket_mapped_counts', method='POST', body={})
        for c in (rpc_rows or []):
            counts_map[c['slot_code']] = int(c.get('mapped_count') or 0)
    except Exception:
        pass
    return [{
        'id': r.get('slot_code'),
        'rak': r.get('nama_rak'),
        'tingkat': int(r.get('tingkat') or 1),
        'sc_start': str(r.get('stock_code_min') or ''),
        'sc_end': str(r.get('stock_code_max') or ''),
        'aktif': r.get('aktif') is not False,
        'hw_rack': int(r.get('pin_slot') or 5),
        'mapped_count': counts_map.get(r.get('slot_code')),
    } for r in (rows or [])]

def sb_fetch_meta():
    try:
        _, rows, _ = sb_request('/rest/v1/app_meta?key=eq.database_state&select=value')
        if isinstance(rows, list) and rows and isinstance(rows[0].get('value'), dict):
            return rows[0]['value']
    except Exception:
        pass
    return {}

def sb_clear_all_transactions_and_materials():
    sb_request('/rest/v1/riwayat_status?id=gt.0', method='DELETE', extra_headers={'Prefer': 'return=minimal'})
    sb_request('/rest/v1/rincian_pengeluaran?id=gt.0', method='DELETE', extra_headers={'Prefer': 'return=minimal'})
    sb_request('/rest/v1/pengeluaran?id=gt.0', method='DELETE', extra_headers={'Prefer': 'return=minimal'})
    sb_request('/rest/v1/materials?stock_code=not.is.null', method='DELETE', extra_headers={'Prefer': 'return=minimal'})

# 5 Hardware Racks Focus on ESP32 30-pin:
# Rak 5: LED 25 | Buzzer 26
# Rak 6: LED 33 | Buzzer 27
# Rak 7: LED 32 | Buzzer 14
# Rak 8: LED 16 | Buzzer 18
# Rak 9: LED 17 | Buzzer 19
RACK_HARDWARE = {
    5: {"lamp_number": 5, "led_pin": 25, "buzzer_pin": 26, "slot": "Slot 05", "rack_name": "Rak 05"},
    6: {"lamp_number": 6, "led_pin": 33, "buzzer_pin": 27, "slot": "Slot 06", "rack_name": "Rak 06"},
    7: {"lamp_number": 7, "led_pin": 32, "buzzer_pin": 14, "slot": "Slot 07", "rack_name": "Rak 07"},
    8: {"lamp_number": 8, "led_pin": 16, "buzzer_pin": 18, "slot": "Slot 08", "rack_name": "Rak 08"},
    9: {"lamp_number": 9, "led_pin": 17, "buzzer_pin": 19, "slot": "Slot 09", "rack_name": "Rak 09"},
}
GPIO_PINS = [25, 33, 32, 16, 17]

# In-memory Pick-to-Light Multi-Active State
ACTIVE_PICK_LIGHTS = []

PALETTE = [
    {"name": "Cyan Biru", "hex": "#00d2ff", "rgb": [0, 210, 255]},
    {"name": "Hijau Neon", "hex": "#10dc60", "rgb": [16, 220, 96]},
    {"name": "Kuning Oranye", "hex": "#ffaa00", "rgb": [255, 170, 0]},
    {"name": "Ungu Magenta", "hex": "#da36ff", "rgb": [218, 54, 255]},
    {"name": "Merah Terang", "hex": "#ff2d55", "rgb": [255, 45, 85]}
]

# ======================================================================================
# SINGLE-WORKER PERSISTENT USB SERIAL BRIDGE (COM7 & ZERO-DEADLOCK QUEUE)
# ======================================================================================
import threading

SERIAL_CONN = None
SERIAL_PORT_NAME = None
SERIAL_CMD_QUEUE = queue.Queue()
SERIAL_WORKER_THREAD = None
SERVER_START_TIME = time.time()
PROCESSED_TX_CODES = set()

def find_esp32_port():
    try:
        import serial.tools.list_ports
        ports = list(serial.tools.list_ports.comports())
        for p in ports:
            desc = (p.description or '').upper()
            hwid = (p.hwid or '').upper()
            if 'CP210' in desc or 'CH340' in desc or 'UART' in desc or '10C4:EA60' in hwid or '1A86:7523' in hwid or 'USB SERIAL' in desc:
                return p.device
        for p in ports:
            if p.device.upper() == 'COM7':
                return 'COM7'
        if ports:
            return ports[0].device
    except Exception as e:
        print(f"[Serial Bridge] Port scan error: {e}")
    return None

def _serial_worker_loop():
    """
    Dedicated single-worker thread that exclusively owns the serial handle.
    Eliminates all concurrent ReadFile/WriteFile deadlocks on Windows CP210x driver.
    Dynamically auto-detects and auto-reconnects when USB is plugged in.
    """
    global SERIAL_CONN, SERIAL_PORT_NAME
    import serial
    
    last_wait_log = 0
    while True:
        try:
            if not SERIAL_CONN or not SERIAL_CONN.is_open:
                port = find_esp32_port()
                if not port:
                    now = time.time()
                    if now - last_wait_log > 10:
                        print("[Serial Worker] Menunggu kabel USB ESP32 dicolokkan ke laptop...", flush=True)
                        last_wait_log = now
                    SERIAL_PORT_NAME = None
                    time.sleep(2.0)
                    continue

                SERIAL_PORT_NAME = port
                try:
                    # Set DTR=False & RTS=False BEFORE open() to prevent ESP32 auto-reset on Windows CP210x
                    ser = serial.Serial()
                    ser.port = port
                    ser.baudrate = 115200
                    ser.timeout = 0.25
                    ser.dsrdtr = False
                    ser.rtscts = False
                    ser.dtr = False
                    ser.rts = False
                    ser.open()
                    SERIAL_CONN = ser
                    time.sleep(0.35)
                    SERIAL_CONN.reset_input_buffer()
                    SERIAL_CONN.reset_output_buffer()

                    # Verify ESP32 readiness with PING -> [ESP32_ACK] PONG (retry once if board was still booting)
                    pong_ack = ""
                    for attempt in range(2):
                        SERIAL_CONN.write(b"PING\n")
                        SERIAL_CONN.flush()
                        t_ping = time.time()
                        while time.time() - t_ping < 0.6:
                            line = SERIAL_CONN.readline().decode('utf-8', errors='ignore').strip()
                            if line:
                                pong_ack = line
                                if "[ESP32_ACK]" in line:
                                    break
                        if "[ESP32_ACK]" in pong_ack:
                            break
                        time.sleep(1.2)
                        SERIAL_CONN.reset_input_buffer()

                    print(f"[Serial Worker] Port {port} BERHASIL TERHUBUNG! ESP32 5-Rak siap melayani antrian.", flush=True)
                    if pong_ack:
                        print(f"[Serial Worker Startup ACK] {pong_ack}", flush=True)
                except Exception as ce:
                    now = time.time()
                    if now - last_wait_log > 10:
                        print(f"[Serial Worker Warning] Port {port} belum siap: {ce}", flush=True)
                        last_wait_log = now
                    time.sleep(2.0)
                    continue

            try:
                cmd = SERIAL_CMD_QUEUE.get(timeout=0.5)
            except queue.Empty:
                if SERIAL_CONN and SERIAL_CONN.is_open and SERIAL_CONN.in_waiting > 0:
                    line = SERIAL_CONN.readline().decode('utf-8', errors='ignore').strip()
                    if line:
                        print(f"[ESP32 >> PC (Idle)] {line}")
                continue

            if cmd is None:
                break

            clean_cmd = str(cmd).strip()
            if not clean_cmd:
                SERIAL_CMD_QUEUE.task_done()
                continue

            try:
                ack_received = False
                for attempt in range(2):
                    SERIAL_CONN.reset_input_buffer()
                    cmd_bytes = (clean_cmd + '\n').encode('utf-8')
                    SERIAL_CONN.write(cmd_bytes)
                    SERIAL_CONN.flush()
                    print(f"[PC >> ESP32 {SERIAL_PORT_NAME}] Terkirim: {clean_cmd}" + (" (retry)" if attempt > 0 else ""), flush=True)

                    t_start = time.time()
                    while time.time() - t_start < 0.6:
                        raw_ack = SERIAL_CONN.readline()
                        if raw_ack:
                            ack_str = raw_ack.decode('utf-8', errors='ignore').strip()
                            if ack_str:
                                print(f"[ESP32 >> PC] {ack_str}", flush=True)
                                if "[ESP32_ACK]" in ack_str:
                                    ack_received = True
                                    break
                        time.sleep(0.01)
                    if ack_received:
                        break
                    time.sleep(0.15)

                if not ack_received:
                    print(f"[Serial Worker WARNING] Tidak ada [ESP32_ACK] untuk: {clean_cmd}", flush=True)
            except Exception as we:
                print(f"[Serial Worker ERROR] Gagal mengirim {clean_cmd}: {we}")
                try:
                    if SERIAL_CONN:
                        SERIAL_CONN.close()
                except Exception:
                    pass
                SERIAL_CONN = None
            finally:
                SERIAL_CMD_QUEUE.task_done()

        except Exception as e:
            print(f"[Serial Worker Exception] {e}")
            time.sleep(0.5)

def init_serial_bridge():
    global SERIAL_WORKER_THREAD
    SERIAL_WORKER_THREAD = threading.Thread(target=_serial_worker_loop, daemon=True)
    SERIAL_WORKER_THREAD.start()

def send_serial_command(cmd: str):
    if cmd:
        SERIAL_CMD_QUEUE.put(cmd)
        return True
    return False

def close_serial_bridge():
    global SERIAL_CONN
    try:
        send_serial_command("OFF")
        time.sleep(0.1)
        SERIAL_CMD_QUEUE.put(None)
        if SERIAL_CONN and SERIAL_CONN.is_open:
            SERIAL_CONN.close()
            print("[Serial Bridge] Port serial ditutup.")
    except Exception:
        pass

# ======================================================================================
# UNIVERSAL CLOUD RELAY BRIDGE (VERCEL LINK TO LOCAL HARDWARE WITH REPLAY FILTER)
# ======================================================================================
CLOUD_RELAY_TOPIC = "https://ntfy.sh/capstone_ptl_pzan_8090_v1"
CLOUD_RELAY_STREAM_URL = f"{CLOUD_RELAY_TOPIC}/json?since=now"

def init_cloud_relay_bridge():
    t = threading.Thread(target=_cloud_relay_listener_loop, daemon=True)
    t.start()

def _cloud_relay_listener_loop():
    print(f"[Cloud Relay Bridge] Subscriber aktif mendengarkan sinyal cloud dari Vercel ({CLOUD_RELAY_TOPIC})...")
    while True:
        try:
            req = urllib.request.Request(
                CLOUD_RELAY_STREAM_URL,
                headers={"User-Agent": "Capstone-PTL-Bridge/1.0"}
            )
            with urllib.request.urlopen(req, timeout=90) as resp:
                for raw_line in resp:
                    if not raw_line:
                        continue
                    line = raw_line.decode('utf-8', errors='ignore').strip()
                    if not line:
                        continue
                    try:
                        event_data = json.loads(line)
                        if event_data.get("event") == "message":
                            msg_time = event_data.get("time", 0)
                            if msg_time > 0 and msg_time < (SERVER_START_TIME - 3):
                                continue
                            raw_msg = event_data.get("message", "")
                            _handle_cloud_relay_message(raw_msg)
                    except Exception:
                        pass
        except Exception:
            time.sleep(2)

def _handle_cloud_relay_message(raw_msg):
    global ACTIVE_PICK_LIGHTS, PROCESSED_TX_CODES
    try:
        if isinstance(raw_msg, str):
            payload = json.loads(raw_msg)
        elif isinstance(raw_msg, dict):
            payload = raw_msg
        else:
            return
    except Exception:
        return

    action = str(payload.get("action", "")).upper()
    if not action:
        return

    tx_code = payload.get("txCode") or payload.get("tx_code") or f"TX-CLOUD-{int(time.time()*1000)%1000000}"
    binloc = payload.get("binloc") or payload.get("binLoc") or "-"
    stock_code = payload.get("stockCode") or payload.get("stock_code") or "-"
    nama_material = payload.get("namaMaterial") or payload.get("name") or "Material Gudang"
    qty = payload.get("qty") or payload.get("jumlah") or 1

    if action == "TRIGGER":
        if tx_code in PROCESSED_TX_CODES:
            print(f"[Cloud Relay REPLAY-IGNORED] Transaksi {tx_code} sudah pernah diproses.")
            return
        PROCESSED_TX_CODES.add(tx_code)
        if len(PROCESSED_TX_CODES) > 500:
            PROCESSED_TX_CODES.clear()

        slot_param = payload.get("slot") or payload.get("lamp") or payload.get("lampNumber")
        if slot_param is not None:
            try:
                s_num = int(slot_param)
                lamp_num = s_num if s_num in (5, 6, 7, 8, 9) else (5 + ((s_num - 1) % 5))
                hw = RACK_HARDWARE[lamp_num]
                led_idx = lamp_num - 1
                gpio_val = hw["led_pin"]
                buzzer_val = hw["buzzer_pin"]
                coord = {
                    "zone": f"Gudang Utama - Rak {lamp_num:02d}",
                    "rack": payload.get("rakMaketLabel") or f"Rak {lamp_num:02d}",
                    "level": "Level 1",
                    "slot": f"Slot {lamp_num:02d}",
                    "led_index": led_idx,
                    "lamp_number": lamp_num,
                    "gpio_pin": gpio_val,
                    "led_gpio": gpio_val,
                    "buzzer_pin": buzzer_val,
                    "buzzer_gpio": buzzer_val,
                    "audio_pattern": "titt-titt-titt (1200ms non-blocking cycle)",
                    "raw": binloc
                }
            except Exception:
                coord = parse_binloc_coordinate(binloc)
                lamp_num = coord["lamp_number"]
                led_idx = coord["led_index"]
                gpio_val = coord["gpio_pin"]
                buzzer_val = coord["buzzer_pin"]
        else:
            coord = parse_binloc_coordinate(binloc)
            lamp_num = coord["lamp_number"]
            led_idx = coord["led_index"]
            gpio_val = coord["gpio_pin"]
            buzzer_val = coord["buzzer_pin"]

        color_info = PALETTE[0]

        light_item = {
            "txCode": tx_code,
            "stockCode": stock_code,
            "namaMaterial": nama_material,
            "qty": qty,
            "binloc": binloc,
            "coordinate": coord,
            "rack": coord["rack"],
            "level": coord["level"],
            "slot": coord["slot"],
            "zone": coord["zone"],
            "led_index": led_idx,
            "lamp_number": lamp_num,
            "gpio_pin": gpio_val,
            "led_gpio": gpio_val,
            "buzzer_pin": buzzer_val,
            "buzzer_gpio": buzzer_val,
            "audio_pattern": coord.get("audio_pattern", "titt-titt-titt"),
            "color": color_info["rgb"],
            "color_hex": color_info["hex"],
            "color_name": color_info["name"],
            "timestamp": time.time(),
            "created_at": datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
            "timeout_seconds": 1800,
            "status": "ACTIVE",
            "source": "VERCEL_CLOUD_RELAY"
        }

        # Single-Active-Lamp Rule: Matikan lampu & buzzer sebelumnya secara bersih
        ACTIVE_PICK_LIGHTS = [light_item]
        print(f"[Cloud Relay >> Server] Menerima sinyal dari Link Vercel: Binloc {binloc} -> Rak #{lamp_num} (LED GPIO {gpio_val} | BUZZER GPIO {buzzer_val}) [{color_info['name']}]")
        send_serial_command(f"ON:{lamp_num}")

    elif action in ("TURN_OFF", "OFF", "CLEAR"):
        print(f"[Cloud Relay >> Server] Menerima perintah OFF dari Link Vercel untuk Tx: {tx_code}")
        ACTIVE_PICK_LIGHTS = []
        send_serial_command("OFF")

def parse_binloc_coordinate(binloc):
    """
    Parses warehouse binloc into structured coordinates specifically mapped to
    5 Active Physical Racks (Rak 5, 6, 7, 8, 9) equipped with LED + Audio Buzzer:
    - Rak 5 (Slot 05): LED GPIO 25 | Buzzer GPIO 26
    - Rak 6 (Slot 06): LED GPIO 33 | Buzzer GPIO 27
    - Rak 7 (Slot 07): LED GPIO 32 | Buzzer GPIO 14
    - Rak 8 (Slot 08): LED GPIO 16 | Buzzer GPIO 18
    - Rak 9 (Slot 09): LED GPIO 17 | Buzzer GPIO 19
    
    Mapping rules:
    - If last 2 digits are 05, 06, 07, 08, 09 (e.g. 020307, 070308, 060309, PCB 080305, PCB 080306):
      Mapped directly to Rak 5, 6, 7, 8, 9.
    - If other digits (e.g. 01, 02, 03, 04, 11, etc.):
      Deterministically mapped to 5..9 via: 5 + ((raw_num - 1) % 5).
    - If non-numeric:
      Deterministically mapped to 5..9 via string hash % 5.
    """
    s = str(binloc).strip() if binloc else ""
    if not s or s == "-":
        hw = RACK_HARDWARE[5]
        return {
            "zone": "Gudang Utama - Rak 05",
            "rack": "Rak 05",
            "level": "Tingkat 1",
            "slot": "Slot 05",
            "led_index": 4,
            "lamp_number": 5,
            "gpio_pin": hw["led_pin"],
            "led_gpio": hw["led_pin"],
            "buzzer_pin": hw["buzzer_pin"],
            "buzzer_gpio": hw["buzzer_pin"],
            "audio_pattern": "titt-titt-titt (1200ms non-blocking cycle)",
            "raw": s
        }

    # Extract all digits from string
    digits = re.findall(r"\d+", s)
    target_rack = 7

    if digits:
        last_num_str = digits[-1]
        last_two = int(last_num_str[-2:]) if len(last_num_str) >= 2 else int(last_num_str)
        if last_two in (5, 6, 7, 8, 9):
            target_rack = last_two
        else:
            target_rack = 5 + ((last_two - 1) % 5)
    else:
        target_rack = 5 + (sum(ord(c) for c in s) % 5)

    hw = RACK_HARDWARE[target_rack]
    return {
        "zone": f"Gudang Utama - Rak {target_rack:02d}",
        "rack": f"Rak {target_rack:02d}",
        "level": "Tingkat 1",
        "slot": f"Slot {target_rack:02d}",
        "led_index": target_rack - 1,
        "lamp_number": target_rack,
        "gpio_pin": hw["led_pin"],
        "led_gpio": hw["led_pin"],
        "buzzer_pin": hw["buzzer_pin"],
        "buzzer_gpio": hw["buzzer_pin"],
        "audio_pattern": "titt-titt-titt (1200ms non-blocking cycle)",
        "raw": s
    }

def clean_expired_lights():
    global ACTIVE_PICK_LIGHTS
    now = time.time()
    ACTIVE_PICK_LIGHTS = [l for l in ACTIVE_PICK_LIGHTS if (now - l.get('timestamp', 0)) < l.get('timeout_seconds', 1800)]

def load_json(filepath, default_val):
    if os.path.exists(filepath):
        try:
            with open(filepath, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception as e:
            print(f"Error loading {filepath}: {e}")
    return default_val

def save_json(filepath, data):
    try:
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        with open(filepath, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
        return True
    except Exception as e:
        print(f"Error saving {filepath}: {e}")
        return False

class CapstoneRequestHandler(BaseHTTPRequestHandler):

    def _set_headers(self, status=200, content_type='application/json'):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, X-User-Role, X-User-Name, Access-Control-Request-Private-Network')
        self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.end_headers()

    def _get_request_role(self):
        return (self.headers.get('X-User-Role') or '').strip().lower()

    def do_OPTIONS(self):
        self._set_headers(200)

    def do_GET(self):
        global ACTIVE_PICK_LIGHTS
        parsed_url = urllib.parse.urlparse(self.path)
        path = parsed_url.path

        if path == '/api/health':
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({
                "success": True,
                "backend": "python-local-supabase" if SUPABASE_ENABLED else "python-local-json",
                "supabase_configured": SUPABASE_ENABLED,
                "serial_port": SERIAL_PORT_NAME or None
            }).encode('utf-8'))
            return

        if path == '/api/data':
            if SUPABASE_ENABLED:
                try:
                    total_skus, avail_skus, avail_items = sb_fetch_available_materials()
                    logs = sb_fetch_transaction_logs()
                    rak_maket = sb_fetch_rak_maket()
                    meta = sb_fetch_meta()
                    response_data = {
                        "success": True,
                        "source": "supabase",
                        "items": avail_items,
                        "total_sku_count": total_skus,
                        "available_sku_count": avail_skus,
                        "logs": logs,
                        "rak_maket": rak_maket,
                        "users": [],
                        "ir_list": [],
                        "db_replaced": bool(meta.get("db_replaced", True)),
                        "last_updated_wib": meta.get("last_updated_wib", "")
                    }
                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps(response_data).encode('utf-8'))
                    return
                except Exception as e:
                    print(f"[Supabase GET /api/data Error] {e}", flush=True)
            items = load_json(ITEMS_FILE, [])
            shared_db = load_json(SHARED_DB_FILE, {"transaction_logs": [], "users": [], "ir_list": []})
            response_data = {
                "items": items,
                "logs": shared_db.get("transaction_logs", []),
                "users": shared_db.get("users", []),
                "ir_list": shared_db.get("ir_list", []),
                "db_replaced": bool(shared_db.get("db_replaced", False)),
                "last_updated_wib": shared_db.get("last_updated_wib", "")
            }
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps(response_data).encode('utf-8'))
            return

        elif path == '/api/users':
            shared_db = load_json(SHARED_DB_FILE, {"users": []})
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({"success": True, "users": shared_db.get("users", [])}).encode('utf-8'))
            return

        elif path == '/api/accounts':
            role = self._get_request_role()
            if role != 'ikg':
                self._set_headers(403, 'application/json')
                self.wfile.write(json.dumps({
                    "success": False,
                    "error": "Forbidden",
                    "message": "Akses ditolak (403): Manajemen Akun hanya untuk peran Inventori Kontrol & Gudang."
                }).encode('utf-8'))
                return
            if SUPABASE_ENABLED:
                try:
                    _, rows, _ = sb_request('/rest/v1/akun_pengguna?select=*&order=id.asc')
                    accounts = [{
                        "id": a.get("id"),
                        "username": a.get("username"),
                        "password": a.get("password"),
                        "nama": a.get("nama"),
                        "role": a.get("role_code"),
                        "peran": a.get("peran"),
                        "bidang": a.get("bidang"),
                        "active": a.get("aktif") is not False,
                    } for a in (rows or [])]
                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps({"success": True, "count": len(accounts), "accounts": accounts}).encode('utf-8'))
                    return
                except Exception as e:
                    print(f"[Supabase GET /api/accounts Error] {e}", flush=True)
            shared_db = load_json(SHARED_DB_FILE, {"rbac_accounts": []})
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({"success": True, "accounts": shared_db.get("rbac_accounts", [])}).encode('utf-8'))
            return

        elif path == '/api/rop':
            role = self._get_request_role()
            if role not in ('ikg', 'rendal'):
                self._set_headers(403, 'application/json')
                self.wfile.write(json.dumps({
                    "success": False,
                    "error": "Forbidden",
                    "message": "Akses ditolak (403): Halaman ROP hanya untuk peran Inventori Kontrol & Gudang atau Rendal."
                }).encode('utf-8'))
                return
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({"success": True, "role": role}).encode('utf-8'))
            return

        elif path == '/api/rak-maket':
            if SUPABASE_ENABLED:
                try:
                    slots = sb_fetch_rak_maket()
                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps({"success": True, "slots": slots}).encode('utf-8'))
                    return
                except Exception as e:
                    print(f"[Supabase GET /api/rak-maket Error] {e}", flush=True)
            slots = load_json(RAK_MAKET_FILE, [])
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({"success": True, "slots": slots}).encode('utf-8'))
            return

        elif path == '/api/export-master-excel':
            items = load_json(ITEMS_FILE, [])
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({"success": True, "items": items}).encode('utf-8'))
            return

        elif path == '/api/pick-to-light/status':
            clean_expired_lights()
            has_active = len(ACTIVE_PICK_LIGHTS) > 0
            latest = ACTIVE_PICK_LIGHTS[0] if has_active else None
            
            lamp_num = latest.get("lamp_number", 0) if latest else 0
            led_idx = latest.get("led_index", (lamp_num - 1) if lamp_num > 0 else -1) if latest else -1
            led_gpio = latest.get("led_gpio", latest.get("gpio_pin", 0)) if latest else 0
            buzzer_gpio = latest.get("buzzer_gpio", latest.get("buzzer_pin", 0)) if latest else 0
            binloc_val = latest.get("binloc", "") if latest else ""
            tx_code_val = latest.get("txCode", "") if latest else ""

            response_data = {
                "success": True,
                "active": has_active,
                "rack_number": lamp_num,
                "lamp_number": lamp_num,
                "led_index": led_idx,
                "led_gpio": led_gpio,
                "gpio_pin": led_gpio,
                "buzzer_gpio": buzzer_gpio,
                "buzzer_pin": buzzer_gpio,
                "audio_pattern": "titt-titt-titt (1200ms non-blocking cycle)",
                "binloc": binloc_val,
                "tx_code": tx_code_val,
                "has_active": has_active,
                "active_count": len(ACTIVE_PICK_LIGHTS),
                "latest_light": latest,
                "active_lights": ACTIVE_PICK_LIGHTS,
                "server_time": datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
                "serial_port": SERIAL_PORT_NAME or "",
                "serial_connected": bool(SERIAL_CONN and SERIAL_CONN.is_open),
                "hardware_hint": "5 Active Racks (Rak 5..9) with Dual LED & Audio Buzzer Feedback"
            }
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps(response_data).encode('utf-8'))
            return

        elif path in ('/api/pick-to-light/trigger', '/api/pick-to-light/test', '/api/pick-to-light/test-slot'):
            clean_expired_lights()
            query_params = urllib.parse.parse_qs(parsed_url.query)
            stock_code = query_params.get('stockCode', query_params.get('stock_code', ['1328']))[0]
            nama_material = query_params.get('namaMaterial', query_params.get('name', ['BEARING 6205 / ELECTRODE']))[0]
            binloc = query_params.get('binloc', query_params.get('binLoc', ['020307']))[0]
            tx_code = query_params.get('txCode', [f"TX-TEST-{int(time.time()*1000)%1000000}"])[0]
            qty = int(query_params.get('qty', ['1'])[0])

            slot_param = query_params.get('slot', query_params.get('lamp', query_params.get('lampNumber', [None])))[0]
            if slot_param:
                try:
                    s_num = int(slot_param)
                    if s_num in (5, 6, 7, 8, 9):
                        lamp_num = s_num
                    else:
                        lamp_num = 5 + ((s_num - 1) % 5)
                    hw = RACK_HARDWARE[lamp_num]
                    led_idx = lamp_num - 1
                    gpio_val = hw["led_pin"]
                    buzzer_val = hw["buzzer_pin"]
                    coord = {
                        "zone": f"Gudang Utama - Rak {lamp_num:02d}",
                        "rack": f"Rak {lamp_num:02d}",
                        "level": "Tingkat 1",
                        "slot": f"Slot {lamp_num:02d}",
                        "led_index": led_idx,
                        "lamp_number": lamp_num,
                        "gpio_pin": gpio_val,
                        "led_gpio": gpio_val,
                        "buzzer_pin": buzzer_val,
                        "buzzer_gpio": buzzer_val,
                        "audio_pattern": "titt-titt-titt (1200ms non-blocking cycle)",
                        "raw": binloc
                    }
                except Exception:
                    coord = parse_binloc_coordinate(binloc)
                    lamp_num = coord["lamp_number"]
                    led_idx = coord["led_index"]
                    gpio_val = coord["gpio_pin"]
                    buzzer_val = coord["buzzer_pin"]
            else:
                coord = parse_binloc_coordinate(binloc)
                lamp_num = coord["lamp_number"]
                led_idx = coord["led_index"]
                gpio_val = coord["gpio_pin"]
                buzzer_val = coord["buzzer_pin"]

            color_info = PALETTE[0]

            light_item = {
                "txCode": tx_code,
                "stockCode": stock_code,
                "namaMaterial": nama_material,
                "qty": qty,
                "binloc": binloc,
                "coordinate": coord,
                "rack": coord["rack"],
                "level": coord["level"],
                "slot": coord["slot"],
                "zone": coord["zone"],
                "led_index": led_idx,
                "lamp_number": lamp_num,
                "gpio_pin": gpio_val,
                "led_gpio": gpio_val,
                "buzzer_pin": buzzer_val,
                "buzzer_gpio": buzzer_val,
                "audio_pattern": coord.get("audio_pattern", "titt-titt-titt"),
                "color": color_info["rgb"],
                "color_hex": color_info["hex"],
                "color_name": color_info["name"],
                "timestamp": time.time(),
                "created_at": datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
                "timeout_seconds": 1800,
                "status": "ACTIVE"
            }

            # Single-Active-Lamp Rule
            ACTIVE_PICK_LIGHTS = [light_item]
            print(f"[Pick-to-Light GET-TRIGGER] Tx: {tx_code} | Binloc: {binloc} -> Rak #{lamp_num} (LED GPIO {gpio_val} | BUZZER GPIO {buzzer_val}) [{color_info['name']}]")
            send_serial_command(f"ON:{lamp_num}")

            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({
                "success": True,
                "message": f"Pick-to-Light aktif via GET untuk {binloc}",
                "light": light_item,
                "active_count": len(ACTIVE_PICK_LIGHTS),
                "active_lights": ACTIVE_PICK_LIGHTS
            }).encode('utf-8'))
            return

        elif path in ('/api/pick-to-light/turn-off', '/api/pick-to-light/off'):
            ACTIVE_PICK_LIGHTS = []
            print("[Pick-to-Light GET-OFF] All lights and buzzers turned off")
            send_serial_command("OFF")

            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({
                "success": True,
                "message": "Semua lampu dan buzzer Pick-to-Light dimatikan via GET",
                "remaining_count": len(ACTIVE_PICK_LIGHTS)
            }).encode('utf-8'))
            return

        # Serve static files from frontend directory
        clean_path = path.lstrip('/')
        if not clean_path or clean_path == '':
            clean_path = 'index.html'

        file_path = os.path.normpath(os.path.join(FRONTEND_DIR, clean_path))

        # Security check: Ensure requested path is inside FRONTEND_DIR
        if not file_path.startswith(FRONTEND_DIR):
            self._set_headers(403, 'text/plain')
            self.wfile.write(b'Forbidden')
            return

        if os.path.exists(file_path) and os.path.isfile(file_path):
            ext = os.path.splitext(file_path)[1].lower()
            mime_types = {
                '.html': 'text/html; charset=utf-8',
                '.css': 'text/css; charset=utf-8',
                '.js': 'application/javascript; charset=utf-8',
                '.json': 'application/json; charset=utf-8',
                '.png': 'image/png',
                '.jpg': 'image/jpeg',
                '.jpeg': 'image/jpeg',
                '.svg': 'image/svg+xml',
                '.ico': 'image/x-icon'
            }
            content_type = mime_types.get(ext, 'application/octet-stream')
            self._set_headers(200, content_type)
            with open(file_path, 'rb') as f:
                self.wfile.write(f.read())
            return
        else:
            self._set_headers(404, 'text/html')
            self.wfile.write(b'<h1>404 Not Found - Capstone Smart Warehouse</h1>')
            return

    def do_POST(self):
        global ACTIVE_PICK_LIGHTS
        parsed_url = urllib.parse.urlparse(self.path)
        path = parsed_url.path

        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length).decode('utf-8') if content_length > 0 else '{}'

        try:
            payload = json.loads(body)
        except Exception:
            payload = {}

        if path == '/api/auth/login':
            username = str(payload.get('username') or '').strip().lower()
            password = str(payload.get('password') or '')
            if not username or not password:
                self._set_headers(400, 'application/json')
                self.wfile.write(json.dumps({"success": False, "message": "Username dan kata sandi wajib diisi."}).encode('utf-8'))
                return
            if SUPABASE_ENABLED:
                try:
                    _, rows, _ = sb_request(f'/rest/v1/akun_pengguna?username=eq.{urllib.parse.quote(username)}&select=*')
                    acc = rows[0] if isinstance(rows, list) and rows else None
                    if not acc or str(acc.get('password') or '') != password:
                        self._set_headers(401, 'application/json')
                        self.wfile.write(json.dumps({"success": False, "message": "Username atau kata sandi salah."}).encode('utf-8'))
                        return
                    if acc.get('aktif') is False:
                        self._set_headers(403, 'application/json')
                        self.wfile.write(json.dumps({"success": False, "message": "Akun ini sedang dinonaktifkan. Hubungi Inventori Kontrol & Gudang."}).encode('utf-8'))
                        return
                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps({
                        "success": True,
                        "session": {
                            "username": acc["username"],
                            "user": acc["username"],
                            "nama": acc.get("nama") or acc["username"],
                            "role": acc.get("role_code") or "user",
                            "peran": acc.get("peran") or ROLE_LABELS_MAP.get(acc.get("role_code"), "User"),
                            "bidang": acc.get("bidang") or "Mesin 1",
                            "loggedInAt": _wib_now()["iso_full"]
                        }
                    }).encode('utf-8'))
                    return
                except Exception as e:
                    print(f"[Supabase POST /api/auth/login Error] {e}", flush=True)
                    self._set_headers(500, 'application/json')
                    self.wfile.write(json.dumps({"success": False, "message": f"Gagal menghubungi Supabase: {e}"}).encode('utf-8'))
                    return

        elif path == '/api/take-item':
            if SUPABASE_ENABLED:
                try:
                    now_wib = _wib_now()
                    tanggal = str(payload.get('tanggalPengambilan') or now_wib['iso_date'])[:10]
                    bidang = str(payload.get('userBidang') or payload.get('bidang') or 'Umum').strip()
                    nama_pengambil = str(payload.get('userName') or payload.get('nama_pengambil') or 'User Teknisi').strip()
                    helper_name = str(payload.get('helperName') or payload.get('helper_gudang') or 'Helper Gudang').strip()
                    recorded_by = str(payload.get('recordedBy') or self.headers.get('X-User-Name') or nama_pengambil).strip()
                    user_sig = str(payload.get('userSignature') or '')
                    helper_sig = str(payload.get('helperSignature') or '')

                    req_items = payload.get('items')
                    if not isinstance(req_items, list) or len(req_items) == 0:
                        req_items = [{
                            'txCode': payload.get('txCode') or payload.get('tx_code'),
                            'stockCode': payload.get('stockCode') or payload.get('stock_code'),
                            'qtyTaken': payload.get('qtyTaken') or payload.get('qty') or 1,
                            'binLoc': payload.get('binLoc') or payload.get('binloc') or '-',
                        }]

                    base_code = str(payload.get('txCode') or f"TX-{int(time.time() * 1000) % 1000000:06d}")
                    resolved = []
                    for i, it in enumerate(req_items):
                        sc = str(it.get('stockCode') or it.get('stock_code') or '').strip()
                        qty = max(1, int(it.get('qtyTaken') or it.get('qty') or 1))
                        _, m_rows, _ = sb_request(f'/rest/v1/materials?stock_code=eq.{urllib.parse.quote(sc)}&select=*')
                        mat = m_rows[0] if isinstance(m_rows, list) and m_rows else None
                        if not mat:
                            self._set_headers(404, 'application/json')
                            self.wfile.write(json.dumps({"success": False, "message": f"Material {sc} tidak ditemukan di Supabase."}).encode('utf-8'))
                            return
                        cur_soh = int(round(float(mat.get('soh') or 0)))
                        if cur_soh < qty:
                            self._set_headers(400, 'application/json')
                            self.wfile.write(json.dumps({"success": False, "message": f"Stok {sc} tidak mencukupi ({cur_soh} tersisa)."}).encode('utf-8'))
                            return
                        item_tx = str(it.get('txCode') or (f"{base_code}-{i+1}" if len(req_items) > 1 else base_code))
                        resolved.append((mat, sc, qty, cur_soh, item_tx))

                    _, peng_rows, _ = sb_request('/rest/v1/pengeluaran', method='POST', body={
                        'tx_code': base_code,
                        'tanggal_pengambilan': tanggal,
                        'bidang': bidang,
                        'nama_pengambil': nama_pengambil,
                        'helper_gudang': helper_name,
                        'tanda_tangan': user_sig,
                        'tanda_tangan_helper': helper_sig,
                        'created_by': recorded_by,
                    }, extra_headers={'Prefer': 'return=representation'})
                    peng_id = (peng_rows[0] if isinstance(peng_rows, list) else peng_rows)['id']

                    created = []
                    updated_soh = {}
                    for mat, sc, qty, cur_soh, item_tx in resolved:
                        new_soh = max(0, cur_soh - qty)
                        sb_request(f'/rest/v1/materials?stock_code=eq.{urllib.parse.quote(sc)}', method='PATCH', body={
                            'soh': new_soh,
                            'updated_at': datetime.now(timezone.utc).isoformat()
                        }, extra_headers={'Prefer': 'return=minimal'})
                        updated_soh[sc] = new_soh

                        _, rinc_rows, _ = sb_request('/rest/v1/rincian_pengeluaran', method='POST', body={
                            'pengeluaran_id': peng_id,
                            'tx_code': item_tx,
                            'stock_code': sc,
                            'nama_material': mat.get('nama_material') or 'Material',
                            'deskripsi': mat.get('deskripsi') or '-',
                            'satuan': mat.get('satuan') or 'PCS',
                            'warehouse': mat.get('warehouse') or 'GP03',
                            'bin_code': mat.get('bin_code') or '-',
                            'jumlah': qty,
                            'status': 'IR belum terbit',
                            'nomor_ir': '',
                            'tanggal_ir': ''
                        }, extra_headers={'Prefer': 'return=representation'})
                        rinc_id = (rinc_rows[0] if isinstance(rinc_rows, list) else rinc_rows)['id']

                        sb_request('/rest/v1/riwayat_status', method='POST', body={
                            'rincian_id': rinc_id,
                            'petugas': recorded_by,
                            'status_sebelum': 'Dibuat',
                            'status_sesudah': 'IR belum terbit',
                            'waktu': now_wib['display_id']
                        }, extra_headers={'Prefer': 'return=minimal'})
                        created.append({'id': rinc_id, 'tx_code': item_tx, 'stock_code': sc, 'new_soh': new_soh})

                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps({
                        "success": True,
                        "message": "Transaksi pengeluaran tersimpan permanen di Supabase.",
                        "pengeluaran_id": peng_id,
                        "created": created,
                        "updated_soh": updated_soh
                    }).encode('utf-8'))
                    return
                except Exception as e:
                    print(f"[Supabase POST /api/take-item Error] {e}", flush=True)
                    self._set_headers(500, 'application/json')
                    self.wfile.write(json.dumps({"success": False, "message": str(e)}).encode('utf-8'))
                    return

            # Fallback offline JSON mode
            stock_code = payload.get('stockCode') or payload.get('stock_code')
            item_id = payload.get('itemId')
            qty_taken = int(payload.get('qtyTaken', 1))
            user_name = payload.get('userName', 'User Teknisi')
            helper_name = payload.get('helperName', 'Helper Gudang')
            user_bidang = payload.get('userBidang', 'Pemeliharaan')
            bin_loc = payload.get('binLoc') or payload.get('binloc')
            user_sig = payload.get('userSignature', '')
            helper_sig = payload.get('helperSignature', '')

            items = load_json(ITEMS_FILE, [])
            shared_db = load_json(SHARED_DB_FILE, {"transaction_logs": [], "users": [], "ir_list": []})

            target_item = None
            for item in items:
                if (item_id is not None and str(item.get('id')) == str(item_id)) or (stock_code and str(item.get('stock_code')).strip() == str(stock_code).strip()):
                    target_item = item
                    break

            if not target_item:
                self._set_headers(404, 'application/json')
                self.wfile.write(json.dumps({"success": False, "message": "Item not found in master database"}).encode('utf-8'))
                return

            current_soh = int(target_item.get('soh', 0))
            if current_soh < qty_taken:
                self._set_headers(400, 'application/json')
                self.wfile.write(json.dumps({"success": False, "message": f"Stok SOH tidak mencukupi ({current_soh} tersisa)"}).encode('utf-8'))
                return

            target_item['soh'] = max(0, current_soh - qty_taken)
            # Save heavy 25k-item JSON in background thread so HTTP response returns instantly (<20ms)
            threading.Thread(target=save_json, args=(ITEMS_FILE, items), daemon=True).start()

            # Generate Tx Code or use provided txCode from client
            tx_code = payload.get('txCode') or payload.get('tx_code') or f"TX-{datetime.now().strftime('%M%S%f')[:6]}"
            timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

            effective_binloc = (
                bin_loc or
                target_item.get('binloc') or
                target_item.get('Lokasi Rak') or
                target_item.get('lokasi_rak') or
                '-'
            )

            new_log = {
                "tx_code": tx_code,
                "kodeTx": tx_code,
                "date": timestamp,
                "waktu": timestamp,
                "stock_code": target_item.get('stock_code'),
                "stockCode": target_item.get('stock_code'),
                "item_name": target_item.get('name'),
                "namaMaterial": target_item.get('name'),
                "qty": qty_taken,
                "jumlah": qty_taken,
                "unit": target_item.get('unit', 'PCS'),
                "user_name": user_name,
                "teknisi": user_name,
                "helper_name": helper_name,
                "helper": helper_name,
                "bidang": user_bidang,
                "bidangKerja": user_bidang,
                "binloc": effective_binloc,
                "warehouse_unit": target_item.get('unit_kerja', 'Unit 1&2'),
                "tx_type": "Urgent (Tanpa IR)",
                "status": "Belum Terbit",
                "jenis": "Belum Terbit",
                "user_signature": user_sig,
                "helper_signature": helper_sig
            }

            if "transaction_logs" not in shared_db:
                shared_db["transaction_logs"] = []
            shared_db["transaction_logs"].insert(0, new_log)
            save_json(SHARED_DB_FILE, shared_db)

            # Auto-trigger Pick-to-Light for this urgent take
            clean_expired_lights()
            coord = parse_binloc_coordinate(effective_binloc)
            color_info = PALETTE[0]
            lamp_num = coord["lamp_number"]
            led_idx = coord["led_index"]
            gpio_val = coord["gpio_pin"]
            buzzer_val = coord["buzzer_pin"]

            light_item = {
                "txCode": tx_code,
                "stockCode": target_item.get('stock_code'),
                "namaMaterial": target_item.get('name'),
                "qty": qty_taken,
                "binloc": effective_binloc,
                "coordinate": coord,
                "rack": coord["rack"],
                "level": coord["level"],
                "slot": coord["slot"],
                "zone": coord["zone"],
                "led_index": led_idx,
                "lamp_number": lamp_num,
                "gpio_pin": gpio_val,
                "led_gpio": gpio_val,
                "buzzer_pin": buzzer_val,
                "buzzer_gpio": buzzer_val,
                "audio_pattern": coord.get("audio_pattern", "titt-titt-titt"),
                "color": color_info["rgb"],
                "color_hex": color_info["hex"],
                "color_name": color_info["name"],
                "timestamp": time.time(),
                "created_at": timestamp,
                "timeout_seconds": 1800,
                "status": "ACTIVE"
            }
            # Single-Active-Lamp Rule: Matikan rak sebelumnya secara bersih
            ACTIVE_PICK_LIGHTS = [light_item]
            if tx_code not in PROCESSED_TX_CODES:
                PROCESSED_TX_CODES.add(tx_code)
                if len(PROCESSED_TX_CODES) > 500:
                    PROCESSED_TX_CODES.clear()
                print(f"[Pick-to-Light AUTO-TRIGGER] Tx: {tx_code} | Binloc: {effective_binloc} -> Rak #{lamp_num} (LED GPIO {gpio_val} | BUZZER GPIO {buzzer_val}) [{color_info['name']}]", flush=True)
                send_serial_command(f"ON:{lamp_num}")
            else:
                print(f"[Pick-to-Light AUTO-TRIGGER] Tx: {tx_code} sudah dipicu sebelumnya -> Rak #{lamp_num} tetap aktif.", flush=True)

            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({
                "success": True,
                "txCode": tx_code,
                "item": target_item,
                "log": new_log,
                "pickToLight": light_item
            }).encode('utf-8'))
            return

        elif path in ('/api/pick-to-light/trigger', '/api/pick-to-light/test-slot'):
            clean_expired_lights()
            tx_code = payload.get('txCode') or f"TX-{int(time.time()*1000)}"
            stock_code = payload.get('stockCode', '-')
            nama_material = payload.get('namaMaterial') or payload.get('name', 'Material Gudang')
            qty = payload.get('qty', 1)
            binloc = payload.get('binloc') or payload.get('binLoc', '-')

            slot_param = payload.get('slot') or payload.get('lamp') or payload.get('lampNumber')
            if slot_param is not None:
                try:
                    s_num = int(slot_param)
                    if s_num in (5, 6, 7, 8, 9):
                        lamp_num = s_num
                    else:
                        lamp_num = 5 + ((s_num - 1) % 5)
                    hw = RACK_HARDWARE[lamp_num]
                    led_idx = lamp_num - 1
                    gpio_val = hw["led_pin"]
                    buzzer_val = hw["buzzer_pin"]
                    coord = {
                        "zone": f"Gudang Utama - Rak {lamp_num:02d}",
                        "rack": f"Rak {lamp_num:02d}",
                        "level": "Level 1",
                        "slot": f"Slot {lamp_num:02d}",
                        "led_index": led_idx,
                        "lamp_number": lamp_num,
                        "gpio_pin": gpio_val,
                        "led_gpio": gpio_val,
                        "buzzer_pin": buzzer_val,
                        "buzzer_gpio": buzzer_val,
                        "audio_pattern": "titt-titt-titt (1200ms non-blocking cycle)",
                        "raw": binloc
                    }
                except Exception:
                    coord = parse_binloc_coordinate(binloc)
                    lamp_num = coord["lamp_number"]
                    led_idx = coord["led_index"]
                    gpio_val = coord["gpio_pin"]
                    buzzer_val = coord["buzzer_pin"]
            else:
                coord = parse_binloc_coordinate(binloc)
                lamp_num = coord["lamp_number"]
                led_idx = coord["led_index"]
                gpio_val = coord["gpio_pin"]
                buzzer_val = coord["buzzer_pin"]

            color_info = PALETTE[0]

            light_item = {
                "txCode": tx_code,
                "stockCode": stock_code,
                "namaMaterial": nama_material,
                "qty": qty,
                "binloc": binloc,
                "coordinate": coord,
                "rack": coord["rack"],
                "level": coord["level"],
                "slot": coord["slot"],
                "zone": coord["zone"],
                "led_index": led_idx,
                "lamp_number": lamp_num,
                "gpio_pin": gpio_val,
                "led_gpio": gpio_val,
                "buzzer_pin": buzzer_val,
                "buzzer_gpio": buzzer_val,
                "audio_pattern": coord.get("audio_pattern", "titt-titt-titt"),
                "color": color_info["rgb"],
                "color_hex": color_info["hex"],
                "color_name": color_info["name"],
                "timestamp": time.time(),
                "created_at": datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
                "timeout_seconds": 1800,
                "status": "ACTIVE"
            }

            # Single-Active-Lamp Rule: Matikan rak sebelumnya secara bersih
            ACTIVE_PICK_LIGHTS = [light_item]
            PROCESSED_TX_CODES.add(tx_code)
            if len(PROCESSED_TX_CODES) > 500:
                PROCESSED_TX_CODES.clear()
            print(f"[Pick-to-Light TRIGGERED] Tx: {tx_code} | Binloc: {binloc} -> Rak #{lamp_num} (LED GPIO {gpio_val} | BUZZER GPIO {buzzer_val}) [{color_info['name']}]", flush=True)
            send_serial_command(f"ON:{lamp_num}")

            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({
                "success": True,
                "message": f"Pick-to-Light aktif untuk {binloc}",
                "light": light_item,
                "active_count": len(ACTIVE_PICK_LIGHTS),
                "active_lights": ACTIVE_PICK_LIGHTS
            }).encode('utf-8'))
            return

        elif path == '/api/pick-to-light/turn-off':
            tx_code = payload.get('txCode')
            source = payload.get('source', 'UI_DASHBOARD')

            ACTIVE_PICK_LIGHTS = []
            print(f"[Pick-to-Light TURNED OFF ALL] By source: {source} (Tx: {tx_code or 'ALL'})")
            send_serial_command("OFF")

            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({
                "success": True,
                "message": "Semua lampu dan buzzer Pick-to-Light berhasil dimatikan",
                "turned_off": tx_code or "ALL",
                "source": source,
                "remaining_count": len(ACTIVE_PICK_LIGHTS),
                "active_lights": ACTIVE_PICK_LIGHTS
            }).encode('utf-8'))
            return

        elif path == '/api/transactions/input-ir':
            if self._get_request_role() != 'ikg':
                self._set_headers(403, 'application/json')
                self.wfile.write(json.dumps({"success": False, "error": "Forbidden", "message": "Hanya Inventori Kontrol & Gudang yang dapat menginput Nomor IR."}).encode('utf-8'))
                return
            tx_codes = payload.get('txCodes') or []
            ir_number = str(payload.get('irNumber') or '').strip()
            now_wib = _wib_now()
            ir_date = str(payload.get('irDate') or now_wib['iso_date'])[:10]
            petugas = str(payload.get('petugas') or self.headers.get('X-User-Name') or 'Admin Inventori & Gudang')
            if SUPABASE_ENABLED:
                try:
                    updated = 0
                    for code in tx_codes:
                        _, rows, _ = sb_request(f'/rest/v1/rincian_pengeluaran?tx_code=eq.{urllib.parse.quote(str(code))}&select=id,status')
                        if not rows:
                            continue
                        rinc = rows[0]
                        sb_request(f'/rest/v1/rincian_pengeluaran?id=eq.{rinc["id"]}', method='PATCH', body={
                            'nomor_ir': ir_number,
                            'tanggal_ir': ir_date,
                            'status': 'IR terbit, Issue belum selesai',
                            'updated_at': datetime.now(timezone.utc).isoformat()
                        }, extra_headers={'Prefer': 'return=minimal'})
                        sb_request('/rest/v1/riwayat_status', method='POST', body={
                            'rincian_id': rinc['id'],
                            'petugas': petugas,
                            'status_sebelum': rinc.get('status') or 'IR belum terbit',
                            'status_sesudah': 'IR terbit, Issue belum selesai',
                            'waktu': now_wib['display_id']
                        }, extra_headers={'Prefer': 'return=minimal'})
                        updated += 1
                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps({"success": True, "updated": updated, "ir_number": ir_number, "ir_date": ir_date}).encode('utf-8'))
                    return
                except Exception as e:
                    self._set_headers(500, 'application/json')
                    self.wfile.write(json.dumps({"success": False, "message": str(e)}).encode('utf-8'))
                    return
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({"success": True, "localOnly": True}).encode('utf-8'))
            return

        elif path == '/api/transactions/confirm-issue':
            if self._get_request_role() != 'ikg':
                self._set_headers(403, 'application/json')
                self.wfile.write(json.dumps({"success": False, "error": "Forbidden", "message": "Hanya Inventori Kontrol & Gudang yang dapat mengonfirmasi Issue selesai."}).encode('utf-8'))
                return
            tx_codes = payload.get('txCodes') or []
            petugas = str(payload.get('petugas') or self.headers.get('X-User-Name') or 'Admin Inventori & Gudang')
            now_wib = _wib_now()
            if SUPABASE_ENABLED:
                try:
                    updated = 0
                    for code in tx_codes:
                        _, rows, _ = sb_request(f'/rest/v1/rincian_pengeluaran?tx_code=eq.{urllib.parse.quote(str(code))}&select=id,status')
                        if not rows:
                            continue
                        rinc = rows[0]
                        sb_request(f'/rest/v1/rincian_pengeluaran?id=eq.{rinc["id"]}', method='PATCH', body={
                            'status': 'Closed',
                            'updated_at': datetime.now(timezone.utc).isoformat()
                        }, extra_headers={'Prefer': 'return=minimal'})
                        sb_request('/rest/v1/riwayat_status', method='POST', body={
                            'rincian_id': rinc['id'],
                            'petugas': petugas,
                            'status_sebelum': rinc.get('status') or 'IR terbit, Issue belum selesai',
                            'status_sesudah': 'Closed',
                            'waktu': now_wib['display_id']
                        }, extra_headers={'Prefer': 'return=minimal'})
                        updated += 1
                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps({"success": True, "updated": updated}).encode('utf-8'))
                    return
                except Exception as e:
                    self._set_headers(500, 'application/json')
                    self.wfile.write(json.dumps({"success": False, "message": str(e)}).encode('utf-8'))
                    return
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({"success": True, "localOnly": True}).encode('utf-8'))
            return

        elif path == '/api/upload-database/reset':
            if self._get_request_role() != 'ikg':
                self._set_headers(403, 'application/json')
                self.wfile.write(json.dumps({"success": False, "error": "Forbidden", "message": "Akses ditolak (403): Upload Database Baru hanya untuk Inventori Kontrol & Gudang."}).encode('utf-8'))
                return
            expected = int(payload.get('expected_count') or 0)
            if expected < 1:
                self._set_headers(400, 'application/json')
                self.wfile.write(json.dumps({"success": False, "message": "Validasi gagal: jumlah SKU baru harus >= 1."}).encode('utf-8'))
                return
            if SUPABASE_ENABLED:
                try:
                    sb_clear_all_transactions_and_materials()
                    ACTIVE_PICK_LIGHTS = []
                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps({"success": True, "reset": True}).encode('utf-8'))
                    return
                except Exception as e:
                    self._set_headers(500, 'application/json')
                    self.wfile.write(json.dumps({"success": False, "message": str(e)}).encode('utf-8'))
                    return
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({"success": True, "reset": True}).encode('utf-8'))
            return

        elif path == '/api/upload-database/batch':
            if self._get_request_role() != 'ikg':
                self._set_headers(403, 'application/json')
                self.wfile.write(json.dumps({"success": False, "error": "Forbidden"}).encode('utf-8'))
                return
            raw_items = payload.get('items') or []
            rows = [r for r in (_sb_normalize_material(it) for it in raw_items) if r]
            if not rows:
                self._set_headers(400, 'application/json')
                self.wfile.write(json.dumps({"success": False, "message": "Batch kosong atau tidak memiliki Stock Code valid."}).encode('utf-8'))
                return
            if SUPABASE_ENABLED:
                try:
                    sb_request('/rest/v1/materials?on_conflict=stock_code', method='POST', body=rows, extra_headers={'Prefer': 'resolution=merge-duplicates,return=minimal'})
                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps({"success": True, "inserted": len(rows)}).encode('utf-8'))
                    return
                except Exception as e:
                    self._set_headers(500, 'application/json')
                    self.wfile.write(json.dumps({"success": False, "message": str(e)}).encode('utf-8'))
                    return
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({"success": True, "inserted": len(rows)}).encode('utf-8'))
            return

        elif path == '/api/upload-database/finalize':
            if self._get_request_role() != 'ikg':
                self._set_headers(403, 'application/json')
                self.wfile.write(json.dumps({"success": False, "error": "Forbidden"}).encode('utf-8'))
                return
            now_wib = _wib_now()
            if SUPABASE_ENABLED:
                try:
                    _, _, h_tot = sb_request('/rest/v1/materials?select=stock_code', extra_headers={'Range': '0-0', 'Prefer': 'count=exact'})
                    _, _, h_avail = sb_request('/rest/v1/materials?select=stock_code&soh=gt.0', extra_headers={'Range': '0-0', 'Prefer': 'count=exact'})
                    total_skus = sb_parse_total(h_tot)
                    avail_skus = sb_parse_total(h_avail)
                    rak_maket = sb_fetch_rak_maket()
                    sb_request('/rest/v1/app_meta?on_conflict=key', method='POST', body=[{
                        'key': 'database_state',
                        'value': {
                            'db_replaced': True,
                            'total_skus': total_skus,
                            'available_skus': avail_skus,
                            'last_updated_iso': now_wib['iso_full'],
                            'last_updated_wib': now_wib['wib_label'],
                            'source': str(payload.get('filename') or 'Uploaded Database')
                        },
                        'updated_at': datetime.now(timezone.utc).isoformat()
                    }], extra_headers={'Prefer': 'resolution=merge-duplicates,return=minimal'})
                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps({
                        "success": True,
                        "count": total_skus,
                        "available_count": avail_skus,
                        "transactions_cleared": True,
                        "last_updated_wib": now_wib['wib_label'],
                        "rak_maket": rak_maket
                    }).encode('utf-8'))
                    return
                except Exception as e:
                    self._set_headers(500, 'application/json')
                    self.wfile.write(json.dumps({"success": False, "message": str(e)}).encode('utf-8'))
                    return
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({"success": True, "last_updated_wib": now_wib['wib_label']}).encode('utf-8'))
            return

        elif path == '/api/upload-database':
            # Strict RBAC: ONLY Inventori Kontrol & Gudang (ikg)
            role = self._get_request_role()
            if role != 'ikg':
                self._set_headers(403, 'application/json')
                self.wfile.write(json.dumps({
                    "success": False,
                    "error": "Forbidden",
                    "message": "Akses ditolak (403): Fitur Upload Database Baru hanya untuk peran Inventori Kontrol & Gudang."
                }).encode('utf-8'))
                return

            new_items = payload.get('items', [])
            if not isinstance(new_items, list) or len(new_items) == 0:
                self._set_headers(400, 'application/json')
                self.wfile.write(json.dumps({
                    "success": False,
                    "message": "Validasi gagal: file database kosong atau format data tidak valid. Data lama tidak dihapus."
                }).encode('utf-8'))
                return

            if SUPABASE_ENABLED:
                try:
                    sb_rows = [r for r in (_sb_normalize_material(it) for it in new_items) if r]
                    if not sb_rows:
                        self._set_headers(400, 'application/json')
                        self.wfile.write(json.dumps({"success": False, "message": "Validasi gagal: tidak ada baris Stock Code valid."}).encode('utf-8'))
                        return
                    sb_clear_all_transactions_and_materials()
                    for i in range(0, len(sb_rows), 500):
                        sb_request('/rest/v1/materials?on_conflict=stock_code', method='POST', body=sb_rows[i:i+500], extra_headers={'Prefer': 'resolution=merge-duplicates,return=minimal'})
                    now_wib = _wib_now()
                    avail_skus = sum(1 for r in sb_rows if r['soh'] > 0)
                    sb_request('/rest/v1/app_meta?on_conflict=key', method='POST', body=[{
                        'key': 'database_state',
                        'value': {
                            'db_replaced': True,
                            'total_skus': len(sb_rows),
                            'available_skus': avail_skus,
                            'last_updated_iso': now_wib['iso_full'],
                            'last_updated_wib': now_wib['wib_label'],
                            'source': str(payload.get('filename') or 'Uploaded Database')
                        },
                        'updated_at': datetime.now(timezone.utc).isoformat()
                    }], extra_headers={'Prefer': 'resolution=merge-duplicates,return=minimal'})
                    rak_maket = sb_fetch_rak_maket()
                    ACTIVE_PICK_LIGHTS = []
                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps({
                        "success": True,
                        "message": f"Full Reset & Replace Supabase berhasil ({len(sb_rows)} SKU dimuat).",
                        "count": len(sb_rows),
                        "available_count": avail_skus,
                        "transactions_cleared": True,
                        "last_updated_wib": now_wib['wib_label'],
                        "rak_maket": rak_maket
                    }).encode('utf-8'))
                    return
                except Exception as e:
                    self._set_headers(500, 'application/json')
                    self.wfile.write(json.dumps({"success": False, "message": str(e)}).encode('utf-8'))
                    return

            # Offline fallback JSON mode
            validated_items = []
            for idx, it in enumerate(new_items):
                if not isinstance(it, dict):
                    continue
                sc = str(it.get('stock_code') or it.get('Stock Code') or '').strip()
                if not sc:
                    continue
                item_copy = dict(it)
                item_copy['id'] = len(validated_items) + 1
                item_copy['stock_code'] = sc
                item_copy['Stock Code'] = sc
                validated_items.append(item_copy)

            if len(validated_items) == 0:
                self._set_headers(400, 'application/json')
                self.wfile.write(json.dumps({
                    "success": False,
                    "message": "Validasi gagal: tidak ditemukan baris dengan kolom Stock Code yang valid. Data lama dipertahankan."
                }).encode('utf-8'))
                return

            # Full Reset & Replace (preserve rbac_accounts, users, and rak_maket.json!)
            now_dt = datetime.now()
            last_updated_wib = now_dt.strftime('%H.%M WIB')

            save_json(ITEMS_FILE, validated_items)

            shared_db = load_json(SHARED_DB_FILE, {"transaction_logs": [], "users": [], "ir_list": []})
            shared_db["transaction_logs"] = []
            shared_db["ir_list"] = []
            shared_db["notifications"] = []
            shared_db["db_replaced"] = True
            shared_db["last_updated_iso"] = now_dt.isoformat()
            shared_db["last_updated_wib"] = last_updated_wib
            save_json(SHARED_DB_FILE, shared_db)

            # Turn off any active stale Pick-to-Light indicator from old transactions
            ACTIVE_PICK_LIGHTS = []

            soh_avail = sum(1 for x in validated_items if float(x.get('soh') or 0) > 0)
            print(f"[Upload Database FULL RESET] Replaced with {len(validated_items)} SKUs (SOH>0: {soh_avail}) | All old transactions cleared at {last_updated_wib}", flush=True)

            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({
                "success": True,
                "message": f"Full Reset & Replace berhasil ({len(validated_items)} SKU dimuat, riwayat transaksi lama direset ke 0).",
                "count": len(validated_items),
                "available_count": soh_avail,
                "transactions_cleared": True,
                "last_updated_wib": last_updated_wib
            }).encode('utf-8'))
            return

        elif path == '/api/users':
            users_list = payload.get('users', [])
            if not isinstance(users_list, list):
                self._set_headers(400, 'application/json')
                self.wfile.write(json.dumps({"success": False, "message": "Format user list tidak valid"}).encode('utf-8'))
                return

            shared_db = load_json(SHARED_DB_FILE, {"transaction_logs": [], "users": []})
            shared_db["users"] = users_list
            save_json(SHARED_DB_FILE, shared_db)

            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({
                "success": True,
                "message": f"Data user berhasil disimpan ({len(users_list)} users)",
                "count": len(users_list)
            }).encode('utf-8'))
            return

        elif path == '/api/rak-maket':
            if self._get_request_role() != 'ikg':
                self._set_headers(403, 'application/json')
                self.wfile.write(json.dumps({"success": False, "error": "Forbidden", "message": "Hanya Inventori Kontrol & Gudang yang dapat menyimpan Rak Maket."}).encode('utf-8'))
                return
            slots = payload.get('slots', [])
            if not isinstance(slots, list) or len(slots) == 0:
                self._set_headers(400, 'application/json')
                self.wfile.write(json.dumps({"success": False, "message": "Format konfigurasi Rak Maket tidak valid"}).encode('utf-8'))
                return
            if SUPABASE_ENABLED:
                try:
                    upsert_rows = [{
                        'slot_code': str(s.get('id') or s.get('slot_code')),
                        'nama_rak': str(s.get('rak') or s.get('nama_rak') or 'Rak A'),
                        'tingkat': int(s.get('tingkat') or 1),
                        'stock_code_min': str(s.get('sc_start') or s.get('stock_code_min') or '1').strip(),
                        'stock_code_max': str(s.get('sc_end') or s.get('stock_code_max') or '999999').strip(),
                        'aktif': s.get('aktif') is not False,
                        'pin_slot': int(s.get('hw_rack') or s.get('pin_slot') or 5),
                        'updated_at': datetime.now(timezone.utc).isoformat()
                    } for s in slots]
                    sb_request('/rest/v1/rak_maket?on_conflict=slot_code', method='POST', body=upsert_rows, extra_headers={'Prefer': 'resolution=merge-duplicates,return=minimal'})
                    refreshed = sb_fetch_rak_maket()
                    save_json(RAK_MAKET_FILE, refreshed)
                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps({"success": True, "count": len(refreshed), "slots": refreshed, "message": "Konfigurasi Rak Maket berhasil disimpan di Supabase."}).encode('utf-8'))
                    return
                except Exception as e:
                    self._set_headers(500, 'application/json')
                    self.wfile.write(json.dumps({"success": False, "message": str(e)}).encode('utf-8'))
                    return
            save_json(RAK_MAKET_FILE, slots)
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({"success": True, "count": len(slots), "slots": slots, "message": "Konfigurasi Rak Maket berhasil disimpan"}).encode('utf-8'))
            return

        elif path == '/api/accounts':
            role = self._get_request_role()
            if role != 'ikg':
                self._set_headers(403, 'application/json')
                self.wfile.write(json.dumps({
                    "success": False,
                    "error": "Forbidden",
                    "message": "Akses ditolak (403): Pengelolaan akun hanya untuk peran Inventori Kontrol & Gudang."
                }).encode('utf-8'))
                return
            accounts_list = payload.get('accounts', [])
            if not isinstance(accounts_list, list) or len(accounts_list) == 0:
                self._set_headers(400, 'application/json')
                self.wfile.write(json.dumps({"success": False, "message": "Format data akun tidak valid"}).encode('utf-8'))
                return
            if SUPABASE_ENABLED:
                try:
                    upsert_rows = []
                    for a in accounts_list:
                        uname = str(a.get('username') or '').strip().lower()
                        if not uname:
                            continue
                        rc = str(a.get('role') or a.get('role_code') or 'user').strip().lower()
                        upsert_rows.append({
                            'nama': str(a.get('nama') or uname).strip(),
                            'username': uname,
                            'password': str(a.get('password') or 'admin123'),
                            'peran': ROLE_LABELS_MAP.get(rc, str(a.get('peran') or 'User')),
                            'role_code': rc,
                            'bidang': str(a.get('bidang') or 'Mesin 1').strip(),
                            'aktif': a.get('active') is not False,
                            'updated_at': datetime.now(timezone.utc).isoformat()
                        })
                    sb_request('/rest/v1/akun_pengguna?on_conflict=username', method='POST', body=upsert_rows, extra_headers={'Prefer': 'resolution=merge-duplicates,return=minimal'})
                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps({"success": True, "count": len(upsert_rows), "message": "Data akun berhasil disimpan di Supabase."}).encode('utf-8'))
                    return
                except Exception as e:
                    self._set_headers(500, 'application/json')
                    self.wfile.write(json.dumps({"success": False, "message": str(e)}).encode('utf-8'))
                    return
            shared_db = load_json(SHARED_DB_FILE, {"transaction_logs": [], "users": []})
            shared_db["rbac_accounts"] = accounts_list
            save_json(SHARED_DB_FILE, shared_db)
            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({"success": True, "count": len(accounts_list), "message": "Data akun berhasil disimpan"}).encode('utf-8'))
            return

        elif path == '/api/reset-logs':
            if self._get_request_role() != 'ikg':
                self._set_headers(403, 'application/json')
                self.wfile.write(json.dumps({"success": False, "error": "Forbidden"}).encode('utf-8'))
                return
            if SUPABASE_ENABLED:
                try:
                    sb_request('/rest/v1/riwayat_status?id=gt.0', method='DELETE', extra_headers={'Prefer': 'return=minimal'})
                    sb_request('/rest/v1/rincian_pengeluaran?id=gt.0', method='DELETE', extra_headers={'Prefer': 'return=minimal'})
                    sb_request('/rest/v1/pengeluaran?id=gt.0', method='DELETE', extra_headers={'Prefer': 'return=minimal'})
                    self._set_headers(200, 'application/json')
                    self.wfile.write(json.dumps({"success": True, "message": "Riwayat transaksi berhasil direset di Supabase"}).encode('utf-8'))
                    return
                except Exception as e:
                    self._set_headers(500, 'application/json')
                    self.wfile.write(json.dumps({"success": False, "message": str(e)}).encode('utf-8'))
                    return
            shared_db = load_json(SHARED_DB_FILE, {"transaction_logs": [], "users": []})
            shared_db["transaction_logs"] = []
            save_json(SHARED_DB_FILE, shared_db)

            self._set_headers(200, 'application/json')
            self.wfile.write(json.dumps({"success": True, "message": "Riwayat transaksi berhasil direset"}).encode('utf-8'))
            return

        else:
            self._set_headers(404, 'application/json')
            self.wfile.write(json.dumps({"error": "Endpoint not found"}).encode('utf-8'))
            return

def run_server():
    server_address = (HOST, PORT)
    ThreadingHTTPServer.allow_reuse_address = True
    httpd = ThreadingHTTPServer(server_address, CapstoneRequestHandler)
    
    # Inisialisasi Persistent USB Serial Bridge (COM7)
    init_serial_bridge()

    # Inisialisasi Universal Cloud Relay Bridge (Vercel ke Hardware COM7)
    init_cloud_relay_bridge()

    print("============================================================")
    print(" Capstone Smart Warehouse Dashboard Backend Server Active! ")
    print(f" Server listening on host {HOST}:{PORT}")
    print(f" Local URL       : http://localhost:{PORT}")
    print(f" Hotspot Gateway : http://192.168.137.1:{PORT}")
    print(f" Status Endpoint : http://192.168.137.1:{PORT}/api/pick-to-light/status")
    print(f" Test URL (LED 7): http://192.168.137.1:{PORT}/api/pick-to-light/test")
    print(f" Serial Port     : {SERIAL_PORT_NAME or 'Tidak terhubung'}")
    print(f" Serving static  : {FRONTEND_DIR}")
    print("============================================================")
    while True:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nStopping server...")
            close_serial_bridge()
            httpd.server_close()
            break
        except Exception as e:
            print(f"[HTTP Server Error] {e}. Restarting server loop in 1s...")
            time.sleep(1)

if __name__ == '__main__':
    run_server()

