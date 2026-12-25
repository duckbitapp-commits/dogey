// ============================================================
// DOGEY — UI helpers
// ============================================================

// ---------- Toast ----------
export function toast(message, type = 'success', duration = 3000) {
    let container = document.querySelector('.toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
        el.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => el.remove(), 300);
    }, duration);
}

// ---------- Modal ----------
export function confirmModal({ title, message, confirmText = 'Confirm', cancelText = 'Cancel', danger = false }) {
    return new Promise(resolve => {
        const backdrop = document.createElement('div');
        backdrop.className = 'modal-backdrop';
        backdrop.innerHTML = `
            <div class="modal">
                <button class="modal-close" data-close>&times;</button>
                <h3>${escapeHtml(title)}</h3>
                <p class="text-2">${escapeHtml(message)}</p>
                <div class="modal-actions">
                    <button class="btn btn-secondary" data-cancel>${escapeHtml(cancelText)}</button>
                    <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm>${escapeHtml(confirmText)}</button>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);

        const close = (result) => { backdrop.remove(); resolve(result); };
        backdrop.querySelector('[data-confirm]').onclick = () => close(true);
        backdrop.querySelector('[data-cancel]').onclick = () => close(false);
        backdrop.querySelector('[data-close]').onclick = () => close(false);
        backdrop.onclick = (e) => { if (e.target === backdrop) close(false); };
    });
}

export function promptModal({ title, label, defaultValue = '', confirmText = 'Save' }) {
    return new Promise(resolve => {
        const backdrop = document.createElement('div');
        backdrop.className = 'modal-backdrop';
        backdrop.innerHTML = `
            <div class="modal">
                <button class="modal-close" data-close>&times;</button>
                <h3>${escapeHtml(title)}</h3>
                <div class="form-group">
                    <label>${escapeHtml(label)}</label>
                    <input type="text" class="input" id="prompt-input" value="${escapeHtml(defaultValue)}" autofocus>
                </div>
                <div class="modal-actions">
                    <button class="btn btn-secondary" data-cancel>Cancel</button>
                    <button class="btn btn-primary" data-confirm>${escapeHtml(confirmText)}</button>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);

        const input = backdrop.querySelector('#prompt-input');
        const close = (result) => { backdrop.remove(); resolve(result); };
        const doConfirm = () => close(input.value);
        backdrop.querySelector('[data-confirm]').onclick = doConfirm;
        backdrop.querySelector('[data-cancel]').onclick = () => close(null);
        backdrop.querySelector('[data-close]').onclick = () => close(null);
        backdrop.onclick = (e) => { if (e.target === backdrop) close(null); };
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doConfirm(); });
        input.focus();
    });
}

// ---------- Copy to clipboard ----------
export async function copy(text, feedbackEl) {
    try {
        await navigator.clipboard.writeText(text);
        toast('Copied to clipboard');
        return true;
    } catch (e) {
        // Fallback: select and copy
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); toast('Copied to clipboard'); }
        catch { toast('Could not copy — please copy manually', 'error'); }
        ta.remove();
        return false;
    }
}

// ---------- HTML escape ----------
export function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// ---------- Logo SVG (Dogecoin symbol) ----------
export const DOGEY_LOGO_SVG = `
<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="32" fill="#C2A633"/>
    <text x="32" y="45" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-size="38" font-weight="900" fill="#ffffff">Ð</text>
</svg>
`;

// ---------- Live time ----------
export function timeAgo(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
    if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
    return Math.floor(diff / 86400) + 'd ago';
}

// ---------- Animate balance change ----------
export function animateBalance(el, newValue, decimals = 2) {
    const start = parseFloat(el.dataset.current || '0');
    const end = parseFloat(newValue);
    if (isNaN(end)) return;
    el.dataset.current = end;
    if (Math.abs(end - start) < 0.001) {
        el.textContent = end.toFixed(decimals);
        return;
    }
    const duration = 600;
    const startTime = performance.now();
    const direction = end > start ? 'up' : 'down';
    el.classList.remove('ticking');
    el.classList.add('ticking');
    el.style.color = direction === 'up' ? 'var(--green)' : 'var(--red)';
    
    function step(now) {
        const t = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const current = start + (end - start) * eased;
        el.textContent = current.toFixed(decimals);
        if (t < 1) requestAnimationFrame(step);
        else {
            el.textContent = end.toFixed(decimals);
            setTimeout(() => {
                el.classList.remove('ticking');
                el.style.color = '';
            }, 800);
        }
    }
    requestAnimationFrame(step);
}
