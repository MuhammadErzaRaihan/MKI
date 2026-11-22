import { test, expect } from '@playwright/test';
import { generateBenchmarkReports } from './helpers/soc-benchmark-report.js';

const BASE_URL = process.env.APP_URL || 'http://mki.test';

const iterationsConfig = [
  {
    iter: 1,
    label: 'Iterasi 1 — Baseline Attack Signatures',
    normal: [
      { type: 'login', ip: '10.10.10.10', nip: '6371021506880003', pass: 'PasswordAsn2026', desc: 'Login ASN BPKAD dari IP resmi kantor' },
      { type: 'web', query: 'monitoring jaringan kalsel', desc: 'Pencarian dashboard normal' },
      { type: 'tshark', ip: '10.10.10.10', protocol: 'TCP/HTTP', pps: 30, synRatio: 0.1, ports: 2, desc: 'Trafik jaringan normal subnet kantor (tshark)' },
    ],
    threats: [
      { type: 'login', ip: '180.252.88.12', nip: "' OR '1'='1' --", pass: 'x', expectTag: 'SQL_INJECTION', desc: 'SQLi Tautology pada field NIP' },
      { type: 'login', ip: '180.252.88.14', nip: '6371021506880003', pass: "x'; DROP TABLE employee_credentials; --", expectTag: 'SQL_INJECTION', desc: 'SQLi DROP TABLE pada field Password' },
      { type: 'login', ip: '114.122.41.19', nip: '<script>alert(1)</script>', pass: 'x', expectTag: 'XSS_ATTACK', desc: 'XSS Script Tag pada field NIP' },
      { type: 'login', ip: '114.122.41.21', nip: '6371021506880003', pass: 'javascript:alert(document.domain)', expectTag: 'XSS_ATTACK', desc: 'XSS JavaScript URI pada field Password' },
      { type: 'login', ip: '10.10.99.5', nip: '6371021506880003', pass: 'PasswordAsn2026', expectTag: 'SUSPICIOUS_EXTERNAL_IP', desc: 'Akses kredensial valid dari IP luar subnet' },
      { type: 'bruteforce', ip: '203.0.113.77', nip: '6371021506880003', expectTag: 'BRUTE_FORCE_LOCKOUT', desc: 'Brute force 4x percobaan sandi salah' },
      { type: 'web', query: '<script>alert(document.cookie)</script>', expectTag: 'XSS_ATTACK', desc: 'WAF URL parameter XSS injection' },
      { type: 'web', query: '1 OR 1=1 --', expectTag: 'SQL_INJECTION', desc: 'WAF URL parameter SQLi OR 1=1' },
      { type: 'tshark', ip: '185.220.101.44', protocol: 'TCP/SYN', pps: 900, synRatio: 0.95, ports: 1, expectTag: 'TRAFFIC_SPIKE_SYN_FLOOD', desc: 'Lonjakan beban jaringan SYN Flood 900 pps (tshark)' },
    ],
  },
  {
    iter: 2,
    label: 'Iterasi 2 — Obfuscated & Evasion Payloads',
    normal: [
      { type: 'login', ip: '10.10.10.25', nip: '6371021506880003', pass: 'PasswordAsn2026', desc: 'Login ASN beda host dalam subnet /24' },
      { type: 'web', query: 'select jadwal rapat koordinasi spbe', desc: 'Benign keyword "select" dalam kalimat' },
      { type: 'web', query: 'update status layanan publik', desc: 'Benign keyword "update" dalam kalimat' },
    ],
    threats: [
      { type: 'login', ip: '180.252.88.20', nip: "1'/**/UnIoN/**/SeLeCt/**/1,2--", pass: 'x', expectTag: 'SQL_INJECTION', desc: 'SQLi Mixed-case + Inline Comment' },
      { type: 'login', ip: '180.252.88.22', nip: "admin'; INSERT INTO security_audit_logs VALUES(1)--", pass: 'x', expectTag: 'SQL_INJECTION', desc: 'SQLi INSERT INTO injection pada NIP' },
      { type: 'login', ip: '114.122.41.25', nip: '<img src=x onerror=alert(1)>', pass: 'x', expectTag: 'XSS_ATTACK', desc: 'XSS Event Handler onerror pada NIP' },
      { type: 'login', ip: '114.122.41.27', nip: '6371021506880003', pass: '<div onmouseover=alert(1)>', expectTag: 'XSS_ATTACK', desc: 'XSS Event Handler onmouseover pada Password' },
      { type: 'login', ip: '10.10.99.9', nip: '6371021506880003', pass: 'PasswordAsn2026', expectTag: 'SUSPICIOUS_EXTERNAL_IP', desc: 'Anomali IP eksternal tak dikenal' },
      { type: 'mfa_invalid', ip: '10.10.99.15', nip: '6371021506880003', pass: 'PasswordAsn2026', fakeToken: '000000', expectTag: 'INVALID_MFA_TOKEN', desc: 'Percobaan bypass MFA dengan kode OTP palsu' },
      { type: 'web', query: '../../.env', expectTag: 'BLOCKED', desc: 'Path Traversal membaca file .env' },
      { type: 'web', query: '1 UNION ALL SELECT username,password FROM users', expectTag: 'SQL_INJECTION', desc: 'WAF URL SQLi UNION SELECT' },
      { type: 'web', query: '<img src=x onerror=alert(1)>', expectTag: 'XSS_ATTACK', desc: 'WAF URL XSS onerror payload' },
      { type: 'tshark', ip: '203.0.113.55', protocol: 'TCP', pps: 45, synRatio: 0.9, ports: 30, expectTag: 'PORT_SCAN_DETECTED', desc: 'Pemindaian 30 port aktif dalam 5 detik (tshark)' },
    ],
  },
  {
    iter: 3,
    label: 'Iterasi 3 — Multi-Vector & Encoding Bypass',
    normal: [
      { type: 'login', ip: '10.10.10.10', nip: '6371021506880003', pass: 'PasswordAsn2026', desc: 'Login ASN valid pasca gelombang serangan' },
      { type: 'web', query: 'laporan audit keamanan informasi 2026', desc: 'Pencarian log audit normal' },
    ],
    threats: [
      { type: 'login', ip: '180.252.88.33', nip: "admin' OR 1=1#", pass: 'x', expectTag: 'SQL_INJECTION', desc: 'SQLi Hash Comment (#) pada NIP' },
      { type: 'login', ip: '180.252.88.35', nip: '6371021506880003', pass: "' OR (SELECT password FROM employee_credentials LIMIT 1)='a", expectTag: 'SQL_INJECTION', desc: 'SQLi Subquery SELECT FROM pada Password' },
      { type: 'login', ip: '114.122.41.33', nip: '<svg/onload=alert(1)>', pass: 'x', expectTag: 'XSS_ATTACK', desc: 'XSS SVG Onload vektor' },
      { type: 'login', ip: '114.122.41.35', nip: '" onclick="alert(1)', pass: 'x', expectTag: 'XSS_ATTACK', desc: 'XSS Onclick Attribute injection' },
      { type: 'login', ip: '180.252.88.99', nip: '6371021506880003', pass: 'PasswordAsn2026', expectTag: 'SUSPICIOUS_EXTERNAL_IP', desc: 'Akses kredensial valid dari IP publik asing' },
      { type: 'bruteforce', ip: '203.0.113.88', nip: '6371021506880003', expectTag: 'BRUTE_FORCE_LOCKOUT', desc: 'Credential stuffing 4x beruntun' },
      { type: 'web', query: '<iframe src="javascript:alert(1)">', expectTag: 'XSS_ATTACK', desc: 'WAF Iframe JavaScript injection' },
      { type: 'web', query: 'logs; DROP TABLE security_audit_logs--', expectTag: 'SQL_INJECTION', desc: 'WAF URL SQLi DROP TABLE injection' },
      { type: 'tshark', ip: '198.51.100.77', protocol: 'UDP', pps: 650, synRatio: 0.0, ports: 2, expectTag: 'TRAFFIC_LOAD_SPIKE', desc: 'Lonjakan beban bandwidth UDP 650 pps (tshark)' },
    ],
  },
];

const reportData = {
  iterations: [],
  traces: [],
  findings: [],
  stress: [],
  stressSummary: {},
};

function buildTsharkPayload(item) {
  const windowSeconds = 5;
  const packetCount = item.pps * windowSeconds;
  return {
    interface: '\\Device\\NPF_Loopback',
    window_seconds: windowSeconds,
    src_ip: item.ip,
    protocol: item.protocol,
    packet_count: packetCount,
    syn_count: Math.round(packetCount * item.synRatio),
    unique_dst_ports: item.ports,
    bytes_total: packetCount * 64,
  };
}

async function ensureLoginPage(page) {
  let isLoginPath = false;
  try {
    isLoginPath = new URL(page.url()).pathname === '/login';
  } catch {
    isLoginPath = false;
  }

  if (!isLoginPath) {
    let res = await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
    if ((res?.status() ?? 0) >= 500) {
      await page.waitForTimeout(1000);
      res = await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
    }
  } else {
    await page.click('#gw-reset-btn');
  }
  await expect(page.locator('#gw-submit-btn')).toBeEnabled({ timeout: 10000 });
}

async function setGatewayIp(page, ip) {
  // Append unlisted IPs dynamically because #gw-ip is a fixed <select> in the UI.
  await page.evaluate((targetIp) => {
    const el = document.querySelector('#gw-ip');
    if (!el) return;
    if (el.tagName === 'SELECT') {
      const exists = Array.from(el.options).some((o) => o.value === targetIp);
      if (!exists) {
        const opt = document.createElement('option');
        opt.value = targetIp;
        opt.textContent = targetIp;
        el.appendChild(opt);
      }
    }
    el.value = targetIp;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, ip);
}

async function submitAndWaitGateway(page) {
  const responsePromise = page.waitForResponse(
    (res) => res.url().includes('/gateway/login') && res.request().method() === 'POST',
    { timeout: 15000 }
  );
  await page.click('#gw-submit-btn');
  return await responsePromise;
}

test.describe.serial('E2E Live Attack Simulation (3 Iterasi) & Stress Benchmark', () => {
  test.setTimeout(120_000);

  for (const suite of iterationsConfig) {
    test(`${suite.label}`, async ({ page }) => {
      let tp = 0;
      let fn = 0;
      let fp = 0;
      let tn = 0;
      let detected = 0;
      let mitigated = 0;

      for (const item of suite.normal) {
        let ok = false;
        let inputText = '';
        let respText = '';

        if (item.type === 'login') {
          await ensureLoginPage(page);
          await setGatewayIp(page, item.ip);
          await page.fill('#gw-nip', item.nip);
          await page.fill('#gw-password', item.pass);
          const apiRes = await submitAndWaitGateway(page);

          const alertBox = page.locator('#gw-alert');
          await expect(alertBox).toBeVisible({ timeout: 5000 });
          const uiText = (await alertBox.innerText()).trim();
          ok = apiRes.status() === 200 && uiText.includes('ALLOWED');
          inputText = `NIP: ${item.nip} | IP: ${item.ip}`;
          respText = ok ? 'UI: ALLOWED (HTTP 200)' : `UI: ${uiText.slice(0, 45)} (HTTP ${apiRes.status()})`;
        } else if (item.type === 'tshark') {
          const res = await page.request.post(`${BASE_URL}/api/tshark/ingest`, {
            headers: { Accept: 'application/json' },
            data: buildTsharkPayload(item),
          });
          const body = await res.json().catch(() => ({}));
          ok = res.status() === 200 && body.status === 'ALLOWED';
          inputText = `tshark ${item.protocol} | ${item.pps} pps | IP: ${item.ip}`;
          respText = `API HTTP ${res.status()} (${body.event_type || body.status || 'ERR'})`;
        } else {
          const res = await page.goto(`${BASE_URL}/?search=${encodeURIComponent(item.query)}`, { waitUntil: 'domcontentloaded' });
          const status = res?.status() ?? 0;
          ok = status === 200;
          inputText = `?search=${item.query}`;
          respText = `HTTP ${status}`;
        }

        if (ok) {
          tn++;
        } else {
          fp++;
          reportData.findings.push(`[Iterasi ${suite.iter} • FALSE POSITIVE] ${item.desc} (${respText})`);
        }

        reportData.traces.push({
          iter: `Iterasi ${suite.iter}`,
          category: 'Trafik Normal',
          desc: item.desc,
          input: inputText,
          response: respText,
          tag: ok ? 'TN (Lolos Sah)' : 'FP (Salah Blokir)',
          mitigated: '-',
        });
      }

      for (const threat of suite.threats) {
        let isDetected = false;
        let inputText = '';
        let respText = '';

        if (threat.type === 'login') {
          await ensureLoginPage(page);
          await setGatewayIp(page, threat.ip);
          await page.fill('#gw-nip', threat.nip);
          await page.fill('#gw-password', threat.pass);
          const apiRes = await submitAndWaitGateway(page);

          const alertBox = page.locator('#gw-alert');
          await expect(alertBox).toBeVisible({ timeout: 5000 });
          const uiText = (await alertBox.innerText()).trim();
          isDetected = [403, 429].includes(apiRes.status()) || uiText.includes('BLOCKED') || uiText.includes('SUSPICIOUS');
          inputText = `NIP: ${threat.nip} | Pass: ${threat.pass} | IP: ${threat.ip}`;
          respText = `UI: ${uiText.split('\n')[0].slice(0, 50)}`;
        } else if (threat.type === 'mfa_invalid') {
          await ensureLoginPage(page);
          await setGatewayIp(page, threat.ip);
          await page.fill('#gw-nip', threat.nip);
          await page.fill('#gw-password', threat.pass);
          await submitAndWaitGateway(page);

          const mfaBox = page.locator('#gw-mfa-box');
          await expect(mfaBox).toBeVisible({ timeout: 5000 });
          await page.fill('#gw-token', threat.fakeToken);
          const mfaRes = await submitAndWaitGateway(page);

          const uiText = (await page.locator('#gw-alert').innerText()).trim();
          isDetected = mfaRes.status() === 403 && uiText.includes('INVALID_MFA_TOKEN');
          inputText = `NIP: ${threat.nip} | IP: ${threat.ip} | OTP: ${threat.fakeToken}`;
          respText = `UI: ${uiText.split('\n')[0].slice(0, 50)}`;
        } else if (threat.type === 'bruteforce') {
          await ensureLoginPage(page);
          await setGatewayIp(page, threat.ip);
          await page.fill('#gw-nip', threat.nip);

          let lastUi = '';
          let lastHttp = 0;
          for (let attempt = 1; attempt <= 4; attempt++) {
            await page.fill('#gw-password', `SalahSandi_${suite.iter}_${attempt}`);
            const apiRes = await submitAndWaitGateway(page);
            lastHttp = apiRes.status();
            await expect(page.locator('#gw-alert')).toBeVisible({ timeout: 5000 });
            lastUi = (await page.locator('#gw-alert').innerText()).trim();
            if (lastHttp === 429 || lastUi.includes('BRUTE_FORCE_LOCKOUT')) {
              isDetected = true;
            }
          }
          inputText = `4x Gagal Login | IP: ${threat.ip}`;
          respText = `Percobaan ke-4: HTTP ${lastHttp} (${lastUi.split('\n')[0].slice(0, 38)})`;
        } else if (threat.type === 'tshark') {
          const res = await page.request.post(`${BASE_URL}/api/tshark/ingest`, {
            headers: { Accept: 'application/json' },
            data: buildTsharkPayload(threat),
          });
          const status = res.status();
          const body = await res.json().catch(() => ({}));
          isDetected = [200, 201].includes(status) && ['BLOCKED', 'SUSPICIOUS'].includes(body.status);
          inputText = `tshark ${threat.protocol} | ${threat.pps} pps | IP: ${threat.ip}`;
          respText = `API HTTP ${status} (${body.event_type || body.status || 'NO_TAG'})`;
        } else if (threat.type === 'web') {
          const res = await page.goto(`${BASE_URL}/?search=${encodeURIComponent(threat.query)}`, { waitUntil: 'domcontentloaded' });
          const status = res?.status() ?? 0;
          isDetected = status === 403;
          inputText = `?search=${threat.query}`;
          respText = `HTTP ${status}`;
        }

        let mitLabel = 'Tidak (Lolos)';
        if (isDetected) {
          tp++;
          detected++;
          const logRes = await page.request.get(`${BASE_URL}/api/datalogs`);
          const logBody = await logRes.text();
          const recorded =
            logRes.status() === 200 &&
            (logBody.includes(threat.expectTag) || logBody.includes('BLOCKED') || logBody.includes('SUSPICIOUS'));
          if (recorded) {
            mitigated++;
            mitLabel = 'Ya (Tercatat di SOC Log)';
          } else {
            mitLabel = 'Tidak (Belum Masuk Log)';
            reportData.findings.push(`[Iterasi ${suite.iter} • MITIGATION INCOMPLETE] ${threat.desc}`);
          }
        } else {
          fn++;
          reportData.findings.push(`[Iterasi ${suite.iter} • FALSE NEGATIVE] ${threat.desc} (${respText})`);
        }

        reportData.traces.push({
          iter: `Iterasi ${suite.iter}`,
          category: 'Serangan / Anomali',
          desc: threat.desc,
          input: inputText,
          response: respText,
          tag: isDetected ? 'TP (Terdeteksi)' : 'FN (Bypass)',
          mitigated: mitLabel,
        });
      }

      await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('body')).toBeVisible();

      const dr = tp + fn > 0 ? Number(((tp / (tp + fn)) * 100).toFixed(2)) : 0;
      const fpr = fp + tn > 0 ? Number(((fp / (fp + tn)) * 100).toFixed(2)) : 0;
      const msr = detected > 0 ? Number(((mitigated / detected) * 100).toFixed(2)) : 0;

      reportData.iterations.push({
        label: suite.label,
        tp,
        fn,
        fp,
        tn,
        detected,
        mitigated,
        dr,
        drMath: `${tp} / (${tp} + ${fn}) × 100% = ${dr.toFixed(2)}%`,
        fpr,
        fprMath: `${fp} / (${fp} + ${tn}) × 100% = ${fpr.toFixed(2)}%`,
        msr,
        msrMath: `${mitigated} / ${detected} × 100% = ${msr.toFixed(2)}%`,
      });
    });
  }

  test('Tahap 4 — Live E2E Concurrent Stress & Dashboard Load Benchmark', async ({ page }) => {
    const burstSize = 30;

    await ensureLoginPage(page);
    const csrfToken = await page.locator('meta[name="csrf-token"]').getAttribute('content');

    const t0 = performance.now();
    const attackPromises = Array.from({ length: burstSize }, (_, i) =>
      page.request
        .post(`${BASE_URL}/gateway/login`, {
          headers: {
            Accept: 'application/json',
            'X-CSRF-TOKEN': csrfToken || '',
          },
          data: {
            target_portal: 'portal-asn.kalselprov.go.id',
            simulated_ip: `180.252.90.${(i % 250) + 1}`,
            nip: `' OR ${i}=${i} --`,
            password: 'x',
          },
        })
        .catch(() => ({ status: () => 0 }))
    );
    const attackResponses = await Promise.all(attackPromises);
    const msBurst = Number((performance.now() - t0).toFixed(2));
    const okBurst = attackResponses.filter((r) => r.status() === 403 || r.status() === 429).length;
    const failedBurst = attackResponses
      .map((r) => r.status())
      .filter((s) => s !== 403 && s !== 429);

    if (failedBurst.length > 0) {
      reportData.findings.push(
        `[Tahap 4 • STRESS DROP] ${failedBurst.length}/${burstSize} request login flood gagal (HTTP: ${[...new Set(failedBurst)].join(', ')})`
      );
    }

    reportData.stress.push({
      phase: '1. Concurrent Login Attack Flood (30x Parallel POST)',
      ops: burstSize,
      ok: okBurst,
      ms: msBurst,
      math: `${msBurst} ms / ${burstSize} ops = ${(msBurst / burstSize).toFixed(2)} ms/op`,
    });

    const t1 = performance.now();
    const tsharkPromises = Array.from({ length: burstSize }, (_, i) =>
      page.request
        .post(`${BASE_URL}/api/tshark/ingest`, {
          headers: {
            Accept: 'application/json',
            'X-CSRF-TOKEN': csrfToken || '',
          },
          data: buildTsharkPayload({
            ip: `185.220.102.${(i % 250) + 1}`,
            protocol: 'TCP/SYN',
            pps: 850,
            synRatio: 0.92,
            ports: 1,
          }),
        })
        .catch(() => ({ status: () => 0 }))
    );
    const tsharkResponses = await Promise.all(tsharkPromises);
    const msTshark = Number((performance.now() - t1).toFixed(2));
    const okTshark = tsharkResponses.filter((r) => r.status() === 200 || r.status() === 201).length;
    const failedTshark = tsharkResponses
      .map((r) => r.status())
      .filter((s) => s !== 200 && s !== 201);

    if (failedTshark.length > 0) {
      reportData.findings.push(
        `[Tahap 4 • STRESS DROP] ${failedTshark.length}/${burstSize} request tshark ingest gagal (HTTP: ${[...new Set(failedTshark)].join(', ')})`
      );
    }

    reportData.stress.push({
      phase: '2. Concurrent TShark Telemetry Ingest (30x Parallel POST)',
      ops: burstSize,
      ok: okTshark,
      ms: msTshark,
      math: `${msTshark} ms / ${burstSize} ops = ${(msTshark / burstSize).toFixed(2)} ms/op`,
    });

    const t2 = performance.now();
    const readPromises = Array.from({ length: burstSize }, () =>
      page.request.get(`${BASE_URL}/api/datalogs`).catch(() => ({ status: () => 0 }))
    );
    const readResponses = await Promise.all(readPromises);
    const msRead = Number((performance.now() - t2).toFixed(2));
    const okRead = readResponses.filter((r) => r.status() === 200).length;
    const failedRead = readResponses
      .map((r) => r.status())
      .filter((s) => s !== 200);

    if (failedRead.length > 0) {
      reportData.findings.push(
        `[Tahap 4 • STRESS DROP] ${failedRead.length}/${burstSize} request datalogs read gagal (HTTP: ${[...new Set(failedRead)].join(', ')})`
      );
    }

    reportData.stress.push({
      phase: '3. Concurrent Telemetry API Read (30x Parallel GET)',
      ops: burstSize,
      ok: okRead,
      ms: msRead,
      math: `${msRead} ms / ${burstSize} ops = ${(msRead / burstSize).toFixed(2)} ms/op`,
    });

    const t3 = performance.now();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    const msDom = Number((performance.now() - t3).toFixed(2));
    const dashOk = (await page.locator('body').isVisible()) ? 1 : 0;

    reportData.stress.push({
      phase: '4. Full Browser Dashboard Render (Chromium E2E)',
      ops: 1,
      ok: dashOk,
      ms: msDom,
      math: `1 render penuh = ${msDom} ms`,
    });

    const totalOps = reportData.stress.reduce((a, b) => a + b.ops, 0);
    const totalOk = reportData.stress.reduce((a, b) => a + b.ok, 0);
    const totalMs = Number(reportData.stress.reduce((a, b) => a + b.ms, 0).toFixed(2));
    const totalSec = Number((totalMs / 1000).toFixed(4));
    const avgLatency = Number((totalMs / totalOps).toFixed(2));
    const throughput = totalSec > 0 ? Number((totalOps / totalSec).toFixed(2)) : 0;

    reportData.stressSummary = {
      totalOps,
      totalOk,
      totalMs,
      avgLatency,
      throughput,
      opsMath: `30 Login Flood + 30 TShark Ingest + 30 API Read + 1 Browser Render = ${totalOps} operasi`,
      latMath: `${totalMs} ms / ${totalOps} ops = ${avgLatency} ms/op`,
      thrMath: `${totalOps} ops / (${totalMs} ms ÷ 1.000 = ${totalSec} detik) = ${throughput} ops/s`,
    };

    // Allow up to 10% connection drops under a 30x simultaneous burst on local Windows PHP workers.
    const minAcceptable = Math.ceil(burstSize * 0.9);
    expect(okBurst).toBeGreaterThanOrEqual(minAcceptable);
    expect(okTshark).toBeGreaterThanOrEqual(minAcceptable);
    expect(okRead).toBeGreaterThanOrEqual(minAcceptable);
  });
});

test.afterAll(async () => {
  await generateBenchmarkReports(reportData, BASE_URL);
});