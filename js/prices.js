// ============================================================
// DOGEY — Live prices
// ============================================================
// Primary: Kraken (US-legal, no key)
// Fallback: Coinbase, then CoinGecko
// ============================================================
import { CONFIG } from './config.js';

let cache = { doge: null, btc: null, usdt: 1, ts: 0, source: null };
const CACHE_MS = 3000;

async function fetchKraken() {
    const dogePair = CONFIG.KRAKEN_PAIRS.doge;
    const btcPair = CONFIG.KRAKEN_PAIRS.btc;
    const url = `${CONFIG.KRAKEN_BASE}/Ticker?pair=${dogePair},${btcPair}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Kraken fetch failed');
    const data = await res.json();
    if (data.error && data.error.length) throw new Error(data.error.join(', '));
    const doge = data.result[dogePair]?.c?.[0];
    const btc = data.result[btcPair]?.c?.[0];
    if (!doge || !btc) throw new Error('Kraken response missing data');
    return {
        doge: parseFloat(doge),
        btc: parseFloat(btc),
        usdt: 1,
        source: 'kraken'
    };
}

async function fetchCoinbase() {
    const [dRes, bRes] = await Promise.all([
        fetch(`${CONFIG.COINBASE_BASE}/prices/${CONFIG.COINBASE_PAIRS.doge}/spot`),
        fetch(`${CONFIG.COINBASE_BASE}/prices/${CONFIG.COINBASE_PAIRS.btc}/spot`)
    ]);
    const dData = await dRes.json();
    const bData = await bRes.json();
    return {
        doge: parseFloat(dData.data.amount),
        btc: parseFloat(bData.data.amount),
        usdt: 1,
        source: 'coinbase'
    };
}

async function fetchCoinGecko() {
    const ids = `${CONFIG.COINGECKO_IDS.doge},${CONFIG.COINGECKO_IDS.btc}`;
    const res = await fetch(`${CONFIG.COINGECKO_BASE}/simple/price?ids=${ids}&vs_currencies=usd`);
    const data = await res.json();
    return {
        doge: data[CONFIG.COINGECKO_IDS.doge].usd,
        btc: data[CONFIG.COINGECKO_IDS.btc].usd,
        usdt: 1,
        source: 'coingecko'
    };
}

export async function getPrices(force = false) {
    if (!force && cache.ts && (Date.now() - cache.ts) < CACHE_MS) {
        return cache;
    }
    // Try Kraken → Coinbase → CoinGecko
    for (const fetcher of [fetchKraken, fetchCoinbase, fetchCoinGecko]) {
        try {
            const result = await fetcher();
            cache = { ...result, ts: Date.now() };
            return cache;
        } catch (e) {
            console.warn(`Price source ${fetcher.name} failed:`, e.message);
        }
    }
    // Total failure — return last known or zero
    return cache;
}

export function getPrice(coin) {
    return cache[coin] || 0;
}

// Subscribe to periodic price updates
export function subscribePrices(callback, intervalMs = 5000) {
    let stopped = false;
    const tick = async () => {
        if (stopped) return;
        try {
            const prices = await getPrices(true);
            callback(prices);
        } catch (e) {
            console.error('Price poll error:', e);
        }
    };
    tick();
    const id = setInterval(tick, intervalMs);
    return () => { stopped = true; clearInterval(id); };
}

// ---------- Convenience: USDT → coin conversions ----------
export function usdtToDoge(usdt, dogePrice) {
    if (!dogePrice) return 0;
    return usdt / dogePrice;
}

export function usdtToBtc(usdt, btcPrice) {
    if (!btcPrice) return 0;
    return usdt / btcPrice;
}

export function dogeToUsdt(doge, dogePrice) {
    return doge * dogePrice;
}

export function btcToUsdt(btc, btcPrice) {
    return btc * btcPrice;
}
