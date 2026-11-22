<?php

namespace App\Http\Controllers;

use App\Services\TsharkTrafficAnalyzer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TsharkIngestController extends Controller
{
    public function store(Request $request, TsharkTrafficAnalyzer $analyzer): JsonResponse
    {
        $validated = $request->validate([
            'interface' => ['nullable', 'string', 'max:128'],
            'window_seconds' => ['required', 'integer', 'min:1', 'max:60'],
            'src_ip' => ['required', 'ip'],
            'protocol' => ['required', 'string', 'max:32'],
            'packet_count' => ['required', 'integer', 'min:1'],
            'syn_count' => ['nullable', 'integer', 'min:0'],
            'unique_dst_ports' => ['nullable', 'integer', 'min:1'],
            'bytes_total' => ['nullable', 'integer', 'min:0'],
        ]);

        $log = $analyzer->evaluateAndRecord($validated);

        return response()->json([
            'recorded' => true,
            'status' => $log->status,
            'event_type' => $log->event_type,
            'severity' => $log->severity,
            'latency_ms' => $log->detection_latency_ms,
            'log_id' => $log->id,
        ], $log->status === 'BLOCKED' ? 201 : 200);
    }
}