<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\TransactionController;
use App\Http\Controllers\PickToLightController;
use App\Http\Controllers\UserController;

/*
|--------------------------------------------------------------------------
| API Routes - Sistem Monitoring Pengeluaran Material Emergency (SIKAT)
|--------------------------------------------------------------------------
| Prefix: /api/
*/

// Katalog, Upload Full Reset, ROP & Shared DB
Route::get('/data', [DashboardController::class, 'getData']);
Route::get('/shared-db', [DashboardController::class, 'getSharedDb']);
Route::post('/upload-database', [DashboardController::class, 'uploadDatabase']);
Route::get('/rop', [DashboardController::class, 'getRopStatus']);

// Transaksi Pengambilan Barang & Alur Status 3 Tingkat (IR / Issue / Closed)
Route::post('/take-item', [TransactionController::class, 'takeItem']);
Route::get('/transactions', [TransactionController::class, 'getTransactions']);
Route::post('/transactions/input-ir', [TransactionController::class, 'inputIrBatch']);
Route::post('/transactions/confirm-issue', [TransactionController::class, 'confirmIssueBatch']);
Route::post('/transactions/cancel', [TransactionController::class, 'cancelTransaction']);
Route::post('/reset-logs', [TransactionController::class, 'resetLogs']);

// Pick-to-Light IoT Controller
Route::post('/pick-to-light/trigger', [PickToLightController::class, 'trigger']);
Route::get('/pick-to-light/status', [PickToLightController::class, 'status']);
Route::post('/pick-to-light/turn-off', [PickToLightController::class, 'turnOff']);
Route::post('/pick-to-light/test-slot', [PickToLightController::class, 'testSlot']);
Route::get('/pick-to-light/logs', [PickToLightController::class, 'getLogs']);
Route::get('/rak-maket', [PickToLightController::class, 'getRakMaket']);
Route::post('/rak-maket', [PickToLightController::class, 'saveRakMaket']);

// Data Master Users & Akun RBAC Multi-Peran
Route::get('/users', [UserController::class, 'index']);
Route::post('/users', [UserController::class, 'store']);
Route::get('/accounts', [UserController::class, 'accountsIndex']);
Route::post('/accounts', [UserController::class, 'accountsStore']);
