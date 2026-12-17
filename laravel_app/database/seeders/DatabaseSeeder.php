<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\WarehouseUser;
use App\Models\Transaction;
use App\Models\Material;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database with Capstone Smart Warehouse initial data.
     */
    public function run(): void
    {
        $baseDir = dirname(base_path());
        $sharedDbPath = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'shared_db.json';
        $sampleItemsPath = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'sample_items.json';

        // 1. Seed Warehouse Users
        if (file_exists($sharedDbPath)) {
            $sharedData = json_decode(file_get_contents($sharedDbPath), true);
            if (!empty($sharedData['users'])) {
                foreach ($sharedData['users'] as $u) {
                    WarehouseUser::firstOrCreate(
                        ['nama' => $u['nama'] ?? 'User'],
                        [
                            'nip' => $u['nip'] ?? null,
                            'role' => $u['role'] ?? 'teknisi',
                            'bidang' => $u['bidang'] ?? 'Operasional Gudang',
                            'unit' => $u['unit'] ?? 'Unit 1&2',
                            'wa' => $u['wa'] ?? '081234567890'
                        ]
                    );
                }
            }

            // 2. Seed Existing Transactions
            if (!empty($sharedData['transaction_logs'])) {
                foreach ($sharedData['transaction_logs'] as $tx) {
                    $txCode = $tx['tx_code'] ?? ($tx['kodeTx'] ?? null);
                    if ($txCode) {
                        Transaction::firstOrCreate(
                            ['tx_code' => $txCode],
                            [
                                'stock_code' => $tx['stock_code'] ?? ($tx['stockCode'] ?? '-'),
                                'nama_material' => $tx['namaMaterial'] ?? ($tx['item_name'] ?? 'Material'),
                                'qty' => (int)($tx['qty'] ?? ($tx['jumlah'] ?? 1)),
                                'satuan' => $tx['unit'] ?? ($tx['satuan'] ?? 'PCS'),
                                'binloc' => $tx['binloc'] ?? '-',
                                'bidang' => $tx['bidangKerja'] ?? ($tx['bidang'] ?? 'Umum'),
                                'user_name' => $tx['teknisi'] ?? ($tx['user_name'] ?? 'User'),
                                'helper_name' => $tx['helper'] ?? ($tx['helper_name'] ?? 'Helper'),
                                'keperluan' => $tx['tx_type'] ?? ($tx['keperluan'] ?? 'Urgent (Tanpa IR)'),
                                'user_signature' => $tx['user_signature'] ?? null,
                                'helper_signature' => $tx['helper_signature'] ?? null,
                                'status' => $tx['status'] ?? 'Belum Terbit',
                                'created_at' => $tx['date'] ?? ($tx['waktu'] ?? now()),
                                'updated_at' => now(),
                            ]
                        );
                    }
                }
            }
        }

        // 3. Seed Fast Sample Materials (Top 250 Materials)
        if (file_exists($sampleItemsPath)) {
            $items = json_decode(file_get_contents($sampleItemsPath), true);
            if (is_array($items)) {
                $count = 0;
                foreach ($items as $item) {
                    Material::firstOrCreate(
                        ['stock_code' => (string)($item['stock_code'] ?? ($item['stockCode'] ?? ''))],
                        [
                            'nama_material' => $item['nama_material'] ?? ($item['item_name'] ?? 'Material'),
                            'soh' => (int)($item['soh'] ?? 0),
                            'satuan' => $item['satuan'] ?? ($item['unit'] ?? 'PCS'),
                            'binloc' => $item['binloc'] ?? '-',
                            'bidang' => $item['bidang'] ?? '-',
                            'kondisi' => $item['kondisi'] ?? 'Baik'
                        ]
                    );
                    $count++;
                    if ($count >= 250) break; // Cukup 250 material inti untuk benchmark DB, katalog utama tetap stream 25.820 SKU
                }
            }
        }
    }
}
