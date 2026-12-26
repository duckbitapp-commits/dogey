// ============================================================
// DOGEY — Admin God Panel
// ============================================================
import { supabase, requireAdmin } from './supabase.js';
import { CONFIG } from './config.js';
import { fmtUsdt, fmtCoin, fmtPct, fmtAddress, usdtToCoinWithdraw } from './format.js';
import { getPrices } from './prices.js';
import { injectHeader } from './guard.js';
import { toast, confirmModal, promptModal } from './ui.js';

injectHeader();
const profile = await requireAdmin();
if (!profile) throw new Error('Not admin');

const adminId = profile.id;

// ============================================================
// Tabs
// ============================================================
document.querySelectorAll('.admin-tab').forEach(tab => {
    tab.onclick = () => {
        document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        document.querySelectorAll('.admin-section').forEach(s => s.classList.add('hidden'));
        document.getElementById(`tab-${tab.dataset.tab}`).classList.remove('hidden');
        if (tab.dataset.tab === 'queue') loadQueue();
        if (tab.dataset.tab === 'pool') loadPool();
        if (tab.dataset.tab === 'users') loadUsers();
        if (tab.dataset.tab === 'settings') loadSettings();
        if (tab.dataset.tab === 'audit') loadAudit();
    };
});

// ============================================================
// Audit log helper
// ============================================================
async function audit(action, targetUserId, amountUsdt, note) {
    await supabase.from('admin_audit').insert({
        admin_id: adminId,
        target_user_id: targetUserId,
        action,
        amount_usdt: amountUsdt,
        note
    });
}

// ============================================================
// QUEUE — pending deposits & withdrawals
// ============================================================
async function loadQueue() {
    const el = document.getElementById('tab-queue');
    el.innerHTML = '<div class="loading">Loading...</div>';
    const { data, error } = await supabase
        .from('transactions')
        .select('*, profiles!transactions_user_id_fkey(display_name, phone)')
        .in('type', ['deposit', 'withdraw'])
        .eq('status', 'pending')
        .order('created_at', { ascending: false });
    if (error) { el.innerHTML = `<div class="error-msg">${error.message}</div>`; return; }
    if (!data.length) { el.innerHTML = '<div class="empty"><h3>Queue is clear</h3><p>No pending deposits or withdrawals.</p></div>'; return; }

    el.innerHTML = `<h2>Pending Approvals (${data.length})</h2>` + data.map(tx => {
        const isDeposit = tx.type === 'deposit';
        return `<div class="admin-card">
            <div class="approval-row">
                <div class="head">
                    <div>
                        <div class="flex gap-8" style="align-items: center;">
                            <span class="badge badge-pending">${isDeposit ? 'DEPOSIT' : 'WITHDRAW'}</span>
                            <span class="text-2" style="font-size: 0.75rem;">${new Date(tx.created_at).toLocaleString()}</span>
                        </div>
                        <div style="margin-top: 6px; font-weight: 600;">${tx.profiles?.display_name || 'Unknown'}</div>
                        <div class="text-2" style="font-size: 0.8rem;">${tx.profiles?.phone || '—'}</div>
                    </div>
                    <div style="text-align: right;">
                        <div class="mono" style="font-size: 1.1rem; font-weight: 700;">${fmtUsdt(tx.usdt_value)} USDT</div>
                        <div class="text-2 mono" style="font-size: 0.78rem;">${tx.coin ? fmtCoin(tx.coin, tx.amount) + ' ' + CONFIG.COIN_LABELS[tx.coin] : ''}</div>
                        ${tx.fee_usdt ? `<div class="text-2" style="font-size: 0.75rem;">Fee: ${fmtUsdt(tx.fee_usdt)} USDT</div>` : ''}
                    </div>
                </div>
                ${isDeposit && tx.tx_hash ? `<div class="text-2 mono" style="font-size: 0.75rem; word-break: break-all;">TxID: ${tx.tx_hash}</div>` : ''}
                ${!isDeposit && tx.address ? `<div class="text-2 mono" style="font-size: 0.75rem; word-break: break-all;">Send to: ${tx.address}</div>` : ''}
                <div class="actions">
                    <button class="btn btn-success btn-sm" data-approve="${tx.id}" data-type="${tx.type}" data-uid="${tx.user_id}" data-usdt="${tx.usdt_value}" data-coin="${tx.coin||''}" data-amount="${tx.amount}" data-fee="${tx.fee_usdt||0}">Approve</button>
                    <button class="btn btn-danger btn-sm" data-reject="${tx.id}" data-type="${tx.type}" data-uid="${tx.user_id}" data-usdt="${tx.usdt_value}" data-fee="${tx.fee_usdt||0}">Reject</button>
                </div>
            </div>
        </div>`;
    }).join('');

    // Wire buttons
    el.querySelectorAll('[data-approve]').forEach(btn => {
        btn.onclick = async () => {
            const id = btn.dataset.approve;
            const type = btn.dataset.type;
            const uid = btn.dataset.uid;
            const usdt = parseFloat(btn.dataset.usdt);
            const coin = btn.dataset.coin;
            const amount = parseFloat(btn.dataset.amount);
            const fee = parseFloat(btn.dataset.fee);

            const ok = await confirmModal({
                title: 'Approve transaction?',
                message: type === 'deposit'
                    ? `Credit ${fmtUsdt(usdt)} USDT to this user's balance?`
                    : `Mark this withdrawal of ${fmtUsdt(usdt)} USDT as sent?`,
                confirmText: 'Approve'
            });
            if (!ok) return;

            try {
                if (type === 'deposit') {
                    const { data: prof } = await supabase.from('profiles').select('usdt_balance').eq('id', uid).single();
                    const newBal = Number(prof.usdt_balance || 0) + usdt;
                    await supabase.from('profiles').update({ usdt_balance: newBal }).eq('id', uid);
                    // Add to holdings
                    const { data: h } = await supabase.from('holdings').select('*').eq('user_id', uid).eq('coin', coin).maybeSingle();
                    if (h) await supabase.from('holdings').update({ amount: Number(h.amount) + amount }).eq('id', h.id);
                    else await supabase.from('holdings').insert({ user_id: uid, coin, amount });
                }
                // Mark confirmed
                await supabase.from('transactions').update({
                    status: type === 'deposit' ? 'confirmed' : 'completed',
                    admin_id: adminId,
                    resolved_at: new Date().toISOString()
                }).eq('id', id);
                await audit(`approve_${type}`, uid, usdt, `${type} approved`);
                toast(`${type} approved.`);
                loadQueue();
            } catch (e) {
                toast(e.message || 'Approve failed', 'error');
            }
        };
    });

    el.querySelectorAll('[data-reject]').forEach(btn => {
        btn.onclick = async () => {
            const id = btn.dataset.reject;
            const type = btn.dataset.type;
            const uid = btn.dataset.uid;
            const usdt = parseFloat(btn.dataset.usdt);
            const fee = parseFloat(btn.dataset.fee);

            const ok = await confirmModal({
                title: 'Reject transaction?',
                message: type === 'withdraw'
                    ? `Cancel this withdrawal and refund ${fmtUsdt(usdt + fee)} USDT to the user?`
                    : 'Cancel this deposit request?',
                confirmText: 'Reject',
                danger: true
            });
            if (!ok) return;

            try {
                if (type === 'withdraw') {
                    // Refund the balance
                    const { data: prof } = await supabase.from('profiles').select('usdt_balance').eq('id', uid).single();
                    const newBal = Number(prof.usdt_balance || 0) + usdt + fee;
                    await supabase.from('profiles').update({ usdt_balance: newBal }).eq('id', uid);
                }
                await supabase.from('transactions').update({
                    status: 'cancelled',
                    admin_id: adminId,
                    resolved_at: new Date().toISOString()
                }).eq('id', id);
                await audit(`reject_${type}`, uid, usdt, `${type} rejected`);
                toast(`${type} rejected.`);
                loadQueue();
            } catch (e) {
                toast(e.message || 'Reject failed', 'error');
            }
        };
    });
}

// ============================================================
// POOL — Bullish / Bearish / Inject / Reset
// ============================================================
async function loadPool() {
    const el = document.getElementById('tab-pool');
    el.innerHTML = '<div class="loading">Loading...</div>';
    const { data: pool } = await supabase.from('pool').select('*').eq('id', 1).single();
    const { data: history } = await supabase.from('pool_history').select('*').order('cycle_number', { ascending: false }).limit(28);

    el.innerHTML = `
        <h2>Pool Control</h2>
        <div class="card" style="margin-bottom: 20px;">
            <div class="flex-between" style="margin-bottom: 12px;">
                <div>
                    <div class="text-2" style="font-size: 0.8rem; text-transform: uppercase;">Total Pool</div>
                    <div class="mono" style="font-size: 1.5rem; font-weight: 700; color: var(--gold);">${fmtUsdt(pool.total_usdt)} USDT</div>
                </div>
                <div style="text-align: right;">
                    <div class="text-2" style="font-size: 0.8rem; text-transform: uppercase;">Cycle #${pool.cycle_number}</div>
                    <div class="mono" style="font-size: 1.2rem; color: ${pool.today_growth_pct >= 0 ? 'var(--green)' : 'var(--red)'};">${fmtPct(pool.today_growth_pct)}</div>
                </div>
            </div>
        </div>

        <h3>Push Growth</h3>
        <p class="text-2" style="font-size: 0.85rem; margin-bottom: 12px;">Applies a percentage change to every user's balance in real time.</p>
        <div class="god-grid" style="margin-bottom: 20px;">
            <button class="god-btn bull" data-growth="2">Bullish +2%</button>
            <button class="god-btn bull" data-growth="5">Bullish +5%</button>
            <button class="god-btn bull" data-growth="10">Bullish +10%</button>
            <button class="god-btn bull" data-growth="20">Bullish +20%</button>
            <button class="god-btn bear" data-growth="-1">Bearish −1%</button>
            <button class="god-btn bear" data-growth="-3">Bearish −3%</button>
            <button class="god-btn bear" data-growth="-5">Bearish −5%</button>
            <button class="god-btn inject" data-inject>Inject Cycle</button>
        </div>

        <h3>Recent Cycles</h3>
        <div class="table-wrap">
            <table class="table">
                <thead><tr><th>Cycle</th><th>Date</th><th class="num">Growth</th><th class="num">Pool After</th></tr></thead>
                <tbody>
                    ${(history || []).map(h => `<tr>
                        <td class="mono">#${h.cycle_number}</td>
                        <td>${h.date}</td>
                        <td class="num ${h.growth_pct >= 0 ? 'text-green' : 'text-red'}">${fmtPct(h.growth_pct)}</td>
                        <td class="num">${fmtUsdt(h.total_usdt_after)} USDT</td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>
    `;

    // Wire growth buttons
    el.querySelectorAll('[data-growth]').forEach(btn => {
        btn.onclick = async () => {
            const pct = parseFloat(btn.dataset.growth);
            const ok = await confirmModal({
                title: `${pct > 0 ? 'Bullish' : 'Bearish'} ${pct > 0 ? '+' : ''}${pct}%?`,
                message: `Apply ${pct > 0 ? '+' : ''}${pct}% to every user's balance immediately?`,
                confirmText: 'Apply',
                danger: pct < 0
            });
            if (!ok) return;
            try {
                await applyGrowth(pct);
                toast(`Applied ${pct > 0 ? '+' : ''}${pct}% to all balances.`);
                loadPool();
            } catch (e) {
                toast(e.message || 'Failed', 'error');
            }
        };
    });

    const injectBtn = el.querySelector('[data-inject]');
    if (injectBtn) {
        injectBtn.onclick = async () => {
            const ok = await confirmModal({
                title: 'Inject new cycle?',
                message: 'Generate a new cycle now (new pool_history row + bot trades)?',
                confirmText: 'Inject'
            });
            if (!ok) return;
            try {
                await injectCycle();
                toast('New cycle injected.');
                loadPool();
            } catch (e) {
                toast(e.message || 'Failed', 'error');
            }
        };
    }
}

async function applyGrowth(pct) {
    const { data: pool } = await supabase.from('pool').select('*').eq('id', 1).single();
    const factor = 1 + (pct / 100);
    const newTotal = Number(pool.total_usdt) * factor;

    // Update pool
    await supabase.from('pool').update({
        total_usdt: newTotal,
        today_growth_pct: pct,
        cycle_number: pool.cycle_number + 1,
        last_cycle_at: new Date().toISOString()
    }).eq('id', 1);

    // Update every profile's balance proportionally
    const { data: profiles } = await supabase.from('profiles').select('id, usdt_balance').eq('is_admin', false);
    for (const p of profiles || []) {
        if (Number(p.usdt_balance) > 0) {
            await supabase.from('profiles').update({ usdt_balance: Number(p.usdt_balance) * factor }).eq('id', p.id);
        }
    }

    // Insert pool_history
    const today = new Date().toISOString().split('T')[0];
    await supabase.from('pool_history').insert({
        cycle_number: pool.cycle_number + 1,
        date: today,
        growth_pct: pct,
        total_usdt_after: newTotal
    });

    await audit('force_growth', null, null, `Applied ${pct > 0 ? '+' : ''}${pct}% to pool`);
}

async function injectCycle() {
    const { data: pool } = await supabase.from('pool').select('*').eq('id', 1).single();
    // A modest automatic growth (random between 0.5% and 2.5%)
    const pct = parseFloat((Math.random() * 2 + 0.5).toFixed(2));
    await applyGrowth(pct);
}

// ============================================================
// USERS — list, add/deduct balance, force deposit/withdraw, edit profile
// ============================================================
async function loadUsers() {
    const el = document.getElementById('tab-users');
    el.innerHTML = '<div class="loading">Loading...</div>';
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) { el.innerHTML = `<div class="error-msg">${error.message}</div>`; return; }
    if (!data.length) { el.innerHTML = '<div class="empty"><p>No users yet.</p></div>'; return; }

    el.innerHTML = `<h2>Users (${data.length})</h2>` + data.map(u => `
        <div class="admin-card" data-uid="${u.id}">
            <div class="user-card-head">
                <div>
                    <div class="name">${u.display_name || 'Unnamed'} ${u.is_admin ? '<span class="badge badge-confirmed" style="margin-left:4px;">ADMIN</span>' : ''}</div>
                    <div class="text-2 mono" style="font-size: 0.72rem; margin-top: 2px;">${u.id}</div>
                    ${u.phone ? `<div class="text-2" style="font-size: 0.8rem; margin-top: 2px;">${u.phone}</div>` : ''}
                </div>
                <div style="text-align: right;">
                    <div class="balance">${fmtUsdt(u.usdt_balance)} USDT</div>
                    <div class="badge badge-${u.welcome_bonus_status === 'credited' ? 'confirmed' : 'pending'}" style="margin-top: 4px;">${u.welcome_bonus_status}</div>
                </div>
            </div>
            <div class="user-actions">
                <button class="btn btn-success btn-sm" data-act="add" data-uid="${u.id}">+ Add USDT</button>
                <button class="btn btn-danger btn-sm" data-act="deduct" data-uid="${u.id}">− Deduct</button>
                <button class="btn btn-secondary btn-sm" data-act="force_deposit" data-uid="${u.id}">Force Deposit</button>
                <button class="btn btn-secondary btn-sm" data-act="force_withdraw" data-uid="${u.id}">Force Withdraw</button>
                <button class="btn btn-secondary btn-sm" data-act="edit" data-uid="${u.id}">Edit Profile</button>
                <button class="btn btn-danger btn-sm" data-act="delete" data-uid="${u.id}">Delete</button>
            </div>
        </div>
    `).join('');

    el.querySelectorAll('[data-act]').forEach(btn => {
        btn.onclick = async () => {
            const act = btn.dataset.act;
            const uid = btn.dataset.uid;
            const user = data.find(u => u.id === uid);
            if (act === 'add' || act === 'deduct') {
                const input = await promptModal({
                    title: act === 'add' ? 'Add USDT' : 'Deduct USDT',
                    label: `Amount (USDT) — current: ${fmtUsdt(user.usdt_balance)}`,
                    defaultValue: '100',
                    confirmText: act === 'add' ? 'Add' : 'Deduct'
                });
                if (!input) return;
                const amt = parseFloat(input);
                if (isNaN(amt) || amt <= 0) { toast('Invalid amount', 'error'); return; }
                const newBal = act === 'add' ? Number(user.usdt_balance) + amt : Math.max(0, Number(user.usdt_balance) - amt);
                await supabase.from('profiles').update({ usdt_balance: newBal }).eq('id', uid);
                await audit(act === 'add' ? 'admin_add' : 'admin_deduct', uid, amt, `Admin ${act}ed ${amt} USDT`);
                toast(`${act === 'add' ? 'Added' : 'Deducted'} ${amt} USDT.`);
                loadUsers();
            }
            if (act === 'force_deposit') {
                const input = await promptModal({
                    title: 'Force deposit',
                    label: 'USDT amount',
                    defaultValue: '500',
                    confirmText: 'Create deposit'
                });
                if (!input) return;
                const amt = parseFloat(input);
                if (isNaN(amt) || amt <= 0) return;
                const prices = await getPrices(true);
                const dogeAmount = amt / prices.doge;
                const { error } = await supabase.from('transactions').insert({
                    user_id: uid,
                    type: 'deposit',
                    coin: 'doge',
                    amount: dogeAmount,
                    usdt_value: amt,
                    status: 'confirmed',
                    admin_id: adminId,
                    notes: 'Admin forced deposit',
                    resolved_at: new Date().toISOString()
                });
                if (error) { toast(error.message, 'error'); return; }
                await supabase.from('profiles').update({ usdt_balance: Number(user.usdt_balance) + amt }).eq('id', uid);
                await audit('force_deposit', uid, amt, `Admin forced ${amt} USDT deposit`);
                toast(`Forced deposit of ${amt} USDT.`);
                loadUsers();
            }
            if (act === 'force_withdraw') {
                const input = await promptModal({
                    title: 'Force withdrawal',
                    label: 'USDT amount',
                    defaultValue: '500',
                    confirmText: 'Create withdrawal'
                });
                if (!input) return;
                const amt = parseFloat(input);
                if (isNaN(amt) || amt <= 0) return;
                const prices = await getPrices(true);
                const dogeAmount = amt / prices.doge;
                const { error } = await supabase.from('transactions').insert({
                    user_id: uid,
                    type: 'withdraw',
                    coin: 'doge',
                    amount: dogeAmount,
                    usdt_value: amt,
                    status: 'completed',
                    admin_id: adminId,
                    notes: 'Admin forced withdrawal',
                    resolved_at: new Date().toISOString()
                });
                if (error) { toast(error.message, 'error'); return; }
                await supabase.from('profiles').update({ usdt_balance: Math.max(0, Number(user.usdt_balance) - amt) }).eq('id', uid);
                await audit('force_withdraw', uid, amt, `Admin forced ${amt} USDT withdrawal`);
                toast(`Forced withdrawal of ${amt} USDT.`);
                loadUsers();
            }
            if (act === 'edit') {
                const newName = await promptModal({
                    title: 'Edit profile',
                    label: `Display name (current: ${user.display_name || 'none'})`,
                    defaultValue: user.display_name || '',
                    confirmText: 'Save name'
                });
                if (newName === null) return;
                const newPhone = await promptModal({
                    title: 'Edit profile',
                    label: `Phone (current: ${user.phone || 'none'})`,
                    defaultValue: user.phone || '',
                    confirmText: 'Save phone'
                });
                if (newPhone === null) return;
                await supabase.from('profiles').update({ display_name: newName, phone: newPhone }).eq('id', uid);
                await audit('edit_profile', uid, null, `Admin edited profile`);
                toast('Profile updated.');
                loadUsers();
            }
            if (act === 'delete') {
                const ok = await confirmModal({
                    title: 'Delete user?',
                    message: `This deletes the profile for ${user.display_name || 'this user'}. Their auth account remains but they can't use the platform. This is destructive.`,
                    confirmText: 'Delete',
                    danger: true
                });
                if (!ok) return;
                const ok2 = await confirmModal({
                    title: 'Are you absolutely sure?',
                    message: 'This cannot be undone. Type confirm in the next step.',
                    confirmText: 'Yes, delete',
                    danger: true
                });
                if (!ok2) return;
                await supabase.from('profiles').delete().eq('id', uid);
                await audit('delete_user', uid, null, 'Admin deleted user profile');
                toast('User deleted.');
                loadUsers();
            }
        };
    });
}

// ============================================================
// SETTINGS — wallets + QR URLs
// ============================================================
async function loadSettings() {
    const el = document.getElementById('tab-settings');
    el.innerHTML = '<div class="loading">Loading...</div>';
    const { data } = await supabase.from('settings').select('*').eq('id', 1).single();
    el.innerHTML = `
        <h2>Payment Settings</h2>
        <div class="card">
            <h3>DOGE Wallet</h3>
            <div class="form-group">
                <label>Wallet address</label>
                <input type="text" id="set-wallet-doge" value="${data.wallet_doge || ''}" placeholder="D...">
            </div>
            <div class="form-group">
                <label>QR code image URL</label>
                <input type="text" id="set-qr-doge" value="${data.qr_doge || ''}" placeholder="https://...">
            </div>
            <h3 style="margin-top: 20px;">BTC Wallet</h3>
            <div class="form-group">
                <label>Wallet address</label>
                <input type="text" id="set-wallet-btc" value="${data.wallet_btc || ''}" placeholder="bc1...">
            </div>
            <div class="form-group">
                <label>QR code image URL</label>
                <input type="text" id="set-qr-btc" value="${data.qr_btc || ''}" placeholder="https://...">
            </div>
            <h3 style="margin-top: 20px;">Emails</h3>
            <div class="form-group">
                <label>Admin email</label>
                <input type="email" id="set-admin-email" value="${data.admin_email || ''}">
            </div>
            <div class="form-group">
                <label>Support email</label>
                <input type="email" id="set-support-email" value="${data.support_email || ''}">
            </div>
            <button class="btn btn-primary btn-full btn-lg" id="save-settings">Save Settings</button>
        </div>
    `;

    document.getElementById('save-settings').onclick = async () => {
        const btn = document.getElementById('save-settings');
        btn.disabled = true;
        btn.textContent = 'Saving...';
        try {
            await supabase.from('settings').update({
                wallet_doge: document.getElementById('set-wallet-doge').value.trim(),
                qr_doge: document.getElementById('set-qr-doge').value.trim(),
                wallet_btc: document.getElementById('set-wallet-btc').value.trim(),
                qr_btc: document.getElementById('set-qr-btc').value.trim(),
                admin_email: document.getElementById('set-admin-email').value.trim(),
                support_email: document.getElementById('set-support-email').value.trim()
            }).eq('id', 1);
            toast('Settings saved.');
        } catch (e) {
            toast(e.message || 'Failed to save', 'error');
        }
        btn.disabled = false;
        btn.textContent = 'Save Settings';
    };
}

// ============================================================
// AUDIT — recent admin actions
// ============================================================
async function loadAudit() {
    const el = document.getElementById('tab-audit');
    el.innerHTML = '<div class="loading">Loading...</div>';
    const { data } = await supabase.from('admin_audit').select('*').order('created_at', { ascending: false }).limit(100);
    if (!data?.length) { el.innerHTML = '<div class="empty"><p>No admin actions yet.</p></div>'; return; }
    el.innerHTML = `<h2>Audit Log</h2><div class="card">` + data.map(a => `
        <div class="audit-row">
            <div class="flex-between" style="gap: 8px; flex-wrap: wrap;">
                <span class="mono" style="font-weight: 600; color: var(--gold);">${a.action}</span>
                <span class="text-2" style="font-size: 0.75rem;">${new Date(a.created_at).toLocaleString()}</span>
            </div>
            <div class="text-2" style="font-size: 0.8rem; margin-top: 4px;">${a.note || ''}${a.amount_usdt ? ` · ${fmtUsdt(a.amount_usdt)} USDT` : ''}</div>
        </div>
    `).join('') + `</div>`;
}

// Initial load
loadQueue();
