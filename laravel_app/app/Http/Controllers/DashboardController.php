<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Material;
use App\Models\Transaction;
use App\Models\WarehouseUser;

class DashboardController extends Controller
{
    /**
     * Render the main Smart Warehouse dashboard Blade view.
     */
    public function index()
    {
        $totalSku = Material::count();
        $totalSoh = Material::sum('soh');
        $totalTx = Transaction::count();
        $usersCount = WarehouseUser::count();

        return view('dashboard.index', compact('totalSku', 'totalSoh', 'totalTx', 'usersCount'));
    }

    /**
     * Stream or return the 25,820 SKU catalog with zero-latency.
     * Endpoint: GET /api/data
     */
    public function getData()
    {
        $baseDir = dirname(base_path());
        $sampleItemsPath = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'sample_items.json';
        $sharedDbPath = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'shared_db.json';

        if (file_exists($sampleItemsPath)) {
            $items = json_decode(file_get_contents($sampleItemsPath), true);
            if (!is_array($items)) $items = [];
            $shared = file_exists($sharedDbPath)
                ? (json_decode(file_get_contents($sharedDbPath), true) ?: [])
                : [];

            return response()->json([
                'items' => $items,
                'logs' => $shared['transaction_logs'] ?? [],
                'users' => $shared['users'] ?? [],
                'ir_list' => $shared['ir_list'] ?? [],
                'db_replaced' => (bool)($shared['db_replaced'] ?? false),
                'last_updated_wib' => $shared['last_updated_wib'] ?? '',
            ], 200, [
                'Cache-Control' => 'no-cache, no-store, must-revalidate',
                'Access-Control-Allow-Origin' => '*'
            ]);
        }

        // Fallback to Eloquent query
        $materials = Material::limit(1000)->get();
        return response()->json([
            'items' => $materials,
            'logs' => Transaction::orderBy('id', 'desc')->get(),
            'users' => WarehouseUser::whereNull('username')->get(),
            'db_replaced' => false,
            'last_updated_wib' => '',
        ]);
    }

    /**
     * Return shared database (transactions and users).
     * Endpoint: GET /api/shared-db
     */
    public function getSharedDb()
    {
        $baseDir = dirname(base_path());
        $sharedDbPath = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'shared_db.json';

        if (file_exists($sharedDbPath)) {
            return response()->file($sharedDbPath, [
                'Content-Type' => 'application/json',
                'Cache-Control' => 'no-cache, no-store, must-revalidate',
                'Access-Control-Allow-Origin' => '*'
            ]);
        }

        return response()->json([
            'transaction_logs' => Transaction::orderBy('id', 'desc')->get(),
            'users' => WarehouseUser::all()
        ]);
    }

    /**
     * Full Reset & Replace Database Upload (ONLY Inventori Kontrol & Gudang / ikg).
     * Endpoint: POST /api/upload-database
     */
    public function uploadDatabase(Request $request)
    {
        $role = strtolower(trim((string)$request->header('X-User-Role', '')));
        if ($role !== 'ikg') {
            return response()->json([
                'success' => false,
                'error' => 'Forbidden',
                'message' => 'Akses ditolak (403): Fitur Upload Database Baru hanya untuk peran Inventori Kontrol & Gudang.',
            ], 403);
        }

        $rawItems = $request->input('items', []);
        if (!is_array($rawItems) || count($rawItems) === 0) {
            return response()->json([
                'success' => false,
                'message' => 'Validasi gagal: file database kosong atau format data tidak valid. Data lama tidak dihapus.',
            ], 400);
        }

        // Safe Reset: validate every item before deleting old data
        $validated = [];
        $sohAvail = 0;
        foreach ($rawItems as $it) {
            if (!is_array($it)) continue;
            $sc = trim((string)($it['stock_code'] ?? $it['Stock Code'] ?? ''));
            if ($sc === '') continue;
            $it['id'] = count($validated) + 1;
            $it['stock_code'] = $sc;
            $it['Stock Code'] = $sc;
            $soh = (int)round((float)($it['soh'] ?? $it['Stok SOH'] ?? 0));
            if ($soh > 0) $sohAvail++;
            $validated[] = $it;
        }

        if (count($validated) === 0) {
            return response()->json([
                'success' => false,
                'message' => 'Validasi gagal: tidak ada baris dengan Stock Code valid. Data lama dipertahankan.',
            ], 400);
        }

        $nowWib = now()->setTimezone('Asia/Jakarta')->format('H.i') . ' WIB';
        $baseDir = dirname(base_path());
        $sampleItemsPath = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'sample_items.json';
        $sharedDbPath = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'shared_db.json';

        // 1. Replace JSON Master & clear transactions in shared_db.json (preserve rbac_accounts, users, rak_maket.json!)
        file_put_contents($sampleItemsPath, json_encode($validated, JSON_UNESCAPED_UNICODE));
        $sharedData = file_exists($sharedDbPath)
            ? (json_decode(file_get_contents($sharedDbPath), true) ?: ['transaction_logs' => [], 'users' => [], 'ir_list' => []])
            : ['transaction_logs' => [], 'users' => [], 'ir_list' => []];
        $sharedData['transaction_logs'] = [];
        $sharedData['ir_list'] = [];
        $sharedData['notifications'] = [];
        $sharedData['db_replaced'] = true;
        $sharedData['last_updated_iso'] = now()->toIso8601String();
        $sharedData['last_updated_wib'] = $nowWib;
        file_put_contents($sharedDbPath, json_encode($sharedData, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));

        // 2. Clear SQLite transactions table & sync materials table (DO NOT touch warehouse_users!)
        try {
            Transaction::query()->delete();
            Material::query()->delete();
            $nowTs = now();
            $batch = [];
            foreach ($validated as $it) {
                $batch[] = [
                    'stock_code' => $it['stock_code'],
                    'name' => mb_substr((string)($it['name'] ?? 'Material'), 0, 255),
                    'brand' => mb_substr((string)($it['brand'] ?? '-'), 0, 100),
                    'description' => (string)($it['description'] ?? '-'),
                    'soh' => max(0, (int)round((float)($it['soh'] ?? 0))),
                    'unit' => mb_substr((string)($it['unit'] ?? 'PCS'), 0, 50),
                    'binloc' => mb_substr((string)($it['binloc'] ?? 'NO_BIN'), 0, 100),
                    'warehouse_unit' => mb_substr((string)($it['warehouse_unit'] ?? $it['unit_kerja'] ?? 'GP03'), 0, 50),
                    'bidang' => mb_substr((string)($it['bidang'] ?? 'Umum'), 0, 120),
                    'kondisi' => mb_substr((string)($it['kondisi'] ?? 'Baik'), 0, 50),
                    'created_at' => $nowTs,
                    'updated_at' => $nowTs,
                ];
                if (count($batch) >= 500) {
                    Material::insert($batch);
                    $batch = [];
                }
            }
            if (count($batch) > 0) {
                Material::insert($batch);
            }
        } catch (\Throwable $e) {
            // JSON persistence already succeeded cleanly
        }

        return response()->json([
            'success' => true,
            'message' => 'Full Reset & Replace berhasil (' . count($validated) . ' SKU dimuat, riwayat transaksi lama direset ke 0).',
            'count' => count($validated),
            'available_count' => $sohAvail,
            'transactions_cleared' => true,
            'last_updated_wib' => $nowWib,
        ]);
    }

    /**
     * Protected ROP endpoint (ONLY Inventori Kontrol & Gudang and Rendal).
     * Endpoint: GET /api/rop
     */
    public function getRopStatus(Request $request)
    {
        $role = strtolower(trim((string)$request->header('X-User-Role', '')));
        if (!in_array($role, ['ikg', 'rendal'], true)) {
            return response()->json([
                'success' => false,
                'error' => 'Forbidden',
                'message' => 'Akses ditolak (403): Halaman ROP hanya untuk peran Inventori Kontrol & Gudang atau Rendal.',
            ], 403);
        }

        return response()->json([
            'success' => true,
            'role' => $role,
            'message' => 'Akses ROP diizinkan.',
        ]);
    }
}

