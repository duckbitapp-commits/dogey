// ============================================================
// DOGEY — Supabase Client
// ============================================================
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { CONFIG } from './config.js';

export const supabase = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false
    }
});

// ============================================================
// Session helpers
// ============================================================
export async function getSession() {
    const { data: { session } } = await supabase.auth.getSession();
    return session;
}

export async function getUser() {
    const { data: { user } } = await supabase.auth.getUser();
    return user;
}

// FIXED: Uses local session user.id instead of network getUser()
// Prevents post-login race condition / redirect loop
export async function getProfile() {
    const session = await getSession();
    if (!session?.user) return null;

    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

    if (error) return null;
    return data;
}

// ============================================================
// Guards
// ============================================================
export async function requireAuth() {
    const session = await getSession();
    if (!session) {
        window.location.href = 'login.html';
        return null;
    }
    return session;
}

export async function requireAdmin() {
    const profile = await getProfile();
    if (!profile || !profile.is_admin) {
        window.location.href = 'home.html';
        return null;
    }
    return profile;
}

export async function redirectIfAuthed() {
    const session = await getSession();
    if (session) {
        window.location.href = 'home.html';
        return true;
    }
    return false;
}

// ============================================================
// Auth actions
// ============================================================
export async function signUp(email, password) {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    return data;
}

export async function signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
}

export async function signOut() {
    await supabase.auth.signOut();
    window.location.href = 'index.html';
}

// ============================================================
// Profile helper — trigger creates profile on signup.
// This just waits/fetches if you need to guarantee it exists.
// ============================================================
export async function ensureProfile(userId) {
    const { data: existing } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

    if (existing) return existing;

    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

    if (error) {
        console.error('ensureProfile error:', error);
        return null;
    }
    return data;
}

// ============================================================
// RPC wrappers (atomic balance operations)
// ============================================================
export async function rpcClaimWelcomeBonus() {
    const { data, error } = await supabase.rpc('rpc_claim_welcome_bonus');
    if (error) throw error;
    return data;
}

export async function rpcSubmitDeposit(coin, amount, usdtValue, txHash = null) {
    const { data, error } = await supabase.rpc('rpc_submit_deposit', {
        p_coin: coin,
        p_amount: amount,
        p_usdt_value: usdtValue,
        p_tx_hash: txHash
    });
    if (error) throw error;
    return data;
}

export async function rpcSubmitWithdrawal(coin, amount, usdtValue, feeUsdt, address) {
    const { data, error } = await supabase.rpc('rpc_submit_withdrawal', {
        p_coin: coin,
        p_amount: amount,
        p_usdt_value: usdtValue,
        p_fee_usdt: feeUsdt,
        p_address: address
    });
    if (error) throw error;
    return data;
}

export async function rpcCancelWithdrawal(txId) {
    const { data, error } = await supabase.rpc('rpc_cancel_withdrawal', { p_tx_id: txId });
    if (error) throw error;
    return data;
}

export async function rpcApproveDeposit(txId) {
    const { data, error } = await supabase.rpc('rpc_approve_deposit', { p_tx_id: txId });
    if (error) throw error;
    return data;
}

export async function rpcRejectDeposit(txId) {
    const { data, error } = await supabase.rpc('rpc_reject_deposit', { p_tx_id: txId });
    if (error) throw error;
    return data;
}

export async function rpcApproveWithdrawal(txId) {
    const { data, error } = await supabase.rpc('rpc_approve_withdrawal', { p_tx_id: txId });
    if (error) throw error;
    return data;
}

export async function rpcRejectWithdrawal(txId) {
    const { data, error } = await supabase.rpc('rpc_reject_withdrawal', { p_tx_id: txId });
    if (error) throw error;
    return data;
}

export async function rpcApplyGrowth(pct) {
    const { data, error } = await supabase.rpc('rpc_apply_growth', { p_growth_pct: pct });
    if (error) throw error;
    return data;
}

export async function rpcAdminAddBalance(userId, amount) {
    const { data, error } = await supabase.rpc('rpc_admin_add_balance', {
        p_user_id: userId,
        p_amount: amount
    });
    if (error) throw error;
    return data;
}

export async function rpcAdminDeductBalance(userId, amount) {
    const { data, error } = await supabase.rpc('rpc_admin_deduct_balance', {
        p_user_id: userId,
        p_amount: amount
    });
    if (error) throw error;
    return data;
}

export async function rpcAdminSetProfile(userId, name, phone) {
    const { data, error } = await supabase.rpc('rpc_admin_set_profile', {
        p_user_id: userId,
        p_name: name,
        p_phone: phone
    });
    if (error) throw error;
    return data;
}

export async function rpcAdminDeleteProfile(userId) {
    const { data, error } = await supabase.rpc('rpc_admin_delete_profile', {
        p_user_id: userId
    });
    if (error) throw error;
    return data;
}
