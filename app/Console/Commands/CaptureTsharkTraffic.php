<?php

namespace App\Console\Commands;

use App\Services\TsharkTrafficAnalyzer;
use Illuminate\Console\Command;
use Symfony\Component\Process\Process;

class CaptureTsharkTraffic extends Command
{
    protected $signature = 'soc:capture-tshark
                            {--duration=5 : Durasi tangkap paket dalam detik}
                            {--pcap= : Path file .pcap opsional untuk analisis offline}';

    protected $description = 'Menangkap dan menganalisis traffic load jaringan menggunakan tshark';

    public function handle(TsharkTrafficAnalyzer $analyzer): int
    {
        $binary = config('services.tshark.binary');
        $interface = config('services.tshark.interface');
        $duration = max(1, (int) $this->option('duration'));
        $pcapFile = $this->option('pcap');

        $args = [$binary, '-n', '-T', 'fields', '-E', 'separator=|'];
        foreach (['ip.src', '_ws.col.Protocol', 'tcp.flags.syn', 'tcp.dstport', 'udp.dstport', 'frame.len'] as $field) {
            $args[] = '-e';
            $args[] = $field;
        }

        if ($pcapFile) {
            $args = array_merge($args, ['-r', $pcapFile]);
        } else {
            $args = array_merge($args, ['-i', (string) $interface, '-a', "duration:{$duration}"]);
        }

        $process = new Process($args);
        $process->setTimeout($duration + 15);
        $process->run();

        if (! $process->isSuccessful()) {
            $this->error('TShark gagal dijalankan: ' . $process->getErrorOutput());
            return self::FAILURE;
        }

        $aggregated = [];
        $lines = array_filter(explode("\n", trim($process->getOutput())));

        foreach ($lines as $line) {
            $parts = explode('|', trim($line));
            $srcIp = $parts[0] ?? '';
            if (! filter_var($srcIp, FILTER_VALIDATE_IP)) {
                continue;
            }

            $protocol = $parts[1] ?: 'IP';
            $isSyn = ($parts[2] ?? '') === '1' || ($parts[2] ?? '') === 'True';
            $dstPort = $parts[3] ?: ($parts[4] ?: '0');
            $bytes = (int) ($parts[5] ?? 0);

            if (! isset($aggregated[$srcIp])) {
                $aggregated[$srcIp] = [
                    'interface' => (string) $interface,
                    'window_seconds' => $duration,
                    'src_ip' => $srcIp,
                    'protocol' => $protocol,
                    'packet_count' => 0,
                    'syn_count' => 0,
                    'ports' => [],
                    'bytes_total' => 0,
                ];
            }

            $aggregated[$srcIp]['packet_count']++;
            if ($isSyn) {
                $aggregated[$srcIp]['syn_count']++;
            }
            if ($dstPort !== '0') {
                $aggregated[$srcIp]['ports'][$dstPort] = true;
            }
            $aggregated[$srcIp]['bytes_total'] += $bytes;
        }

        foreach ($aggregated as $ip => $stat) {
            $stat['unique_dst_ports'] = max(1, count($stat['ports']));
            unset($stat['ports']);

            $log = $analyzer->evaluateAndRecord($stat);
            $this->line("[{$log->status}] {$ip} -> {$log->event_type} ({$stat['packet_count']} pkt)");
        }

        $this->info('Selesai memproses ' . count($aggregated) . ' sumber IP.');
        return self::SUCCESS;
    }
}