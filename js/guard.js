// ============================================================
// DOGEY — Page guard + header + bottom nav
// ============================================================
import { requireAuth, requireAdmin, signOut, getProfile } from './supabase.js';
import { DOGEY_LOGO_SVG, toast } from './ui.js';
import { CONFIG } from './config.js';

const NAV_LINKS = [
    { href: 'home.html', label: 'Home' },
    { href: 'assets.html', label: 'Assets' },
    { href: 'deposit.html', label: 'Deposit' },
    { href: 'withdraw.html', label: 'Withdraw' },
    { href: 'transactions.html', label: 'History' },
    { href: 'charts.html', label: 'Charts' },
    { href: 'pool.html', label: 'Pool' }
];

const BOTTOM_NAV_PAGES = [
    'home.html', 'assets.html', 'deposit.html', 'withdraw.html',
    'pool.html', 'transactions.html', 'charts.html', 'settings.html'
];

function currentPage() {
    return window.location.pathname.split('/').pop() || 'home.html';
}

export async function injectHeader() {
    const active = currentPage();
    const header = document.querySelector('header');
    if (!header) return;

    header.className = 'header';
    header.innerHTML = `
        <div class="container header-inner">
            <a href="home.html" class="header-logo">
                ${DOGEY_LOGO_SVG}
                <span>DOGEY</span>
            </a>
            <div class="ticker" id="header-ticker"></div>
            <nav class="nav-menu" id="nav-menu">
                ${NAV_LINKS.map(l => `<a href="${l.href}" class="${active === l.href ? 'active' : ''}">${l.label}</a>`).join('')}
                <a href="#" id="nav-settings">Settings</a>
                <a href="admin.html" id="nav-admin" class="hidden" style="color: var(--gold); font-weight: 600;">⚡ God Panel</a>
                <a href="#" id="nav-signout">Sign Out</a>
            </nav>
            <button class="nav-toggle" id="nav-toggle" aria-label="Menu">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="3" y1="12" x2="21" y2="12"/>
                    <line x1="3" y1="6" x2="21" y2="6"/>
                    <line x1="3" y1="18" x2="21" y2="18"/>
                </svg>
            </button>
        </div>
    `;

    document.getElementById('nav-toggle').onclick = () => {
        document.getElementById('nav-menu').classList.toggle('open');
    };
    document.getElementById('nav-settings').onclick = (e) => {
        e.preventDefault();
        window.location.href = 'settings.html';
    };
    document.getElementById('nav-signout').onclick = async (e) => {
        e.preventDefault();
        await signOut();
    };

    // Reveal God Panel link if admin
    try {
        const profile = await getProfile();
        if (profile?.is_admin) {
            const adminLink = document.getElementById('nav-admin');
            if (adminLink) adminLink.classList.remove('hidden');
        }
    } catch (_) { /* silent */ }

    // Inject bottom nav on applicable pages
    if (BOTTOM_NAV_PAGES.includes(active)) {
        injectBottomNav(active);
    }
}

function injectBottomNav(active) {
    if (document.getElementById('dogey-bottom-nav')) return;
    document.body.classList.add('has-bottom-nav');

    const nav = document.createElement('nav');
    nav.id = 'dogey-bottom-nav';
    nav.className = 'bottom-nav';
    nav.innerHTML = `
        <a href="home.html" class="bottom-nav-item ${active === 'home.html' ? 'active' : ''}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            <span>Home</span>
        </a>

        <a href="deposit.html" class="bottom-nav-item ${active === 'deposit.html' ? 'active' : ''}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <polyline points="19 12 12 19 5 12"/>
            </svg>
            <span>Deposit</span>
        </a>

        <a href="pool.html" class="bottom-nav-center ${active === 'pool.html' ? 'active' : ''}">
            <div class="bottom-nav-center-inner">Ð</div>
            <span class="bottom-nav-center-label">Pool</span>
        </a>

        <a href="withdraw.html" class="bottom-nav-item ${active === 'withdraw.html' ? 'active' : ''}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="19" x2="12" y2="5"/>
                <polyline points="5 12 12 5 19 12"/>
            </svg>
            <span>Withdraw</span>
        </a>

        <a href="assets.html" class="bottom-nav-item ${active === 'assets.html' ? 'active' : ''}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="7" width="20" height="14" rx="2"/>
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
            </svg>
            <span>Assets</span>
        </a>
    `;
    document.body.appendChild(nav);
}

export async function guardAuth() {
    return requireAuth();
}

export async function guardAdmin() {
    const profile = await requireAdmin();
    if (profile) injectHeader();
    return profile;
}

export function updateTicker(prices) {
    const ticker = document.getElementById('header-ticker');
    if (!ticker) return;
    ticker.innerHTML = `
        <div class="ticker-item">
            <span class="label">DOGE</span>
            <span class="price">$${(prices.doge || 0).toFixed(4)}</span>
        </div>
        <div class="ticker-item">
            <span class="label">BTC</span>
            <span class="price">$${(prices.btc || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
        </div>
    `;
}
