<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\TransactionController;
use App\Http\Controllers\PickToLightController;
use App\Http\Controllers\UserController;

/*
|--------------------------------------------------------------------------
| Web Routes - Capstone Smart Warehouse Dashboard MVC
|--------------------------------------------------------------------------
*/

// Halaman Utama Dashboard (Blade MVC View)
Route::get('/', [DashboardController::class, 'index'])->name('dashboard');

// Web Fallbacks for API Endpoints (Memastikan kompatibilitas 100% jika dipanggil dari browser / reverse proxy)
Route::prefix('api')->group(function () {
    Route::get('/data', [DashboardController::class, 'getData']);
    Route::get('/shared-db', [DashboardController::class, 'getSharedDb']);
    Route::post('/take-item', [TransactionController::class, 'takeItem']);
    Route::get('/transactions', [TransactionController::class, 'getTransactions']);
    Route::post('/reset-logs', [TransactionController::class, 'resetLogs']);
    Route::post('/pick-to-light/trigger', [PickToLightController::class, 'trigger']);
    Route::get('/pick-to-light/status', [PickToLightController::class, 'status']);
    Route::post('/pick-to-light/turn-off', [PickToLightController::class, 'turnOff']);
    Route::post('/pick-to-light/test-slot', [PickToLightController::class, 'testSlot']);
    Route::get('/pick-to-light/logs', [PickToLightController::class, 'getLogs']);
    Route::get('/users', [UserController::class, 'index']);
    Route::post('/users', [UserController::class, 'store']);
});
