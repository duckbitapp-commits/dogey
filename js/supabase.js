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

export async function getProfile() {
    const user = await getUser();
    if (!user) return null;
    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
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
// Create profile on signup
// ============================================================
export async function ensureProfile(userId, displayName = '') {
    const { data: existing } = await supabase
        .from('profiles')
        .select('id, welcome_bonus_status, is_admin')
        .eq('id', userId)
        .maybeSingle();

    if (existing) return existing;

    // Check if this email matches admin_email in settings
    const { data: settings } = await supabase.from('settings').select('admin_email').eq('id', 1).single();
    const { data: { user } } = await supabase.auth.getUser();
    const isAdmin = settings?.admin_email && user?.email?.toLowerCase() === settings.admin_email.toLowerCase();

    const { data, error } = await supabase
        .from('profiles')
        .insert({
            id: userId,
            display_name: displayName || '',
            usdt_balance: 0,
            is_admin: !!isAdmin,
            welcome_bonus_status: 'pending'
        })
        .select()
        .single();

    if (error) {
        console.error('ensureProfile error:', error);
        return null;
    }
    return data;
}
