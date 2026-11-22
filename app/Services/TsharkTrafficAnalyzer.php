<?php

namespace App\Services;

use App\Models\SecurityAuditLog;

class TsharkTrafficAnalyzer
{
    public function evaluateAndRecord(array $metrics): SecurityAuditLog
    {
        $startedAt = hrtime(true);

        $window = max(1, (int) ($metrics['window_seconds'] ?? config('services.tshark.window_seconds', 5)));
        $packetCount = (int) ($metrics['packet_count'] ?? 0);
        $synCount = (int) ($metrics['syn_count'] ?? 0);
        $uniquePorts = max(1, (int) ($metrics['unique_dst_ports'] ?? 1));
        $bytesTotal = (int) ($metrics['bytes_total'] ?? 0);

        $pps = round($packetCount / $window, 2);
        $synRatio = $packetCount > 0 ? round($synCount / $packetCount, 2) : 0.0;

        $ppsThreshold = (int) config('services.tshark.pps_threshold', 300);
        $portScanThreshold = (int) config('services.tshark.port_scan_threshold', 15);

        $status = 'ALLOWED';
        $eventType = 'NETWORK_LOAD_NORMAL';
        $severity = 'INFO';
        $action = 'Tidak ada tindakan; beban trafik jaringan dalam batas normal.';

        if ($pps >= $ppsThreshold && $synRatio >= 0.75) {
            $status = 'BLOCKED';
            $eventType = 'TRAFFIC_SPIKE_SYN_FLOOD';
            $severity = 'CRITICAL';
            $action = 'Aktifkan SYN cookies dan blokir IP sumber pada firewall perimeter.';
        } elseif ($uniquePorts >= $portScanThreshold) {
            $status = 'SUSPICIOUS';
            $eventType = 'PORT_SCAN_DETECTED';
            $severity = 'HIGH';
            $action = 'Tutup port non-esensial dan isolasi IP pemindai dari subnet SPBE.';
        } elseif ($pps >= $ppsThreshold) {
            $status = 'SUSPICIOUS';
            $eventType = 'TRAFFIC_LOAD_SPIKE';
            $severity = 'HIGH';
            $action = 'Terapkan rate-limiting bandwidth pada gateway untuk IP sumber terkait.';
        }

        $latencyMs = round((hrtime(true) - $startedAt) / 1_000_000, 3);

        return SecurityAuditLog::create([
            'source' => 'TSHARK_INGEST',
            'nip' => 'NET-SENSOR',
            'ip_address' => $metrics['src_ip'] ?? '0.0.0.0',
            'protocol' => $metrics['protocol'] ?? 'TCP',
            'event_type' => $eventType,
            'severity' => $severity,
            'status' => $status,
            'detection_latency_ms' => $latencyMs,
            'payload_snippet' => sprintf(
                'Rate: %s pps | Packets: %d/%ds | SYN: %d (%d%%) | Ports: %d | Bytes: %d',
                $pps,
                $packetCount,
                $window,
                $synCount,
                (int) round($synRatio * 100),
                $uniquePorts,
                $bytesTotal
            ),
            'recommended_action' => $action,
        ]);
    }
}