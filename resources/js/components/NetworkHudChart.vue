<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';

const props = defineProps({
    endpoint: {
        type: String,
        default: '/api/datalogs?source=TSHARK_INGEST',
    },
    ppsThreshold: {
        type: Number,
        default: 300,
    },
    pollIntervalMs: {
        type: Number,
        default: 4000,
    },
});

const samples = ref([]);
const loading = ref(true);
const isLive = ref(true);
const hasError = ref(false);
const hoveredIdx = ref(null);
let timer = null;

// Extract numeric metrics formatted by TsharkTrafficAnalyzer from payload_snippet.
function parseSample(row) {
    const snippet = String(row.payload_snippet || '');
    const pps = snippet.match(/Rate:\s*([\d.]+)\s*pps/i);
    const syn = snippet.match(/SYN:\s*\d+\s*\((\d+)%\)/i);

    return {
        id: row.id,
        ip: row.ip_address || '-',
        protocol: row.protocol || 'TCP',
        status: row.status || 'ALLOWED',
        pps: pps ? Number(pps[1]) : 0,
        synPercent: syn ? Number(syn[1]) : 0,
        time: row.created_at
            ? new Date(row.created_at).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
              })
            : '-',
    };
}

async function loadData() {
    try {
        const res = await fetch(props.endpoint, {
            headers: { Accept: 'application/json' },
        });
        if (!res.ok) throw new Error();

        const json = await res.json();
        const list = Array.isArray(json) ? json : (json.data || []);

        samples.value = list
            .filter((item) => !item.source || item.source === 'TSHARK_INGEST')
            .slice(0, 20)
            .reverse()
            .map(parseSample);

        hasError.value = false;
    } catch {
        hasError.value = true;
    } finally {
        loading.value = false;
    }
}

function toggleLive() {
    isLive.value = !isLive.value;
    if (isLive.value) {
        loadData();
        startPolling();
    } else {
        stopPolling();
    }
}

function startPolling() {
    stopPolling();
    timer = setInterval(() => {
        if (isLive.value) loadData();
    }, props.pollIntervalMs);
}

function stopPolling() {
    if (timer) {
        clearInterval(timer);
        timer = null;
    }
}

onMounted(() => {
    loadData();
    startPolling();
});

onUnmounted(stopPolling);

const latestSample = computed(() =>
    samples.value.length ? samples.value[samples.value.length - 1] : null
);

const peakPps = computed(() =>
    samples.value.length ? Math.max(...samples.value.map((s) => s.pps)) : 0
);

const anomalyCount = computed(() =>
    samples.value.filter((s) => s.status !== 'ALLOWED').length
);

const protocolBars = computed(() => {
    const totals = {};
    for (const item of samples.value) {
        const key = item.protocol || 'OTHER';
        totals[key] = (totals[key] || 0) + item.pps;
    }

    const sorted = Object.entries(totals)
        .map(([protocol, totalPps]) => ({
            protocol,
            totalPps: Math.round(totalPps),
        }))
        .sort((a, b) => b.totalPps - a.totalPps)
        .slice(0, 5);

    const maxPps = sorted.length ? Math.max(...sorted.map((s) => s.totalPps), 1) : 1;
    return sorted.map((s) => ({
        ...s,
        widthPercent: s.totalPps > 0 ? Math.max(8, Math.round((s.totalPps / maxPps) * 100)) : 4,
    }));
});

const width = 640;
const height = 185;
const pad = { left: 42, right: 14, top: 16, bottom: 24 };
const plotW = width - pad.left - pad.right;
const plotH = height - pad.top - pad.bottom;

const yMax = computed(() =>
    Math.max(props.ppsThreshold * 1.25, peakPps.value * 1.15, 100)
);

const getY = (val) =>
    Number((pad.top + plotH - Math.min(Math.max(val / yMax.value, 0), 1) * plotH).toFixed(1));

const getX = (idx, total) =>
    total <= 1
        ? Number((pad.left + plotW / 2).toFixed(1))
        : Number((pad.left + (idx / (total - 1)) * plotW).toFixed(1));

const thresholdY = computed(() => getY(props.ppsThreshold));

const points = computed(() =>
    samples.value.map((item, idx) => ({
        ...item,
        x: getX(idx, samples.value.length),
        y: getY(item.pps),
    }))
);

const linePath = computed(() =>
    points.value.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
);

const areaPath = computed(() => {
    if (!points.value.length) return '';
    const base = pad.top + plotH;
    const last = points.value[points.value.length - 1];
    return `${linePath.value} L ${last.x} ${base} L ${points.value[0].x} ${base} Z`;
});

const yTicks = computed(() => [
    { val: 0, y: getY(0) },
    { val: Math.round(yMax.value / 2), y: getY(yMax.value / 2) },
    { val: Math.round(yMax.value), y: getY(yMax.value) },
]);

const activePoint = computed(() =>
    hoveredIdx.value !== null ? points.value[hoveredIdx.value] || null : null
);

function dotColor(status) {
    if (status === 'BLOCKED') return '#fb7185';
    if (status === 'SUSPICIOUS') return '#fbbf24';
    return '#38bdf8';
}
</script>

<template>
    <div
        class="rounded-xl border p-4 space-y-3"
        style="background-color:#0f172a;border-color:#1e293b;color:#ffffff;"
    >
        <!-- Header -->
        <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-xs font-bold uppercase tracking-wider" style="color:#ffffff;">
                Network HUD
            </h3>

            <div class="flex items-center gap-1.5">
                <button
                    type="button"
                    @click="toggleLive"
                    class="px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer"
                    :style="
                        isLive
                            ? 'background-color:rgba(16,185,129,0.15);border-color:rgba(52,211,153,0.45);color:#6ee7b7;'
                            : 'background-color:#1e293b;border-color:#334155;color:#ffffff;'
                    "
                >
                    {{ isLive ? 'Live' : 'Paused' }}
                </button>
                <button
                    type="button"
                    @click="loadData"
                    class="px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer"
                    style="background-color:#1e293b;border-color:#334155;color:#ffffff;"
                >
                    Refresh
                </button>
            </div>
        </div>

        <!-- 4 Summary Cards -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div
                class="rounded-lg border px-3 py-2"
                style="background-color:#020617;border-color:#1e293b;"
            >
                <span class="block text-[10px] uppercase tracking-wider" style="color:#cbd5e1;">
                    Rate
                </span>
                <strong class="text-sm font-mono font-bold" style="color:#38bdf8;">
                    {{ latestSample ? `${latestSample.pps} pps` : '0 pps' }}
                </strong>
            </div>

            <div
                class="rounded-lg border px-3 py-2"
                style="background-color:#020617;border-color:#1e293b;"
            >
                <span class="block text-[10px] uppercase tracking-wider" style="color:#cbd5e1;">
                    Peak
                </span>
                <strong class="text-sm font-mono font-bold" style="color:#ffffff;">
                    {{ peakPps }} pps
                </strong>
            </div>

            <div
                class="rounded-lg border px-3 py-2"
                style="background-color:#020617;border-color:#1e293b;"
            >
                <span class="block text-[10px] uppercase tracking-wider" style="color:#cbd5e1;">
                    TCP SYN
                </span>
                <strong
                    class="text-sm font-mono font-bold"
                    :style="{ color: (latestSample?.synPercent || 0) >= 75 ? '#fda4af' : '#6ee7b7' }"
                >
                    {{ latestSample ? `${latestSample.synPercent}%` : '0%' }}
                </strong>
            </div>

            <div
                class="rounded-lg border px-3 py-2"
                style="background-color:#020617;border-color:#1e293b;"
            >
                <span class="block text-[10px] uppercase tracking-wider" style="color:#cbd5e1;">
                    Anomali
                </span>
                <strong
                    class="text-sm font-mono font-bold"
                    :style="{ color: anomalyCount > 0 ? '#fbbf24' : '#ffffff' }"
                >
                    {{ anomalyCount }} / {{ samples.length }}
                </strong>
            </div>
        </div>

        <!-- States -->
        <div
            v-if="hasError"
            class="rounded-lg border p-4 text-center text-xs"
            style="background-color:#020617;border-color:#7f1d1d;color:#fda4af;"
        >
            Gagal memuat data jaringan.
        </div>

        <div
            v-else-if="loading"
            class="rounded-lg border p-6 text-center text-xs"
            style="background-color:#020617;border-color:#1e293b;color:#cbd5e1;"
        >
            Memuat grafik...
        </div>

        <div
            v-else-if="points.length === 0"
            class="rounded-lg border p-6 text-center text-xs"
            style="background-color:#020617;border-color:#1e293b;color:#cbd5e1;"
        >
            Belum ada data trafik.
        </div>

        <!-- Main Chart + Protocol Bar Panel -->
        <div v-else class="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
            <!-- Line/Area Chart + Legend -->
            <div
                class="lg:col-span-2 rounded-lg border p-3 flex flex-col justify-between space-y-2"
                style="background-color:#020617;border-color:#1e293b;"
            >
                <!-- Legenda -->
                <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span class="font-mono" style="color:#cbd5e1;">PPS / Window</span>
                    <div class="flex flex-wrap items-center gap-3">
                        <span class="inline-flex items-center gap-1.5" style="color:#e2e8f0;">
                            <span class="w-2 h-2 rounded-full" style="background-color:#38bdf8;"></span>
                            Normal
                        </span>
                        <span class="inline-flex items-center gap-1.5" style="color:#e2e8f0;">
                            <span class="w-2 h-2 rounded-full" style="background-color:#fbbf24;"></span>
                            Suspicious
                        </span>
                        <span class="inline-flex items-center gap-1.5" style="color:#e2e8f0;">
                            <span class="w-2 h-2 rounded-full" style="background-color:#fb7185;"></span>
                            Blocked
                        </span>
                        <span class="inline-flex items-center gap-1.5" style="color:#fda4af;">
                            <span class="w-3 border-t border-dashed" style="border-color:#f43f5e;"></span>
                            Limit
                        </span>
                    </div>
                </div>

                <svg
                    :viewBox="`0 0 ${width} ${height}`"
                    class="w-full h-44 overflow-visible select-none"
                    role="img"
                    aria-label="Grafik PPS Jaringan"
                >
                    <g v-for="t in yTicks" :key="t.val">
                        <line
                            :x1="pad.left"
                            :y1="t.y"
                            :x2="width - pad.right"
                            :y2="t.y"
                            stroke="#1e293b"
                            stroke-dasharray="3 3"
                        />
                        <text
                            :x="pad.left - 6"
                            :y="t.y + 3.5"
                            text-anchor="end"
                            fill="#cbd5e1"
                            font-size="10"
                            font-family="monospace"
                        >
                            {{ t.val }}
                        </text>
                    </g>

                    <line
                        :x1="pad.left"
                        :y1="thresholdY"
                        :x2="width - pad.right"
                        :y2="thresholdY"
                        stroke="#f43f5e"
                        stroke-width="1.2"
                        stroke-dasharray="4 4"
                    />
                    <text
                        :x="width - pad.right"
                        :y="thresholdY - 4"
                        text-anchor="end"
                        fill="#fda4af"
                        font-size="9.5"
                        font-family="monospace"
                    >
                        {{ ppsThreshold }} pps
                    </text>

                    <path :d="areaPath" fill="rgba(56, 189, 248, 0.15)" />
                    <path
                        :d="linePath"
                        fill="none"
                        stroke="#38bdf8"
                        stroke-width="2"
                        stroke-linejoin="round"
                    />

                    <g v-for="(pt, idx) in points" :key="pt.id || idx">
                        <circle
                            :cx="pt.x"
                            :cy="pt.y"
                            :r="hoveredIdx === idx ? 5 : 3.5"
                            :fill="dotColor(pt.status)"
                            stroke="#020617"
                            stroke-width="1.5"
                            class="cursor-pointer"
                            @mouseenter="hoveredIdx = idx"
                            @mouseleave="hoveredIdx = null"
                        />
                        <text
                            v-if="idx === 0 || idx === points.length - 1 || idx % 4 === 0"
                            :x="pt.x"
                            :y="height - 5"
                            text-anchor="middle"
                            fill="#cbd5e1"
                            font-size="9.5"
                            font-family="monospace"
                        >
                            {{ pt.time }}
                        </text>
                    </g>
                </svg>

                <div
                    class="flex items-center justify-between text-[11px] font-mono px-1 pt-1.5 border-t"
                    style="border-color:#1e293b;color:#ffffff;"
                >
                    <template v-if="activePoint">
                        <span style="color:#ffffff;">
                            {{ activePoint.time }} • {{ activePoint.ip }} ({{ activePoint.protocol }})
                        </span>
                        <span :style="{ color: dotColor(activePoint.status) }">
                            {{ activePoint.pps }} pps • SYN {{ activePoint.synPercent }}% • {{ activePoint.status }}
                        </span>
                    </template>
                    <template v-else>
                        <span style="color:#cbd5e1;">{{ points.length }} sampel</span>
                        <span style="color:#cbd5e1;">Limit {{ ppsThreshold }} pps</span>
                    </template>
                </div>
            </div>

            <!-- Panel Batang Protokol -->
            <div
                class="rounded-lg border p-3 flex flex-col justify-between space-y-3"
                style="background-color:#020617;border-color:#1e293b;"
            >
                <div class="space-y-2.5">
                    <div class="flex items-center justify-between">
                        <span class="text-[11px] font-bold uppercase tracking-wider" style="color:#ffffff;">
                            Protokol
                        </span>
                        <span class="text-[10px] font-mono" style="color:#cbd5e1;">
                            Total PPS
                        </span>
                    </div>

                    <div class="space-y-2.5">
                        <div v-for="bar in protocolBars" :key="bar.protocol" class="space-y-1">
                            <div class="flex items-center justify-between text-[11px] font-mono">
                                <span style="color:#ffffff;">{{ bar.protocol }}</span>
                                <span style="color:#cbd5e1;">{{ bar.totalPps }} pps</span>
                            </div>
                            <div
                                class="h-2 w-full rounded overflow-hidden"
                                style="background-color:#1e293b;"
                            >
                                <div
                                    class="h-full rounded transition-all duration-300"
                                    :style="{
                                        width: `${bar.widthPercent}%`,
                                        backgroundColor: '#38bdf8',
                                    }"
                                ></div>
                            </div>
                        </div>
                    </div>
                </div>

                <div
                    v-if="latestSample"
                    class="border-t pt-2 flex items-center justify-between text-[11px] font-mono"
                    style="border-color:#1e293b;"
                >
                    <span style="color:#cbd5e1;">Last IP</span>
                    <span style="color:#ffffff;">{{ latestSample.ip }}</span>
                </div>
            </div>
        </div>
    </div>
</template>