<!DOCTYPE html>
<html lang="id" class="dark" style="color-scheme: dark;">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>LOGIN</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css">
    @vite(['resources/css/app.css', 'resources/js/app.js'])
</head>
<body class="theme-dark min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 sm:p-6 antialiased" style="background-color:#020617;color:#f1f5f9;">
    <div class="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5" style="background-color:#0f172a;border-color:#1e293b;">
        <div class="flex items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/40 flex items-center justify-center text-sky-400 shrink-0">
                    <i class="fa-solid fa-shield-halved text-base"></i>
                </div>
                <div>
                    <h1 class="text-sm sm:text-base font-bold text-white tracking-wide">
                        LOGIN
                    </h1>
                </div>
            </div>
        </div>

        <div id="gw-alert" class="hidden p-3.5 rounded-xl border text-xs space-y-1"></div>

        <form id="gw-login-form" class="space-y-4">
    <div>
                <label for="gw-nip" class="block text-[11px] font-bold uppercase tracking-wider text-white mb-1.5" style="color:#ffffff;">
                    NIP
                </label>
                <input id="gw-nip" name="nip" type="text" autocomplete="off"
                       placeholder="Masukkan 18 digit NIP"
                       class="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                       style="background-color:#020617;color:#ffffff;">
            </div>

            <div>
                <label for="gw-password" class="block text-[11px] font-bold uppercase tracking-wider text-white mb-1.5" style="color:#ffffff;">
                    Kata Sandi
                </label>
                <input id="gw-password" name="password" type="password" autocomplete="off"
                       placeholder="************"
                       class="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                       style="background-color:#020617;color:#ffffff;">
            </div>

            <div id="gw-mfa-box" class="hidden p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/40 space-y-2">
                <label for="gw-token" class="block text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <i class="fa-solid fa-key mr-1"></i>Kode OTP Email ASN / Secret Key
                </label>
                <input id="gw-token" name="verification_token" type="text" autocomplete="off"
                       placeholder="Masukkan 6 digit OTP atau Secret Key"
                       class="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-amber-400/50 text-xs font-mono text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-300"
                       style="background-color:#020617;color:#ffffff;">
            </div>

            <div class="flex items-center gap-2 pt-1">
                <button type="submit" id="gw-submit-btn"
                        class="flex-1 py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2 cursor-pointer">
                    <i class="fa-solid fa-right-to-bracket"></i>
                    <span> Masuk </span>
                </button>

                <button type="button" id="gw-reset-btn" title="Reset Form"
                        class="px-3.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs transition-colors cursor-pointer">
                    <i class="fa-solid fa-rotate-left"></i>
                </button>
            </div>
        </form>
    </div>

    <script>
        (function () {
            const form = document.getElementById('gw-login-form');
            const nipInput = document.getElementById('gw-nip');
            const passInput = document.getElementById('gw-password');
            const mfaBox = document.getElementById('gw-mfa-box');
            const tokenInput = document.getElementById('gw-token');
            const alertBox = document.getElementById('gw-alert');
            const resetBtn = document.getElementById('gw-reset-btn');
            const submitBtn = document.getElementById('gw-submit-btn');

            resetBtn.addEventListener('click', () => {
                form.reset();
                tokenInput.value = '';
                delete document.body.dataset.simulatedIp;
                mfaBox.classList.add('hidden');
                alertBox.classList.add('hidden');
            });

            function showAlert(httpStatus, data) {
                const status = data.status || 'BLOCKED';
                const styles = status === 'ALLOWED'
                    ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                    : status === 'SUSPICIOUS'
                        ? 'border-amber-400/40 bg-amber-500/10 text-amber-200'
                        : 'border-rose-400/40 bg-rose-500/10 text-rose-200';

                if (data.requires_mfa) {
                    mfaBox.classList.remove('hidden');
                    tokenInput.focus();
                } else if (status === 'ALLOWED') {
                    mfaBox.classList.add('hidden');
                    tokenInput.value = '';
                }

                alertBox.className = 'p-3.5 rounded-xl border text-xs space-y-1 ' + styles;
                alertBox.innerHTML = '';

                const title = document.createElement('p');
                title.className = 'font-bold font-mono';
                title.textContent = `[${status} • HTTP ${httpStatus}] ${data.event_type || ''}`;

                const msg = document.createElement('p');
                msg.textContent = data.message || '-';

                alertBox.append(title, msg);
            }

            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                submitBtn.disabled = true;

                try {
                    const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';
                    const payload = {
                        target_portal: 'portal-asn.kalselprov.go.id',
                        nip: nipInput.value,
                        password: passInput.value,
                        verification_token: tokenInput.value,
                    };

                    if (document.body.dataset.simulatedIp) {
                        payload.simulated_ip = document.body.dataset.simulatedIp;
                    }

                    const res = await fetch('/gateway/login', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Accept': 'application/json',
                            'X-CSRF-TOKEN': csrf,
                        },
                        body: JSON.stringify(payload),
                    });

                    const data = await res.json();
                    showAlert(res.status, data);
                } catch {
                    showAlert(500, {
                        status: 'BLOCKED',
                        event_type: 'NETWORK_ERROR',
                        message: 'Gagal terhubung ke endpoint /gateway/login.',
                    });
                } finally {
                    submitBtn.disabled = false;
                }
            });
        })();
    </script>
</body>
</html>