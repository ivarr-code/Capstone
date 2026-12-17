<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\WarehouseUser;

class UserController extends Controller
{
    /**
     * Get all warehouse contact users:
     * Endpoint: GET /api/users
     */
    public function index()
    {
        $users = WarehouseUser::whereNull('username')->get();
        return response()->json([
            'success' => true,
            'count' => $users->count(),
            'users' => $users
        ]);
    }

    /**
     * Update/Save warehouse contact users:
     * Endpoint: POST /api/users
     */
    public function store(Request $request)
    {
        $usersList = $request->input('users', []);
        if (!is_array($usersList)) {
            return response()->json(['success' => false, 'message' => 'Format user list tidak valid'], 400);
        }

        // Preserve RBAC login accounts (rows with username), replace contact list rows
        WarehouseUser::whereNull('username')->delete();
        foreach ($usersList as $u) {
            WarehouseUser::create([
                'nama' => $u['nama'] ?? 'User',
                'username' => null,
                'password' => null,
                'nip' => $u['nip'] ?? null,
                'role' => $u['role'] ?? 'teknisi',
                'bidang' => $u['bidang'] ?? 'Operasional Gudang',
                'unit' => $u['unit'] ?? 'Unit 1&2',
                'wa' => $u['wa'] ?? '081234567890',
                'is_active' => true,
            ]);
        }

        $baseDir = dirname(base_path());
        $sharedDbPath = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'shared_db.json';
        if (file_exists($sharedDbPath)) {
            $sharedData = json_decode(file_get_contents($sharedDbPath), true) ?: ['transaction_logs' => [], 'users' => []];
            $sharedData['users'] = $usersList;
            file_put_contents($sharedDbPath, json_encode($sharedData, JSON_PRETTY_PRINT));
        }

        return response()->json([
            'success' => true,
            'message' => 'Data user berhasil disimpan di database Laravel (' . count($usersList) . ' users)',
            'count' => count($usersList)
        ]);
    }

    /**
     * Get RBAC login accounts stored in warehouse_users (IKG / Admin ONLY):
     * Endpoint: GET /api/accounts
     */
    public function accountsIndex(Request $request)
    {
        $role = strtolower(trim((string)$request->header('X-User-Role', '')));
        if ($role !== 'ikg') {
            return response()->json([
                'success' => false,
                'error' => 'Forbidden',
                'message' => 'Akses ditolak (403): Manajemen Akun hanya untuk peran Inventori Kontrol & Gudang.',
            ], 403);
        }

        $accounts = WarehouseUser::whereNotNull('username')->get()->map(function ($u) {
            return [
                'username' => $u->username,
                'password' => $u->password,
                'nama' => $u->nama,
                'role' => $u->role,
                'bidang' => $u->bidang,
                'active' => (bool)$u->is_active,
            ];
        });

        return response()->json([
            'success' => true,
            'count' => $accounts->count(),
            'accounts' => $accounts,
        ]);
    }

    /**
     * Save RBAC login accounts into warehouse_users table (IKG / Admin ONLY):
     * Endpoint: POST /api/accounts
     */
    public function accountsStore(Request $request)
    {
        $role = strtolower(trim((string)$request->header('X-User-Role', '')));
        if ($role !== 'ikg') {
            return response()->json([
                'success' => false,
                'error' => 'Forbidden',
                'message' => 'Akses ditolak (403): Pengelolaan akun hanya untuk peran Inventori Kontrol & Gudang.',
            ], 403);
        }

        $accounts = $request->input('accounts', []);
        if (!is_array($accounts)) {
            return response()->json(['success' => false, 'message' => 'Format daftar akun tidak valid'], 400);
        }

        WarehouseUser::whereNotNull('username')->delete();
        foreach ($accounts as $acc) {
            $uname = trim((string)($acc['username'] ?? ''));
            if ($uname === '') {
                continue;
            }
            WarehouseUser::create([
                'nama' => $acc['nama'] ?? $uname,
                'username' => strtolower($uname),
                'password' => $acc['password'] ?? 'admin123',
                'role' => $acc['role'] ?? 'user',
                'bidang' => $acc['bidang'] ?? 'Mesin 1',
                'unit' => 'UP Paiton',
                'wa' => '-',
                'is_active' => isset($acc['active']) ? (bool)$acc['active'] : true,
            ]);
        }

        return response()->json([
            'success' => true,
            'count' => count($accounts),
            'message' => 'Daftar akun RBAC berhasil disinkronkan ke basis data SQLite Laravel.',
        ]);
    }
}
