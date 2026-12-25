// ============================================================
// DOGEY — Auth page logic
// ============================================================
import { signIn, signUp, ensureProfile, redirectIfAuthed } from './supabase.js';
import { toast } from './ui.js';

// If already logged in, bounce to home
redirectIfAuthed();

// ---------- Tabs ----------
const tabSignin = document.getElementById('tab-signin');
const tabSignup = document.getElementById('tab-signup');
const formSignin = document.getElementById('form-signin');
const formSignup = document.getElementById('form-signup');

function showTab(tab) {
    if (tab === 'signin') {
        tabSignin.classList.add('active');
        tabSignup.classList.remove('active');
        formSignin.classList.remove('hidden');
        formSignup.classList.add('hidden');
    } else {
        tabSignin.classList.remove('active');
        tabSignup.classList.add('active');
        formSignin.classList.add('hidden');
        formSignup.classList.remove('hidden');
    }
}

tabSignin.onclick = () => showTab('signin');
tabSignup.onclick = () => showTab('signup');

// If ?mode=signup, open the signup tab
const params = new URLSearchParams(location.search);
if (params.get('mode') === 'signup') showTab('signup');

// ---------- Sign In ----------
formSignin.onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('si-btn');
    const errEl = document.getElementById('si-error');
    errEl.classList.add('hidden');
    btn.disabled = true;
    btn.textContent = 'Signing in...';

    try {
        const email = document.getElementById('si-email').value.trim().toLowerCase();
        const password = document.getElementById('si-password').value;
        const data = await signIn(email, password);
        if (data?.user) {
            await ensureProfile(data.user.id);
            window.location.href = 'home.html';
        }
    } catch (err) {
        errEl.textContent = err.message || 'Sign in failed.';
        errEl.classList.remove('hidden');
        btn.disabled = false;
        btn.textContent = 'Sign In';
    }
};

// ---------- Sign Up ----------
formSignup.onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('su-btn');
    const errEl = document.getElementById('su-error');
    errEl.classList.add('hidden');

    const email = document.getElementById('su-email').value.trim().toLowerCase();
    const p1 = document.getElementById('su-password').value;
    const p2 = document.getElementById('su-password2').value;

    if (p1 !== p2) {
        errEl.textContent = 'Passwords do not match.';
        errEl.classList.remove('hidden');
        return;
    }
    if (p1.length < 6) {
        errEl.textContent = 'Password must be at least 6 characters.';
        errEl.classList.remove('hidden');
        return;
    }

    btn.disabled = true;
    btn.textContent = 'Creating account...';

    try {
        const data = await signUp(email, p1);
        if (data?.user) {
            // Create profile row
            await ensureProfile(data.user.id);
            // Sign in immediately (since confirm email is off)
            await signIn(email, p1);
            toast('Account created!');
            window.location.href = 'home.html';
        }
    } catch (err) {
        let msg = err.message || 'Registration failed.';
        if (msg.toLowerCase().includes('already')) msg = 'That email is already registered. Try signing in.';
        errEl.textContent = msg;
        errEl.classList.remove('hidden');
        btn.disabled = false;
        btn.textContent = 'Create Account';
    }
};
