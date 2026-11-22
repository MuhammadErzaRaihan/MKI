import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const HTML_REPORT_PATH = path.resolve('storage/logs/report-e2e-soc-evaluation.html');
const PDF_REPORT_PATH = path.resolve('storage/logs/report-e2e-soc-evaluation.pdf');

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildBenchmarkHtml(reportData, baseUrl) {
  const n = reportData.iterations.length;
  const avgDr = Number((reportData.iterations.reduce((s, r) => s + r.dr, 0) / n).toFixed(2));
  const avgFpr = Number((reportData.iterations.reduce((s, r) => s + r.fpr, 0) / n).toFixed(2));
  const avgMsr = Number((reportData.iterations.reduce((s, r) => s + r.msr, 0) / n).toFixed(2));

  const drTerms = reportData.iterations.map((r) => `${r.dr.toFixed(2)}%`).join(' + ');
  const fprTerms = reportData.iterations.map((r) => `${r.fpr.toFixed(2)}%`).join(' + ');
  const msrTerms = reportData.iterations.map((r) => `${r.msr.toFixed(2)}%`).join(' + ');

  const kpiRows = reportData.iterations
    .map(
      (r) => `<tr>
        <td style="text-align:left;">${esc(r.label)}</td>
        <td>${r.tp}</td><td>${r.fn}</td><td>${r.fp}</td><td>${r.tn}</td><td>${r.mitigated}/${r.detected}</td>
        <td><strong>${r.dr.toFixed(2)}%</strong><br><small>${esc(r.drMath)}</small></td>
        <td><strong>${r.fpr.toFixed(2)}%</strong><br><small>${esc(r.fprMath)}</small></td>
        <td><strong>${r.msr.toFixed(2)}%</strong><br><small>${esc(r.msrMath)}</small></td>
      </tr>`
    )
    .join('');

  const traceRows = reportData.traces
    .map(
      (t) => `<tr>
        <td>${esc(t.iter)}</td><td>${esc(t.category)}</td>
        <td style="text-align:left;">${esc(t.desc)}</td>
        <td style="text-align:left;font-family:monospace;">${esc(t.input)}</td>
        <td>${esc(t.response)}</td>
        <td><strong>${esc(t.tag)}</strong></td>
        <td>${esc(t.mitigated)}</td>
      </tr>`
    )
    .join('');

  const stressRows = reportData.stress
    .map(
      (s) => `<tr>
        <td style="text-align:left;">${esc(s.phase)}</td>
        <td>${s.ops}</td><td>${s.ok}</td><td>${s.ms.toFixed(2)} ms</td>
        <td style="text-align:left;font-family:monospace;">${esc(s.math)}</td>
      </tr>`
    )
    .join('');

  const findingsHtml =
    reportData.findings.length > 0
      ? reportData.findings.map((f) => `<li>${esc(f)}</li>`).join('')
      : '<li>Tidak ditemukan False Positive maupun False Negative pada seluruh 3 iterasi E2E.</li>';

  const st = reportData.stressSummary;
  const timestamp = new Date().toLocaleString('id-ID');

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<title>E2E Live Attack &amp; Stress Benchmark Report — SOC SPBE</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 24px; color: #0f172a; background: #f1f5f9; }
  .container { background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 24px; max-width: 1180px; margin: auto; }
  .header-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 16px; }
  h1 { font-size: 19px; margin: 0 0 6px; }
  h2 { font-size: 14.5px; margin: 24px 0 8px; padding-bottom: 6px; border-bottom: 2px solid #e2e8f0; color: #1e293b; }
  h3 { font-size: 13px; margin: 16px 0 6px; color: #334155; }
  .meta { font-size: 12.5px; color: #475569; }
  .btn-print { background: #0f172a; color: #fff; border: none; border-radius: 6px; padding: 8px 14px; font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .btn-print:hover { background: #1e293b; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 11px 12px; background: #f8fafc; }
  .kpi span { display: block; font-size: 11px; color: #475569; margin-bottom: 4px; }
  .kpi strong { font-size: 18px; color: #0369a1; }
  .formula-box { background: #f8fafc; border-left: 3px solid #0369a1; padding: 10px 14px; font-size: 12px; margin-bottom: 12px; font-family: monospace; line-height: 1.6; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: center; vertical-align: middle; }
  th { background: #0f172a; color: #fff; }
  tr { break-inside: avoid; }
  tr:nth-child(even) { background: #f8fafc; }
  small { color: #475569; font-family: monospace; font-size: 10.5px; }
  ul { font-size: 12px; color: #334155; background: #fefce8; border: 1px solid #fde047; padding: 10px 24px; border-radius: 6px; }
  @media print {
    body { margin: 0; background: #fff; }
    .container { border: none; padding: 0; max-width: 100%; }
    .no-print { display: none !important; }
  }
</style>
</head>
<body>
<div class="container">
  <div class="header-row">
    <div>
      <h1>Detailed E2E Live Attack &amp; Stress Benchmark Report — SOC Gateway SPBE</h1>
      <div class="meta">Waktu Eksekusi: ${esc(timestamp)} | Target Server: ${esc(baseUrl)} | Engine: Playwright Chromium E2E (3 Iterasi)</div>
    </div>
    <button type="button" class="btn-print no-print" onclick="window.print()">Cetak / Simpan PDF</button>
  </div>

  <div class="kpi-grid">
    <div class="kpi"><span>Avg Detection Rate (3x)</span><strong>${avgDr}%</strong></div>
    <div class="kpi"><span>Avg False Positive (3x)</span><strong>${avgFpr}%</strong></div>
    <div class="kpi"><span>Avg Mitigation Rate (3x)</span><strong>${avgMsr}%</strong></div>
    <div class="kpi"><span>Live Stress Throughput</span><strong>${st.throughput ?? 0} ops/s</strong></div>
  </div>

  <h2>1. Evaluasi KPI Keamanan Live E2E (3 Iterasi) &amp; Penjabaran Rumus</h2>
  <div class="formula-box">
    • Detection Rate (DR)           = TP / (TP + FN) × 100%  &rarr;  Rata-Rata 3x: (${drTerms}) / ${n} = ${avgDr}%<br>
    • False Positive Rate (FPR)     = FP / (FP + TN) × 100%  &rarr;  Rata-Rata 3x: (${fprTerms}) / ${n} = ${avgFpr}%<br>
    • Mitigation Success Rate (MSR) = Mitigated / Detected × 100%  &rarr;  Rata-Rata 3x: (${msrTerms}) / ${n} = ${avgMsr}%
  </div>
  <table>
    <thead>
      <tr>
        <th>Skenario Iterasi</th><th>TP</th><th>FN</th><th>FP</th><th>TN</th><th>Mitigasi</th>
        <th>Detection Rate (Hitungan)</th><th>False Positive Rate (Hitungan)</th><th>Mitigation Rate (Hitungan)</th>
      </tr>
    </thead>
    <tbody>
      ${kpiRows}
      <tr style="background:#e0f2fe;font-weight:bold;">
        <td colspan="6">RATA-RATA SKOR AKHIR (3 ITERASI E2E)</td>
        <td>${avgDr}%</td><td>${avgFpr}%</td><td>${avgMsr}%</td>
      </tr>
    </tbody>
  </table>
  <ul>${findingsHtml}</ul>

  <h3>Rincian Audit Trail per Skenario E2E (Asal Angka TP / FN / FP / TN)</h3>
  <table>
    <thead>
      <tr>
        <th>Iterasi</th><th>Kategori</th><th>Deskripsi Skenario</th><th>Input / Payload</th><th>Respons Aktual</th><th>Klasifikasi</th><th>Mitigasi Log SOC</th>
      </tr>
    </thead>
    <tbody>${traceRows}</tbody>
  </table>

  <h2>2. Live E2E Concurrent Stress Test (Server Aktif Laragon)</h2>
  <div class="formula-box">
    • Total Operasi  = ${esc(st.opsMath ?? '-')}<br>
    • Avg Latency    = ${esc(st.latMath ?? '-')}<br>
    • Throughput     = ${esc(st.thrMath ?? '-')}
  </div>
  <table>
    <thead>
      <tr><th>Fase Stress Test</th><th>Total Ops</th><th>Sukses</th><th>Durasi</th><th>Penjabaran Hitungan Latensi</th></tr>
    </thead>
    <tbody>${stressRows}</tbody>
  </table>
</div>
</body>
</html>`;
}

export async function generateBenchmarkReports(reportData, baseUrl) {
  if (reportData.iterations.length === 0) return;

  const html = buildBenchmarkHtml(reportData, baseUrl);
  fs.mkdirSync(path.dirname(HTML_REPORT_PATH), { recursive: true });
  fs.writeFileSync(HTML_REPORT_PATH, html, 'utf-8');

  // Headless launch is required because Playwright's page.pdf() throws in --headed mode.
  const pdfBrowser = await chromium.launch({ headless: true });
  try {
    const page = await pdfBrowser.newPage();
    await page.setContent(html, { waitUntil: 'domcontentloaded' });
    await page.pdf({
      path: PDF_REPORT_PATH,
      format: 'A4',
      landscape: true,
      printBackground: true,
      margin: { top: '12mm', right: '10mm', bottom: '12mm', left: '10mm' },
    });
  } finally {
    await pdfBrowser.close();
  }
}