// ============================================================
// DOGEY — Charts (lightweight-charts wrapper)
// ============================================================
import { CONFIG } from './config.js';

const LWC_URL = 'https://cdn.jsdelivr.net/npm/lightweight-charts@4.1.1/dist/lightweight-charts.standalone.production.js';

let lwcLoaded = false;
async function loadLWC() {
    if (lwcLoaded || window.LightweightCharts) { lwcLoaded = true; return; }
    await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = LWC_URL;
        s.onload = () => { lwcLoaded = true; resolve(); };
        s.onerror = reject;
        document.head.appendChild(s);
    });
}

async function fetchWithTimeout(url, ms = 8000) {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), ms);
    try {
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(t);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } catch (e) {
        clearTimeout(t);
        throw e;
    }
}

export async function renderCandles(container, symbol, interval = '1h') {
    await loadLWC();
    const pair = CONFIG.KRAKEN_PAIRS[symbol];
    if (!pair) throw new Error(`Unknown symbol: ${symbol}`);

    const map = { '1m': 1, '5m': 5, '15m': 15, '1h': 60, '4h': 240, '1d': 1440 };
    const mins = map[interval] || 60;

    const url = `${CONFIG.KRAKEN_BASE}/OHLC?pair=${pair}&interval=${mins}`;
    let data;
    try {
        data = await fetchWithTimeout(url);
    } catch (e) {
        showRetry(container, () => renderCandles(container, symbol, interval), e.message);
        throw e;
    }
    if (data.error && data.error.length) {
        showRetry(container, () => renderCandles(container, symbol, interval), data.error.join(', '));
        throw new Error(data.error.join(', '));
    }

    const key = Object.keys(data.result).find(k => k !== 'last');
    const rows = data.result[key] || [];

    const candles = rows.map(r => ({
        time: Math.floor(r[0]),
        open: parseFloat(r[1]),
        high: parseFloat(r[2]),
        low: parseFloat(r[3]),
        close: parseFloat(r[4])
    }));

    container.innerHTML = '';

    const chart = LightweightCharts.createChart(container, {
        width: container.clientWidth,
        height: container.clientHeight || 220,
        layout: {
            background: { color: '#1E2329' },
            textColor: '#848E9C',
            fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif'
        },
        grid: {
            vertLines: { color: '#2B3139' },
            horzLines: { color: '#2B3139' }
        },
        rightPriceScale: { borderColor: '#2B3139' },
        timeScale: { borderColor: '#2B3139', timeVisible: true, secondsVisible: false },
        handleScroll: {
            mouseWheel: false,
            pressedMouseMove: false,
            horzTouchDrag: false,
            vertTouchDrag: false
        },
        handleScale: {
            axisPressedMouseMove: false,
            mouseWheel: false,
            pinch: false
        }
    });

    const series = chart.addCandlestickSeries({
        upColor: '#0ECB81',
        downColor: '#F6465D',
        borderUpColor: '#0ECB81',
        borderDownColor: '#F6465D',
        wickUpColor: '#0ECB81',
        wickDownColor: '#F6465D'
    });
    series.setData(candles);

    const volumeSeries = chart.addHistogramSeries({
        priceFormat: { type: 'volume' },
        priceScaleId: '',
        color: '#474D57'
    });
    volumeSeries.setData(rows.map(r => ({
        time: Math.floor(r[0]),
        value: parseFloat(r[6]),
        color: parseFloat(r[4]) >= parseFloat(r[1]) ? 'rgba(14,203,129,0.4)' : 'rgba(246,70,93,0.4)'
    })));

    chart.timeScale().fitContent();

    const onResize = () => chart.applyOptions({ width: container.clientWidth });
    window.addEventListener('resize', onResize);

    return {
        chart,
        series,
        volumeSeries,
        update: (candle) => series.update(candle),
        destroy: () => {
            window.removeEventListener('resize', onResize);
            chart.remove();
        }
    };
}

function showRetry(container, retryFn, msg) {
    container.innerHTML = `
        <div class="empty" style="padding: 32px 16px; text-align: center;">
            <p style="color: var(--text-secondary); margin-bottom: 12px;">Chart could not load. ${msg ? `<br><span style="font-size:0.75rem; opacity:0.7;">${msg}</span>` : ''}</p>
            <button class="btn btn-secondary btn-sm" type="button">↻ Retry</button>
        </div>`;
    const btn = container.querySelector('button');
    if (btn) btn.onclick = () => {
        container.innerHTML = '<div class="loading">Loading...</div>';
        retryFn().catch(() => {});
    };
}

export async function getOHLC(symbol, interval = '1h') {
    const pair = CONFIG.KRAKEN_PAIRS[symbol];
    const map = { '1m': 1, '5m': 5, '15m': 15, '1h': 60, '4h': 240, '1d': 1440 };
    const mins = map[interval] || 60;
    const url = `${CONFIG.KRAKEN_BASE}/OHLC?pair=${pair}&interval=${mins}`;
    const data = await fetchWithTimeout(url);
    const key = Object.keys(data.result).find(k => k !== 'last');
    const rows = data.result[key] || [];
    return rows.map(r => ({
        time: Math.floor(r[0]),
        open: parseFloat(r[1]),
        high: parseFloat(r[2]),
        low: parseFloat(r[3]),
        close: parseFloat(r[4]),
        volume: parseFloat(r[6])
    }));
}
