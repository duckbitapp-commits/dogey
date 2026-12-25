// ============================================================
// DOGEY — Formatting & rounding
// ============================================================
import { CONFIG } from './config.js';

// ---- Format with fixed decimals, no thousands separator ----
export function fmt(value, decimals = 2) {
    if (value === null || value === undefined || isNaN(value)) return '0.00';
    return Number(value).toFixed(decimals);
}

// ---- Format with thousand separators ----
export function fmtUsdt(value) {
    if (value === null || value === undefined || isNaN(value)) return '0.00';
    return Number(value).toLocaleString('en-US', {
        minimumFractionDigits: CONFIG.USDT_DECIMALS,
        maximumFractionDigits: CONFIG.USDT_DECIMALS
    });
}

export function fmtCoin(coin, amount) {
    const d = coin === 'btc' ? CONFIG.BTC_DECIMALS : coin === 'doge' ? CONFIG.DOGE_DECIMALS : CONFIG.USDT_DECIMALS;
    return Number(amount).toFixed(d);
}

export function fmtPct(value) {
    const n = Number(value);
    if (isNaN(n)) return '0.00%';
    const sign = n >= 0 ? '+' : '';
    return `${sign}${n.toFixed(2)}%`;
}

export function fmtPrice(value, coin = 'usdt') {
    const n = Number(value);
    if (isNaN(n)) return '$0.00';
    if (n < 1) return '$' + n.toFixed(4);
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtAddress(addr) {
    if (!addr) return '';
    if (addr.length <= 12) return addr;
    return addr.slice(0, 6) + '...' + addr.slice(-4);
}

// ---- Rounding helpers for deposit/withdraw ----

// Deposit: round UP to keep platform from losing fractions
export function roundUp(value, decimals) {
    const factor = Math.pow(10, decimals);
    return Math.ceil(value * factor) / factor;
}

// Withdraw: round DOWN to keep platform from losing fractions
export function roundDown(value, decimals) {
    const factor = Math.pow(10, decimals);
    return Math.floor(value * factor) / factor;
}

// Convert USDT amount to coin amount (deposit: round UP)
export function usdtToCoinDeposit(usdtAmount, coinPrice, coin) {
    if (!coinPrice || coinPrice <= 0) return 0;
    const raw = usdtAmount / coinPrice;
    const decimals = coin === 'btc' ? CONFIG.BTC_DECIMALS : CONFIG.DOGE_DECIMALS;
    return roundUp(raw, decimals);
}

// Convert USDT amount to coin amount (withdraw: round DOWN)
export function usdtToCoinWithdraw(usdtAmount, coinPrice, coin) {
    if (!coinPrice || coinPrice <= 0) return 0;
    const raw = usdtAmount / coinPrice;
    const decimals = coin === 'btc' ? CONFIG.BTC_DECIMALS : CONFIG.DOGE_DECIMALS;
    return roundDown(raw, decimals);
}

// Convert coin amount to USDT value
export function coinToUsdt(coinAmount, coinPrice) {
    return Number(coinAmount) * Number(coinPrice);
}

// Withdraw fee calculation
export function calculateWithdrawFee(usdtAmount) {
    return usdtAmount * (CONFIG.WITHDRAW_FEE_PCT / 100);
}

// Total cost of a withdrawal (amount + fee)
export function calculateWithdrawTotal(usdtAmount) {
    return usdtAmount + calculateWithdrawFee(usdtAmount);
}
