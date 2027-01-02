// ============================================================
// DOGEY — Configuration
// ============================================================

export const CONFIG = {
    // ---- Supabase ----
    SUPABASE_URL: 'https://apatndwrzxvktbrzmfex.supabase.co',
    SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFwYXRuZHdyenh2a3RicnptZmV4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgwOTQ2NTUsImV4cCI6MjExMzY3MDY1NX0.usDmHyDB_T17n5qs9c1hNXsqpST7cdjnsAY3uPfXOYc',

    // ---- Brand ----
    BRAND: 'DOGEY',
    TAGLINE: 'DOGE. But it pays.',

    // ---- Coins ----
    COINS: ['doge', 'btc', 'usdt'],
    COIN_LABELS: { doge: 'DOGE', btc: 'BTC', usdt: 'USDT' },
    COIN_NAMES: { doge: 'Dogecoin', btc: 'Bitcoin', usdt: 'Tether' },

    // ---- Precision ----
    USDT_DECIMALS: 2,
    DOGE_DECIMALS: 2,
    BTC_DECIMALS: 8,

    // ---- Fees ----
    DEPOSIT_FEE_PCT: 0,
    WITHDRAW_FEE_PCT: 0.5,
    WITHDRAW_MIN_USDT: 1000,
    WELCOME_BONUS_USDT: 10,
    WELCOME_VERIFY_DELAY_SEC: 60,

    // ---- Pool ----
    POOL_CYCLE_HOURS: 24,
    POOL_UPDATE_INTERVAL_MS: 5000,

    // ---- Support ----
    SUPPORT_EMAIL: 'dogeyplatform@gmail.com',
    ADMIN_EMAIL: 'duckbitapp@gmail.com',

    // ---- Price APIs ----
    BINANCE_BASE: 'https://api.binance.com/api/v3',
    KRAKEN_BASE: 'https://api.kraken.com/0/public',
    KRAKEN_WS: 'wss://ws.kraken.com',
    COINBASE_BASE: 'https://api.coinbase.com/v2',
    COINGECKO_BASE: 'https://api.coingecko.com/api/v3',

    // ---- CoinGecko coin IDs ----
    COINGECKO_IDS: { doge: 'dogecoin', btc: 'bitcoin', usdt: 'tether' },
    // ---- Kraken pairs ----
    KRAKEN_PAIRS: { doge: 'XDGUSD', btc: 'XXBTZUSD' },
    // ---- Coinbase pairs ----
    COINBASE_PAIRS: { doge: 'DOGE-USD', btc: 'BTC-USD' },
    // ---- Binance symbols ----
    BINANCE_SYMBOLS: { doge: 'DOGEUSDT', btc: 'BTCUSDT' },

    // ---- Price fetch behavior ----
    PRICE_FETCH_TIMEOUT_MS: 5000,

    // ---- FALLBACK PRICES ----
    // Used only if the browser has never cached real prices AND all 4 sources fail.
    // Update these numbers anytime crypto moves significantly.
    // NOTE: These values are persisted to localStorage on every successful fetch,
    // so returning users always get the *last real* price they saw, not this fallback.
    FALLBACK_PRICES: {
        doge: 0.15,
        btc: 65000
    }
};
