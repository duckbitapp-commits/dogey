// ============================================================
// DOGEY — Dashboard logic
// ============================================================
import { supabase, requireAuth, getProfile } from './supabase.js';
import { CONFIG } from './config.js';
import { getPrices, subscribePrices } from './prices.js';
import { getPool, subscribePool } from './pool.js';
import { fmtUsdt, fmtCoin, fmtPct } from './format.js';
import { injectHeader, updateTicker } from './guard.js';
import { animateBalance, timeAgo } from './ui.js';

await injectHeader();
const session = await requireAuth();
if (!session) throw new Error('Not authed');

// ---- Load profile ----
let profile = await getProfile();
if (!profile) {
    window.location.href = 'index.html';
    throw new Error('No profile');
}

// ---- Bonus banner ----
if (profile.welcome_bonus_status === 'pending') {
    const banner = document.getElementById('bonus-banner');
    if (banner) banner.style.display = 'block';
}

// ---- Balance ----
const balanceEl = document.getElementById('balance-value');
const subEl = document.getElementById('balance-sub');
balanceEl.dataset.current = profile.usdt_balance || 0;
balanceEl.innerHTML = `${fmtUsdt(profile.usdt_balance || 0)}<span class="currency">USDT</span>`;

// ---- Prices ----
subscribePrices((prices) => {
    updateTicker(prices);
}, 5000);
const initialPrices = await getPrices(true);
updateTicker(initialPrices);

// ---- Pool ----
const pool = await getPool();
let lastPoolTotal = Number(pool.total_usdt) || 0;

document.getElementById('pool-cycle-badge').textContent = `Cycle #${pool.cycle_number}`;
const todayEl = document.getElementById('pool-today');
todayEl.textContent = fmtPct(pool.today_growth_pct);
todayEl.classList.toggle('negative', pool.today_growth_pct < 0);
document.getElementById('pool-total').textContent = `${fmtUsdt(pool.total_usdt)} USDT`;

// Share display
const sharePct = lastPoolTotal > 0 ? (profile.usdt_balance / lastPoolTotal) * 100 : 0;
subEl.textContent = `You own ${sharePct.toFixed(3)}% of the pool`;

// ---- Live pool subscription (fixed math) ----
subscribePool((newPool) => {
    const newTotal = Number(newPool.total_usdt) || 0;
    document.getElementById('pool-total').textContent = `${fmtUsdt(newTotal)} USDT`;
    todayEl.textContent = fmtPct(newPool.today_growth_pct);
    todayEl.classList.toggle('negative', newPool.today_growth_pct < 0);
    document.getElementById('pool-cycle-badge').textContent = `Cycle #${newPool.cycle_number}`;

    // Balance tick: only react if pool total actually changed
    if (lastPoolTotal > 0 && newTotal > 0 && newTotal !== lastPoolTotal && profile.usdt_balance > 0) {
        const growthFactor = newTotal / lastPoolTotal;
        const newBalance = profile.usdt_balance * growthFactor;
        profile.usdt_balance = newBalance;
        animateBalance(balanceEl, newBalance, 2);

        // Update share %
        const newShare = (newBalance / newTotal) * 100;
        subEl.textContent = `You own ${newShare.toFixed(3)}% of the pool`;
    }
    lastPoolTotal = newTotal;
});

// ---- Recent transactions ----
async function loadRecent() {
    const el = document.getElementById('recent-tx');
    const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false })
        .limit(5);
    if (error || !data?.length) {
        el.innerHTML = '<div class="empty" style="padding: 32px 16px;"><p>No transactions yet.</p></div>';
        return;
    }
    el.innerHTML = data.map(tx => `
        <div class="flex-between" style="padding: 12px 16px; border-bottom: 1px solid var(--border); gap: 12px;">
            <div style="min-width: 0;">
                <div style="font-weight: 500; text-transform: capitalize; font-size: 0.9rem;">${tx.type.replace('_',' ')}</div>
                <div class="text-2" style="font-size: 0.75rem;">${timeAgo(tx.created_at)}</div>
            </div>
            <div style="text-align: right; min-width: 0;">
                <div class="mono" style="font-weight: 600; font-size: 0.9rem;">${tx.type === 'withdraw' ? '-' : '+'}${fmtUsdt(tx.usdt_value)} USDT</div>
                <span class="badge badge-${tx.status}">${tx.status}</span>
            </div>
        </div>
    `).join('');
}
loadRecent();
