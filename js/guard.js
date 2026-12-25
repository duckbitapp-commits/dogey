// ============================================================
// DOGEY — Page guard + header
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

function currentPage() {
    return window.location.pathname.split('/').pop() || 'home.html';
}

export function injectHeader() {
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
}

export async function guardAuth() {
    return requireAuth();
}

export async function guardAdmin() {
    const profile = await requireAdmin();
    if (profile) injectHeader();
    return profile;
}

// Update header ticker with live prices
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
