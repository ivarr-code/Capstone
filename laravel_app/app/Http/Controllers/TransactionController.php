<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use App\Models\Transaction;
use App\Models\Material;

class TransactionController extends Controller
{
    protected string $hardwareBridgeUrl = 'http://127.0.0.1:8090';

    /**
     * Handle taking an item (Urgent Flow):
     * 1. Save to SQLite Eloquent Transaction model (status: IR belum terbit + initial status_history).
     * 2. Decrement SOH in Material model.
     * 3. Sync to database/shared_db.json.
     * 4. Relay to USB Serial Bridge (COM7) for ESP32 Pick-to-Light actuator.
     */
    public function takeItem(Request $request)
    {
        $payload = $request->all();

        $stockCode = $payload['stockCode'] ?? ($payload['stock_code'] ?? '-');
        $namaMaterial = $payload['namaMaterial'] ?? ($payload['item_name'] ?? 'Material');
        $qty = (int)($payload['qtyTaken'] ?? ($payload['qty'] ?? ($payload['jumlah'] ?? 1)));
        $binloc = $payload['binloc'] ?? ($payload['binLoc'] ?? '-');
        $bidang = $payload['userBidang'] ?? ($payload['bidang'] ?? ($payload['bidangKerja'] ?? 'Mesin 1'));
        $teknisi = $payload['userName'] ?? ($payload['teknisi'] ?? ($payload['user_name'] ?? 'User'));
        $helper = $payload['helperName'] ?? ($payload['helper'] ?? ($payload['helper_name'] ?? '-'));
        $recordedBy = $payload['recordedBy'] ?? ($payload['recorded_by'] ?? $teknisi);
        $keperluan = $payload['keperluan'] ?? ($payload['tx_type'] ?? 'Urgent (Tanpa IR)');
        $userSignature = $payload['userSignature'] ?? ($payload['signature'] ?? ($payload['user_signature'] ?? null));
        $helperSignature = $payload['helperSignature'] ?? ($payload['helper_signature'] ?? null);
        $txCode = $payload['txCode'] ?? ($payload['tx_code'] ?? ('TX-' . rand(100000, 999999)));

        $nowStr = now()->format('Y-m-d H:i:s');
        $initialHistory = [
            [
                'status_sebelum' => 'Dibuat',
                'status_sesudah' => 'IR belum terbit',
                'waktu' => $nowStr,
                'petugas' => $recordedBy,
            ]
        ];

        // 1. Eloquent Save
        $tx = Transaction::create([
            'tx_code' => $txCode,
            'stock_code' => $stockCode,
            'nama_material' => $namaMaterial,
            'qty' => $qty,
            'satuan' => $payload['satuan'] ?? 'PCS',
            'binloc' => $binloc,
            'bidang' => $bidang,
            'user_name' => $teknisi,
            'helper_name' => $helper,
            'recorded_by' => $recordedBy,
            'keperluan' => $keperluan,
            'user_signature' => $userSignature,
            'helper_signature' => $helperSignature,
            'status' => 'IR belum terbit',
            'ir_number' => null,
            'ir_date' => null,
            'bon_number' => null,
            'status_history' => $initialHistory,
        ]);

        // 2. Decrement SOH in Material
        $mat = Material::where('stock_code', $stockCode)->first();
        if ($mat && $mat->soh >= $qty) {
            $mat->decrement('soh', $qty);
        }

        // 3. Sync file database/shared_db.json
        $baseDir = dirname(base_path());
        $sharedDbPath = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'shared_db.json';
        if (file_exists($sharedDbPath)) {
            $sharedData = json_decode(file_get_contents($sharedDbPath), true) ?: ['transaction_logs' => [], 'users' => []];
            $newTxLog = [
                'tx_code' => $txCode,
                'kodeTx' => $txCode,
                'created_iso' => now()->toIso8601String(),
                'date' => $nowStr,
                'waktu' => $nowStr,
                'stock_code' => $stockCode,
                'stockCode' => $stockCode,
                'item_name' => $namaMaterial,
                'namaMaterial' => $namaMaterial,
                'qty' => $qty,
                'jumlah' => $qty,
                'unit' => $payload['satuan'] ?? 'PCS',
                'user_name' => $teknisi,
                'teknisi' => $teknisi,
                'recorded_by' => $recordedBy,
                'helper_name' => $helper,
                'helper' => $helper,
                'bidang' => $bidang,
                'bidangKerja' => $bidang,
                'binloc' => $binloc,
                'warehouse_unit' => $payload['warehouse_unit'] ?? 'GP03',
                'tx_type' => $keperluan,
                'status' => 'IR belum terbit',
                'jenis' => 'IR belum terbit',
                'ir_number' => '',
                'ir_date' => '',
                'bon_number' => '',
                'user_signature' => $userSignature,
                'helper_signature' => $helperSignature,
                'status_history' => $initialHistory,
            ];
            array_unshift($sharedData['transaction_logs'], $newTxLog);
            file_put_contents($sharedDbPath, json_encode($sharedData, JSON_PRETTY_PRINT));
        }

        // 4. Relay to local USB Serial Bridge for ESP32 hardware trigger
        $bridgeResponse = null;
        try {
            $res = Http::timeout(3.0)
                ->asJson()
                ->post("{$this->hardwareBridgeUrl}/api/take-item", $payload);
            if ($res->successful()) {
                $bridgeResponse = $res->json();
            }
        } catch (\Throwable $e) {
            $bridgeResponse = ['error' => $e->getMessage(), 'hardware_relay' => 'queued_or_offline'];
        }

        return response()->json([
            'success' => true,
            'message' => 'Transaksi berhasil dicatat oleh Laravel dan diteruskan ke IoT Hardware Relay',
            'txCode' => $txCode,
            'tx_id' => $tx->id,
            'status' => 'IR belum terbit',
            'hardware_relay' => $bridgeResponse,
        ]);
    }

    /**
     * Batch Input Data IR (IR belum terbit -> IR terbit, Issue belum selesai)
     * Endpoint: POST /api/transactions/input-ir
     */
    public function inputIrBatch(Request $request)
    {
        $txCodes = $request->input('tx_codes', []);
        $irNumber = trim((string)$request->input('ir_number', ''));
        $irDate = trim((string)$request->input('ir_date', now()->format('Y-m-d')));
        $bonNumber = trim((string)$request->input('bon_number', ''));
        $petugas = trim((string)$request->input('petugas', 'Admin Inventori & Gudang'));

        if (!is_array($txCodes) || count($txCodes) === 0 || $irNumber === '' || $bonNumber === '') {
            return response()->json(['success' => false, 'message' => 'Data IR dan daftar transaksi wajib diisi'], 422);
        }

        $nowStr = now()->format('Y-m-d H:i:s');
        $updated = 0;

        $records = Transaction::whereIn('tx_code', $txCodes)->get();
        foreach ($records as $tx) {
            $prev = $tx->status ?: 'IR belum terbit';
            $hist = is_array($tx->status_history) ? $tx->status_history : [];
            $hist[] = [
                'status_sebelum' => $prev,
                'status_sesudah' => 'IR terbit, Issue belum selesai',
                'waktu' => $nowStr,
                'petugas' => $petugas,
            ];
            $tx->status = 'IR terbit, Issue belum selesai';
            $tx->ir_number = $irNumber;
            $tx->ir_date = $irDate;
            $tx->bon_number = $bonNumber;
            $tx->status_history = $hist;
            $tx->save();
            $updated++;
        }

        $this->syncSharedDbBatch($txCodes, function (array $item) use ($irNumber, $irDate, $bonNumber, $nowStr, $petugas) {
            $prev = $item['status'] ?? 'IR belum terbit';
            $item['status'] = 'IR terbit, Issue belum selesai';
            $item['jenis'] = 'IR terbit, Issue belum selesai';
            $item['ir_number'] = $irNumber;
            $item['ir_date'] = $irDate;
            $item['bon_number'] = $bonNumber;
            if (!isset($item['status_history']) || !is_array($item['status_history'])) {
                $item['status_history'] = [];
            }
            $item['status_history'][] = [
                'status_sebelum' => $prev,
                'status_sesudah' => 'IR terbit, Issue belum selesai',
                'waktu' => $nowStr,
                'petugas' => $petugas,
            ];
            return $item;
        });

        return response()->json([
            'success' => true,
            'updated' => $updated,
            'status' => 'IR terbit, Issue belum selesai',
        ]);
    }

    /**
     * Batch Confirm Issue Complete (IR terbit, Issue belum selesai -> Closed)
     * Endpoint: POST /api/transactions/confirm-issue
     */
    public function confirmIssueBatch(Request $request)
    {
        $txCodes = $request->input('tx_codes', []);
        $petugas = trim((string)$request->input('petugas', 'Admin Inventori & Gudang'));

        if (!is_array($txCodes) || count($txCodes) === 0) {
            return response()->json(['success' => false, 'message' => 'Daftar transaksi wajib diisi'], 422);
        }

        $nowStr = now()->format('Y-m-d H:i:s');
        $updated = 0;

        $records = Transaction::whereIn('tx_code', $txCodes)->get();
        foreach ($records as $tx) {
            $prev = $tx->status ?: 'IR terbit, Issue belum selesai';
            $hist = is_array($tx->status_history) ? $tx->status_history : [];
            $hist[] = [
                'status_sebelum' => $prev,
                'status_sesudah' => 'Closed',
                'waktu' => $nowStr,
                'petugas' => $petugas,
            ];
            $tx->status = 'Closed';
            $tx->status_history = $hist;
            $tx->save();
            $updated++;
        }

        $this->syncSharedDbBatch($txCodes, function (array $item) use ($nowStr, $petugas) {
            $prev = $item['status'] ?? 'IR terbit, Issue belum selesai';
            $item['status'] = 'Closed';
            $item['jenis'] = 'Closed';
            $item['closed_at'] = $nowStr;
            if (!isset($item['status_history']) || !is_array($item['status_history'])) {
                $item['status_history'] = [];
            }
            $item['status_history'][] = [
                'status_sebelum' => $prev,
                'status_sesudah' => 'Closed',
                'waktu' => $nowStr,
                'petugas' => $petugas,
            ];
            return $item;
        });

        return response()->json([
            'success' => true,
            'updated' => $updated,
            'status' => 'Closed',
        ]);
    }

    /**
     * Cancel single transaction & rollback SOH.
     * Endpoint: POST /api/transactions/cancel
     */
    public function cancelTransaction(Request $request)
    {
        $txCode = trim((string)$request->input('tx_code', ''));
        if ($txCode === '') {
            return response()->json(['success' => false, 'message' => 'Kode transaksi kosong'], 422);
        }

        $tx = Transaction::where('tx_code', $txCode)->first();
        if ($tx) {
            $mat = Material::where('stock_code', $tx->stock_code)->first();
            if ($mat) {
                $mat->increment('soh', (int)$tx->qty);
            }
            $tx->delete();
        }

        $baseDir = dirname(base_path());
        $sharedDbPath = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'shared_db.json';
        if (file_exists($sharedDbPath)) {
            $sharedData = json_decode(file_get_contents($sharedDbPath), true) ?: ['transaction_logs' => [], 'users' => []];
            $sharedData['transaction_logs'] = array_values(array_filter(
                $sharedData['transaction_logs'] ?? [],
                fn($row) => ($row['tx_code'] ?? ($row['kodeTx'] ?? '')) !== $txCode
            ));
            file_put_contents($sharedDbPath, json_encode($sharedData, JSON_PRETTY_PRINT));
        }

        return response()->json(['success' => true, 'cancelled' => $txCode]);
    }

    protected function syncSharedDbBatch(array $txCodes, callable $mutator): void
    {
        $baseDir = dirname(base_path());
        $sharedDbPath = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'shared_db.json';
        if (!file_exists($sharedDbPath)) {
            return;
        }
        $sharedData = json_decode(file_get_contents($sharedDbPath), true) ?: ['transaction_logs' => [], 'users' => []];
        $logs = $sharedData['transaction_logs'] ?? [];
        foreach ($logs as $idx => $row) {
            $code = $row['tx_code'] ?? ($row['kodeTx'] ?? '');
            if (in_array($code, $txCodes, true)) {
                $logs[$idx] = $mutator($row);
            }
        }
        $sharedData['transaction_logs'] = $logs;
        file_put_contents($sharedDbPath, json_encode($sharedData, JSON_PRETTY_PRINT));
    }

    /**
     * Get transaction logs.
     * Endpoint: GET /api/transactions
     */
    public function getTransactions()
    {
        $transactions = Transaction::orderBy('id', 'desc')->get();
        return response()->json([
            'success' => true,
            'count' => $transactions->count(),
            'data' => $transactions
        ]);
    }

    /**
     * Reset all transactions.
     * Endpoint: POST /api/reset-logs
     */
    public function resetLogs()
    {
        Transaction::truncate();

        $baseDir = dirname(base_path());
        $sharedDbPath = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'shared_db.json';
        if (file_exists($sharedDbPath)) {
            $sharedData = json_decode(file_get_contents($sharedDbPath), true) ?: ['transaction_logs' => [], 'users' => []];
            $sharedData['transaction_logs'] = [];
            file_put_contents($sharedDbPath, json_encode($sharedData, JSON_PRETTY_PRINT));
        }

        try {
            Http::timeout(2.0)->post("{$this->hardwareBridgeUrl}/api/reset-logs", []);
        } catch (\Throwable $e) {}

        return response()->json([
            'success' => true,
            'message' => 'Riwayat transaksi berhasil direset'
        ]);
    }
}
