<?php

namespace Tests\Feature;

use App\Models\SecurityAuditLog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TsharkIngestTest extends TestCase
{
    use RefreshDatabase;

    public function test_normal_traffic_load_is_classified_as_allowed(): void
    {
        $response = $this->postJson('/api/tshark/ingest', [
            'interface' => '\Device\NPF_Loopback',
            'window_seconds' => 5,
            'src_ip' => '10.10.10.10',
            'protocol' => 'TCP/HTTP',
            'packet_count' => 150, // 30 pps
            'syn_count' => 15,
            'unique_dst_ports' => 2,
            'bytes_total' => 96000,
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'recorded' => true,
                'status' => 'ALLOWED',
                'event_type' => 'NETWORK_LOAD_NORMAL',
                'severity' => 'INFO',
            ]);

        $this->assertDatabaseHas('security_audit_logs', [
            'source' => 'TSHARK_INGEST',
            'ip_address' => '10.10.10.10',
            'event_type' => 'NETWORK_LOAD_NORMAL',
            'status' => 'ALLOWED',
        ]);
    }

    public function test_syn_flood_spike_is_blocked_with_critical_severity(): void
    {
        $response = $this->postJson('/api/tshark/ingest', [
            'interface' => '\Device\NPF_Loopback',
            'window_seconds' => 5,
            'src_ip' => '185.220.101.44',
            'protocol' => 'TCP/SYN',
            'packet_count' => 4500, // 900 pps
            'syn_count' => 4200,    // 93% SYN
            'unique_dst_ports' => 1,
            'bytes_total' => 270000,
        ]);

        $response->assertStatus(201)
            ->assertJson([
                'recorded' => true,
                'status' => 'BLOCKED',
                'event_type' => 'TRAFFIC_SPIKE_SYN_FLOOD',
                'severity' => 'CRITICAL',
            ]);
    }

    public function test_port_scan_is_flagged_as_suspicious(): void
    {
        $response = $this->postJson('/api/tshark/ingest', [
            'window_seconds' => 5,
            'src_ip' => '203.0.113.55',
            'protocol' => 'TCP',
            'packet_count' => 200, // 40 pps (di bawah limit PPS, tapi port banyak)
            'syn_count' => 180,
            'unique_dst_ports' => 28,
            'bytes_total' => 12000,
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'status' => 'SUSPICIOUS',
                'event_type' => 'PORT_SCAN_DETECTED',
                'severity' => 'HIGH',
            ]);
    }

    public function test_tshark_logs_can_be_queried_via_datalogs_source_filter(): void
    {
        $this->postJson('/api/tshark/ingest', [
            'window_seconds' => 5,
            'src_ip' => '198.51.100.77',
            'protocol' => 'UDP',
            'packet_count' => 2500, // 500 pps non-SYN
            'syn_count' => 0,
            'unique_dst_ports' => 3,
            'bytes_total' => 1500000,
        ])->assertStatus(200);

        $this->getJson('/api/datalogs?source=TSHARK_INGEST')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonFragment([
                'source' => 'TSHARK_INGEST',
                'event_type' => 'TRAFFIC_LOAD_SPIKE',
            ]);
    }
}