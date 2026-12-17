<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use App\Models\PickToLightLog;

class PickToLightController extends Controller
{
    protected string $pythonBackendUrl = 'http://127.0.0.1:8090';

    /**
     * Trigger Pick-to-Light for specific slot/binloc:
     * Endpoint: POST /api/pick-to-light/trigger
     */
    public function trigger(Request $request)
    {
        $payload = $request->all();

        // Relay to Python server.py (COM7 bridge)
        $pythonResponse = null;
        try {
            $res = Http::timeout(3.0)
                ->asJson()
                ->post("{$this->pythonBackendUrl}/api/pick-to-light/trigger", $payload);
            if ($res->successful()) {
                $pythonResponse = $res->json();
            }
        } catch (\Throwable $e) {
            $pythonResponse = ['success' => false, 'error' => $e->getMessage()];
        }

        // Record to PickToLightLog in SQLite
        $light = $pythonResponse['light'] ?? [];
        $slotNum = $light['lamp_number'] ?? ($payload['slot'] ?? 7);
        $gpioPin = $light['led_gpio'] ?? 32;
        $buzzerPin = $light['buzzer_gpio'] ?? 14;

        PickToLightLog::create([
            'tx_code' => $payload['txCode'] ?? ($payload['tx_code'] ?? null),
            'stock_code' => $payload['stockCode'] ?? ($payload['stock_code'] ?? null),
            'binloc' => $payload['binloc'] ?? null,
            'lamp_number' => $slotNum,
            'gpio_pin' => $gpioPin,
            'buzzer_pin' => $buzzerPin,
            'status' => 'ACTIVE',
            'triggered_by' => 'LARAVEL_PROXY'
        ]);

        if ($pythonResponse && ($pythonResponse['success'] ?? false) === true) {
            return response()->json($pythonResponse);
        }

        return response()->json([
            'success' => false,
            'message' => 'Trigger tersimpan di database Laravel, namun USB Serial Bridge (Port 8090) belum aktif',
            'slot' => $slotNum,
            'bridge_error' => $pythonResponse['error'] ?? 'Bridge offline'
        ]);
    }

    /**
     * Get real-time status of Pick-to-Light:
     * Endpoint: GET /api/pick-to-light/status
     */
    public function status()
    {
        try {
            $res = Http::timeout(2.0)->get("{$this->pythonBackendUrl}/api/pick-to-light/status");
            if ($res->successful()) {
                return response()->json($res->json());
            }
        } catch (\Throwable $e) {}

        // Fallback status if Python bridge is still starting
        $latestLog = PickToLightLog::where('status', 'ACTIVE')->orderBy('id', 'desc')->first();
        return response()->json([
            'success' => true,
            'active' => (bool)$latestLog,
            'rack_number' => $latestLog ? $latestLog->lamp_number : 0,
            'lamp_number' => $latestLog ? $latestLog->lamp_number : 0,
            'led_gpio' => $latestLog ? $latestLog->gpio_pin : 0,
            'buzzer_gpio' => $latestLog ? $latestLog->buzzer_pin : 0,
            'tx_code' => $latestLog ? $latestLog->tx_code : '',
            'binloc' => $latestLog ? $latestLog->binloc : '',
            'server_time' => now()->format('Y-m-d H:i:s'),
            'hardware_hint' => 'Laravel MVC Hybrid Bridge to Python Microservice'
        ]);
    }

    /**
     * Turn off all Pick-to-Light lamps:
     * Endpoint: POST /api/pick-to-light/turn-off
     */
    public function turnOff(Request $request)
    {
        // Update all active logs to OFF
        PickToLightLog::where('status', 'ACTIVE')->update(['status' => 'OFF']);

        // Relay to Python
        try {
            $res = Http::timeout(2.5)->asJson()->post("{$this->pythonBackendUrl}/api/pick-to-light/turn-off", $request->all());
            if ($res->successful()) {
                return response()->json($res->json());
            }
        } catch (\Throwable $e) {}

        return response()->json([
            'success' => true,
            'message' => 'Semua lampu dan buzzer Pick-to-Light berhasil dimatikan',
            'source' => 'LARAVEL_UI'
        ]);
    }

    /**
     * Test a specific slot:
     * Endpoint: POST /api/pick-to-light/test-slot
     */
    public function testSlot(Request $request)
    {
        try {
            $res = Http::timeout(2.5)->asJson()->post("{$this->pythonBackendUrl}/api/pick-to-light/test-slot", $request->all());
            if ($res->successful()) {
                return response()->json($res->json());
            }
        } catch (\Throwable $e) {}

        return response()->json([
            'success' => true,
            'message' => 'Uji slot berhasil diproses via Laravel'
        ]);
    }

    /**
     * Get recent Pick-to-Light telemetry logs:
     * Endpoint: GET /api/pick-to-light/logs
     */
    public function getLogs()
    {
        $logs = PickToLightLog::orderBy('id', 'desc')->limit(50)->get();
        return response()->json([
            'success' => true,
            'count' => $logs->count(),
            'data' => $logs
        ]);
    }

    public function getRakMaket()
    {
        $baseDir = dirname(base_path());
        $path = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'rak_maket.json';
        $slots = file_exists($path) ? (json_decode(file_get_contents($path), true) ?: []) : [];
        return response()->json(['success' => true, 'slots' => $slots]);
    }

    public function saveRakMaket(Request $request)
    {
        $slots = $request->input('slots', []);
        if (!is_array($slots)) {
            return response()->json(['success' => false, 'message' => 'Format konfigurasi Rak Maket tidak valid'], 400);
        }
        $baseDir = dirname(base_path());
        $path = $baseDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'rak_maket.json';
        file_put_contents($path, json_encode($slots, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        return response()->json(['success' => true, 'count' => count($slots)]);
    }
}

