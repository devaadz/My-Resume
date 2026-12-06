// ===================================
// MOTION MICRO-INTERACTIONS (motion.dev ESM)
// Owns GPU scroll progress bar & spring tactile/hover micro-interactions
// ===================================

const PRESS_SELECTOR = '.btn, .filter-btn, .icon-button, .language-button, .copy-email-btn, .back-to-top-btn';
const HOVER_LIFT_SELECTOR = '.tool-item, .skill-tag, .social-link-footer';

function ensureProgressBar() {
    let bar = document.querySelector('.scroll-progress-bar');
    if (!bar && document.body) {
        bar = document.createElement('div');
        bar.className = 'scroll-progress-bar';
        bar.setAttribute('aria-hidden', 'true');
        document.body.prepend(bar);
    }
    return bar;
}

function attachFallbackProgress(progressBar) {
    if (!progressBar) return;

    const updateProgress = () => {
        const docEl = document.documentElement;
        const maxScroll = Math.max(0, docEl.scrollHeight - window.innerHeight);
        const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
        progressBar.style.transform = `scaleX(${ratio})`;
    };

    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    updateProgress();
}

async function initMotionEffects() {
    const progressBar = ensureProgressBar();
    if (!progressBar) return;

    const reducedMotion = window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
        return;
    }

    try {
        const { animate, scroll } = await import('https://cdn.jsdelivr.net/npm/motion@latest/+esm');
        document.documentElement.classList.add('motion-ready');

        // 1. GPU 120fps Scroll Progress Bar
        scroll(animate(progressBar, { scaleX: [0, 1] }, { ease: 'linear' }));

        // 2. Delegated Spring Tactile Press / Release
        let pressedEl = null;

        document.addEventListener('pointerdown', (e) => {
            const el = e.target.closest(PRESS_SELECTOR);
            if (!el || el.disabled) return;
            pressedEl = el;
            animate(el, { scale: 0.96 }, { type: 'spring', stiffness: 520, damping: 28 });
        });

        const releasePress = () => {
            if (!pressedEl) return;
            const target = pressedEl;
            pressedEl = null;
            animate(target, { scale: 1 }, { type: 'spring', stiffness: 420, damping: 22 });
        };

        document.addEventListener('pointerup', releasePress);
        document.addEventListener('pointercancel', releasePress);
        document.addEventListener('pointerout', (e) => {
            if (!pressedEl) return;
            if (!pressedEl.contains(e.relatedTarget)) {
                releasePress();
            }
        });

        // 3. Theme Toggle Icon Spring Spin
        document.addEventListener('click', (e) => {
            const themeBtn = e.target.closest('[data-testid="theme-toggle-button"]');
            if (!themeBtn) return;
            const themeIcon = document.getElementById('themeIcon');
            if (themeIcon) {
                animate(
                    themeIcon,
                    { rotate: [-90, 0], scale: [0.8, 1] },
                    { type: 'spring', stiffness: 360, damping: 18 }
                );
            }
        });

        // 4. Desktop Hover Spring Lift
        const canHover = window.matchMedia && window.matchMedia('(hover: hover)').matches;
        if (canHover) {
            document.addEventListener('pointerover', (e) => {
                const el = e.target.closest(HOVER_LIFT_SELECTOR);
                if (!el) return;
                if (e.relatedTarget && el.contains(e.relatedTarget)) return;
                animate(el, { y: -3 }, { type: 'spring', stiffness: 420, damping: 24 });
            });

            document.addEventListener('pointerout', (e) => {
                const el = e.target.closest(HOVER_LIFT_SELECTOR);
                if (!el) return;
                if (e.relatedTarget && el.contains(e.relatedTarget)) return;
                animate(el, { y: 0 }, { type: 'spring', stiffness: 380, damping: 24 });
            });
        }
    } catch {
        attachFallbackProgress(progressBar);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        initMotionEffects();
    });
} else {
    initMotionEffects();
}
