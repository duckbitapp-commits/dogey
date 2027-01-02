// ============================================================
// DOGEY — Live prices (bulletproof version)
// ============================================================
// Strategy:
//   1. Immediately return cached prices (localStorage) or FALLBACK_PRICES
//   2. In parallel, try 4 sources with 5s timeout each. First success wins.
//   3. Persist successful prices to localStorage so the next visit is instant.
//   4. Never block the UI. Never show errors. Silently fall back.
// ============================================================
import { CONFIG } from './config.js';

const CACHE_KEY = 'dogey_prices_v1';
const CACHE_MS = 3000;
const STORAGE_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24h

// Seed from localStorage if available (and fresh enough)
let cache = loadCacheFromStorage();

function loadCacheFromStorage() {
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.ts) return null;
        if (Date.now() - parsed.ts > STORAGE_MAX_AGE_MS) return null;
        if (!parsed.doge || !parsed.btc) return null;
        return {
            doge: Number(parsed.doge),
            btc: Number(parsed.btc),
            usdt: 1,
            ts: Number(parsed.ts),
            source: 'storage'
        };
    } catch (_) { return null; }
}

function saveCacheToStorage(prices) {
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({
            doge: prices.doge,
            btc: prices.btc,
            ts: prices.ts
        }));
    } catch (_) { /* quota exceeded / private mode — silent */ }
}

function fallbackPrices() {
    return {
        doge: CONFIG.FALLBACK_PRICES.doge,
        btc: CONFIG.FALLBACK_PRICES.btc,
        usdt: 1,
        ts: 0,
        source: 'fallback'
    };
}

// ---------- Fetchers (each returns { doge, btc }) or throws ----------

async function fetchWithTimeout(url, ms = CONFIG.PRICE_FETCH_TIMEOUT_MS) {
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

async function fetchBinance() {
    const dSym = CONFIG.BINANCE_SYMBOLS.doge;
    const bSym = CONFIG.BINANCE_SYMBOLS.btc;
    const url = `${CONFIG.BINANCE_BASE}/ticker/price?symbols=${encodeURIComponent(JSON.stringify([dSym, bSym]))}`;
    const data = await fetchWithTimeout(url);
    const doge = data.find(x => x.symbol === dSym)?.price;
    const btc = data.find(x => x.symbol === bSym)?.price;
    if (!doge || !btc) throw new Error('Binance response incomplete');
    return { doge: Number(doge), btc: Number(btc), usdt: 1, source: 'binance' };
}

async function fetchKraken() {
    const dPair = CONFIG.KRAKEN_PAIRS.doge;
    const bPair = CONFIG.KRAKEN_PAIRS.btc;
    const url = `${CONFIG.KRAKEN_BASE}/Ticker?pair=${dPair},${bPair}`;
    const data = await fetchWithTimeout(url);
    if (data.error && data.error.length) throw new Error(data.error.join(', '));
    // Kraken sometimes returns alternate key names — find by "c" property
    const resultKeys = Object.keys(data.result || {});
    let doge, btc;
    for (const k of resultKeys) {
        if (k.includes('XDG') || k.includes('DOGE')) doge = data.result[k]?.c?.[0];
        if (k.includes('XBT') || k.includes('XXBT') || k.includes('BTC')) btc = data.result[k]?.c?.[0];
    }
    if (!doge || !btc) throw new Error('Kraken response incomplete');
    return { doge: Number(doge), btc: Number(btc), usdt: 1, source: 'kraken' };
}

async function fetchCoinbase() {
    const [dRes, bRes] = await Promise.all([
        fetchWithTimeout(`${CONFIG.COINBASE_BASE}/prices/${CONFIG.COINBASE_PAIRS.doge}/spot`),
        fetchWithTimeout(`${CONFIG.COINBASE_BASE}/prices/${CONFIG.COINBASE_PAIRS.btc}/spot`)
    ]);
    const doge = dRes?.data?.amount;
    const btc = bRes?.data?.amount;
    if (!doge || !btc) throw new Error('Coinbase response incomplete');
    return { doge: Number(doge), btc: Number(btc), usdt: 1, source: 'coinbase' };
}

async function fetchCoinGecko() {
    const ids = `${CONFIG.COINGECKO_IDS.doge},${CONFIG.COINGECKO_IDS.btc}`;
    const data = await fetchWithTimeout(`${CONFIG.COINGECKO_BASE}/simple/price?ids=${ids}&vs_currencies=usd`);
    const doge = data[CONFIG.COINGECKO_IDS.doge]?.usd;
    const btc = data[CONFIG.COINGECKO_IDS.btc]?.usd;
    if (!doge || !btc) throw new Error('CoinGecko response incomplete');
    return { doge: Number(doge), btc: Number(btc), usdt: 1, source: 'coingecko' };
}

// Parallel fetch, first success wins. Order matters: Binance → Kraken → Coinbase → CoinGecko.
async function fetchAllParallel() {
    const attempts = [
        fetchBinance().catch(e => { console.warn('[prices] Binance:', e.message); throw e; }),
        fetchKraken().catch(e => { console.warn('[prices] Kraken:', e.message); throw e; }),
        fetchCoinbase().catch(e => { console.warn('[prices] Coinbase:', e.message); throw e; }),
        fetchCoinGecko().catch(e => { console.warn('[prices] CoinGecko:', e.message); throw e; })
    ];
    try {
        const winner = await Promise.any(attempts);
        return winner;
    } catch (_) {
        // All 4 failed
        throw new Error('All price sources failed');
    }
}

// ---------- Public API ----------

export async function getPrices(force = false) {
    // 1. If we have a fresh-enough cache (in-memory), return it
    if (!force && cache && cache.ts && (Date.now() - cache.ts) < CACHE_MS) {
        return cache;
    }

    // 2. Kick off a fetch
    try {
        const result = await fetchAllParallel();
        cache = { ...result, ts: Date.now() };
        saveCacheToStorage(cache);
        return cache;
    } catch (e) {
        // All sources failed.
        // Return best available: in-memory cache → localStorage cache → fallback
        if (cache && cache.doge && cache.btc) return cache;
        const stored = loadCacheFromStorage();
        if (stored) { cache = stored; return cache; }
        cache = fallbackPrices();
        return cache;
    }
}

export function getPrice(coin) {
    if (cache && cache[coin]) return cache[coin];
    const stored = loadCacheFromStorage();
    if (stored && stored[coin]) return stored[coin];
    return CONFIG.FALLBACK_PRICES[coin] || 0;
}

export function subscribePrices(callback, intervalMs = 5000) {
    let stopped = false;
    const tick = async () => {
        if (stopped) return;
        try {
            const prices = await getPrices(true);
            callback(prices);
        } catch (e) {
            console.warn('[prices] poll error:', e.message);
            // Still call callback with best available
            callback(cache || fallbackPrices());
        }
    };
    tick();
    const id = setInterval(tick, intervalMs);
    return () => { stopped = true; clearInterval(id); };
}

// ---------- Convenience ----------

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
