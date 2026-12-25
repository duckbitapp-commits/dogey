// ============================================================
// DOGEY — Pool state
// ============================================================
import { supabase } from './supabase.js';

let poolState = {
    total_usdt: 0,
    cycle_number: 0,
    today_growth_pct: 0,
    last_cycle_at: null
};

export async function getPool() {
    const { data, error } = await supabase
        .from('pool')
        .select('*')
        .eq('id', 1)
        .single();
    if (error) throw error;
    poolState = data;
    return data;
}

export async function getPoolHistory(limit = 28) {
    const { data, error } = await supabase
        .from('pool_history')
        .select('*')
        .order('date', { ascending: true })
        .limit(limit);
    if (error) throw error;
    return data;
}

export async function getRecentTrades(limit = 50) {
    const { data, error } = await supabase
        .from('bot_trades')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);
    if (error) throw error;
    return data;
}

// Subscribe to pool updates (live balance tick)
export function subscribePool(callback) {
    const channel = supabase
        .channel('pool-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pool' }, (payload) => {
            if (payload.new) {
                poolState = payload.new;
                callback(payload.new);
            }
        })
        .subscribe();
    return () => supabase.removeChannel(channel);
}

export function getPoolState() {
    return poolState;
}

// Pool share calculation
export function calculateShare(userBalance, totalPool) {
    if (!totalPool || totalPool <= 0) return 0;
    return (userBalance / totalPool) * 100;
}
