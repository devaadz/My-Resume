// ===================================
// GLOBAL STATE
// ===================================
let currentLang = 'id';
let currentTheme = 'dark';
let currentCategory = 'all';
let siteData = null;
let filterAnimToken = 0;
let hasRunEntranceAnim = false;
let hasHandledInitialHash = false;

// ===================================
// UTILITIES
// ===================================
function escapeHtml(value = '') {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function normalizeAssetPath(path = '') {
    return String(path).replace(/^\/+/, '');
}

function getFallbackImage(label = 'Project Preview') {
    const safeLabel = escapeHtml(label).slice(0, 42);
    const isLight = currentTheme === 'light';
    const styles = window.getComputedStyle ? window.getComputedStyle(document.documentElement) : null;
    const c1 = styles?.getPropertyValue('--surface').trim() || (isLight ? '#E5E7EB' : '#0D0D0D');
    const c2 = styles?.getPropertyValue('--elevated').trim() || (isLight ? '#D1D5DB' : '#262626');
    const fg = styles?.getPropertyValue('--text-bright').trim() || (isLight ? '#111827' : '#EDEDED');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
        <defs>
            <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="${c1}"/>
                <stop offset="100%" stop-color="${c2}"/>
            </linearGradient>
        </defs>
        <rect width="800" height="500" fill="url(#g)"/>
        <rect x="24" y="24" width="752" height="452" rx="10" fill="none" stroke="${fg}" stroke-opacity="0.25" stroke-width="2"/>
        <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="${fg}" font-family="JetBrains Mono, monospace, Arial, sans-serif" font-size="22" font-weight="600">${safeLabel}</text>
    </svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

function setText(id, text) {
    const el = document.getElementById(id);
    if (el && text !== undefined && text !== null) {
        el.textContent = text;
    }
}

function bindImageSkeleton(imgEl, wrapperSelector, fallbackLabel = '') {
    if (!imgEl) return;
    const wrapper = wrapperSelector ? imgEl.closest(wrapperSelector) : imgEl.parentElement;

    const reveal = () => {
        imgEl.classList.remove('img-loading');
        imgEl.classList.add('img-loaded');
        if (wrapper) wrapper.classList.remove('img-skeleton');
    };

    const handleError = () => {
        if (fallbackLabel) {
            imgEl.src = getFallbackImage(fallbackLabel);
        }
        reveal();
    };

    if (imgEl.complete) {
        if (imgEl.naturalWidth > 0) {
            reveal();
        } else {
            handleError();
        }
        return;
    }

    imgEl.addEventListener('load', reveal, { once: true });
    imgEl.addEventListener('error', handleError, { once: true });
}

// ===================================
// INITIALIZATION
// ===================================
document.addEventListener('DOMContentLoaded', async function () {
    if (window.location.hash) {
        window.scrollTo(0, 0);
    }

    currentLang = localStorage.getItem('language') || 'id';
    if (currentLang !== 'en' && currentLang !== 'id') currentLang = 'id';

    currentTheme = localStorage.getItem('theme') || 'dark';
    if (currentTheme !== 'light' && currentTheme !== 'dark') currentTheme = 'dark';

    applyTheme(currentTheme);
    setupEventListeners();
    setupRevealObserver();
    bindImageSkeleton(document.querySelector('.profile-frame img'), '.profile-frame');

    const loaded = await loadData();
    if (loaded) {
        initializePage();
    }
});

// ===================================
// DATA LOADING (HTTP + file:// SAFE)
// ===================================
async function loadData() {
    if (window.location.protocol === 'file:' && window.SITE_DATA) {
        siteData = window.SITE_DATA;
        return true;
    }

    try {
        const response = await fetch('assets/data/data.json');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        siteData = await response.json();
        return true;
    } catch (error) {
        if (window.SITE_DATA) {
            siteData = window.SITE_DATA;
            return true;
        }
        console.error('Error loading data:', error);
        showErrorMessage();
        return false;
    }
}

function showErrorMessage() {
    const projectsGrid = document.getElementById('projectsGrid');
    if (projectsGrid) {
        const msg = currentLang === 'id'
            ? 'Gagal memuat data portofolio. Silakan muat ulang halaman.'
            : 'Failed to load portfolio data. Please refresh the page.';
        projectsGrid.innerHTML = `
            <div class="col-12">
                <div class="form-status error text-center" role="alert">
                    <i class="fas fa-exclamation-triangle me-2"></i>
                    ${escapeHtml(msg)}
                </div>
            </div>
        `;
    }
}

// ===================================
// PAGE INITIALIZATION
// ===================================
function initializePage() {
    if (!siteData) return;

    document.documentElement.lang = currentLang;
    const texts = siteData.texts?.[currentLang] || siteData.texts?.id;
    if (!texts) return;

    setText('pageTitle', `Deva Adzny - ${texts.hero?.subtitle || 'Fullstack Developer'}`);

    loadNavbar(texts);
    loadHeroSection(texts);
    loadAboutSection(texts);
    loadSkillsSection(texts);
    loadProjectsSection(texts);
    loadExperienceSection(texts);
    loadContactSection(texts);
    loadFooter(texts);
    updateLanguageDisplay();
    updateActiveNavLink();

    if (!hasRunEntranceAnim) {
        hasRunEntranceAnim = true;
        window.PortfolioAnim?.animateHomeEntrance();
        handleInitialHashScroll();
    } else {
        window.PortfolioAnim?.refresh();
    }
}

function handleInitialHashScroll() {
    if (hasHandledInitialHash || !window.location.hash) return;
    hasHandledInitialHash = true;

    const hash = window.location.hash;
    let target = null;
    try {
        target = document.querySelector(hash);
    } catch {
        target = null;
    }
    if (!target) return;

    let attempts = 0;
    let finished = false;
    let userInterrupted = false;
    let resizeTimer = null;
    let resizeObserver = null;
    const stopResizeAt = Date.now() + 4000;

    function getNavHeight() {
        const nav = document.getElementById('mainNav');
        return nav ? nav.offsetHeight : 0;
    }

    function isOnTarget() {
        const rect = target.getBoundingClientRect();
        const atTargetTop = Math.abs(rect.top - getNavHeight()) <= 4;
        const atPageBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
        return atTargetTop || atPageBottom;
    }

    function stopResizeCorrection() {
        clearTimeout(resizeTimer);
        if (resizeObserver) {
            resizeObserver.disconnect();
            resizeObserver = null;
        }
    }

    function onUserInterrupt() {
        userInterrupted = true;
        finished = true;
        stopResizeCorrection();
    }

    ['wheel', 'touchstart', 'keydown'].forEach(evt => {
        window.addEventListener(evt, onUserInterrupt, { passive: true, once: true });
    });

    function finish() {
        if (finished) return;
        finished = true;
        stopResizeCorrection();

        if (hash === '#contact' && !userInterrupted) {
            const nameInput = document.getElementById('nameInput');
            const activeTag = document.activeElement?.tagName;
            if (nameInput && activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
                try {
                    nameInput.focus({ preventScroll: true });
                } catch {
                    // Ignore focus errors on older browsers
                }
            }
        }
    }

    function verify() {
        if (userInterrupted || finished) return;
        if (!isOnTarget() && attempts < 6) {
            attempts++;
            glide(0.6);
        } else {
            finish();
        }
    }

    function glide(duration) {
        if (userInterrupted || finished) return;
        window.PortfolioAnim?.refresh();
        const navHeight = getNavHeight();

        if (window.PortfolioAnim?.scrollTo) {
            window.PortfolioAnim.scrollTo(target, -navHeight, {
                duration,
                onComplete: verify
            });
        } else {
            const targetPosition = target.getBoundingClientRect().top + window.scrollY - navHeight;
            window.scrollTo({
                top: Math.max(0, targetPosition),
                behavior: 'smooth'
            });
            setTimeout(verify, 900);
        }
    }

    if ('ResizeObserver' in window && document.body) {
        resizeObserver = new ResizeObserver(() => {
            if (finished || userInterrupted || Date.now() > stopResizeAt) {
                stopResizeCorrection();
                return;
            }
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                if (!finished && !userInterrupted) {
                    glide(0.6);
                }
            }, 120);
        });
        resizeObserver.observe(document.body);
        setTimeout(stopResizeCorrection, 4000);
    }

    if (document.readyState !== 'complete') {
        window.addEventListener('load', () => {
            if (!finished && !userInterrupted) {
                glide(0.6);
            }
        }, { once: true });
    }

    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            glide(1.35);
        });
    });
}

// ===================================
// NAVBAR
// ===================================
function loadNavbar(texts) {
    const navMenu = document.getElementById('navMenu');
    if (!navMenu) return;

    const navItems = texts.navbar || [];
    const sections = ['home', 'about', 'skills', 'projects', 'experience', 'contact'];

    navMenu.innerHTML = '';

    navItems.forEach((item, index) => {
        const sectionId = sections[index] || 'home';
        const li = document.createElement('li');
        li.className = 'nav-item';

        const a = document.createElement('a');
        a.className = 'nav-link';
        a.href = `#${sectionId}`;
        a.dataset.testid = `nav-link-${sectionId}`;
        a.textContent = item;

        li.appendChild(a);
        navMenu.appendChild(li);
    });
}

// ===================================
// HERO SECTION
// ===================================
function loadHeroSection(texts) {
    const hero = texts.hero || {};
    setText('heroAvailability', hero.availability);
    setText('heroKickerRole', hero.kicker_role);
    setText('heroKickerStack', hero.kicker_stack);
    setText('heroQuote', hero.quote);
    setText('heroWorksBtnText', hero.my_works_button);
    setText('heroContactBtn', hero.contact_button);
    setText('heroCVBtn', hero.cv_button);
    setText('dossierCmdWhoami', hero.dossier_cmd_whoami);
    setText('dossierCmdImpact', hero.dossier_cmd_impact);
    setText('dossierRole', hero.dossier_role);
    setText('dossierStatus', hero.dossier_status);
    setText('dossierEdu', hero.dossier_edu);
    setText('heroScrollLabel', hero.scroll_label);

    const locEl = document.getElementById('dossierLocation');
    if (locEl && hero.dossier_location) {
        locEl.innerHTML = `<span>${escapeHtml(hero.dossier_location)}</span>`;
    }

    const headlineEl = document.getElementById('heroHeadline');
    if (headlineEl && hero.headline_prefix) {
        headlineEl.innerHTML = `${escapeHtml(hero.headline_prefix)} <em>${escapeHtml(hero.headline_em || '')}</em> ${escapeHtml(hero.headline_suffix || '')}`;
    }

    const cvBtnLink = document.getElementById('cvLink');
    if (cvBtnLink && texts.about?.cv) {
        cvBtnLink.href = normalizeAssetPath(texts.about.cv);
    }

    const metricsEl = document.getElementById('heroMetrics');
    if (metricsEl && Array.isArray(hero.metrics)) {
        const totalProjects = Array.isArray(siteData.projects) ? siteData.projects.length : 0;
        metricsEl.innerHTML = hero.metrics.map((metric, idx) => {
            const val = idx === 0 && totalProjects > 0 ? `${totalProjects}+` : metric.value;
            return `<div class="metric"><strong>${escapeHtml(val)}</strong><span>${escapeHtml(metric.label)}</span></div>`;
        }).join('');
    }

    const highlightsEl = document.getElementById('dossierHighlights');
    if (highlightsEl && Array.isArray(hero.dossier_highlights)) {
        highlightsEl.innerHTML = hero.dossier_highlights
            .map(line => `<div><span>+</span>${escapeHtml(line)}</div>`)
            .join('');
    }
}

// ===================================
// ABOUT & PRINCIPLES SECTION
// ===================================
function loadAboutSection(texts) {
    const about = texts.about || {};
    setText('aboutIndex', about.index);
    setText('aboutTitle', about.title);
    setText('aboutNote', about.note);
    setText('aboutDesc', about.description);
    setText('aboutCvBtnLabel', about.cv_link_label);

    const aboutCvLink = document.getElementById('aboutCvLink');
    if (aboutCvLink && about.cv) {
        aboutCvLink.href = normalizeAssetPath(about.cv);
    }

    const principlesList = document.getElementById('principlesList');
    if (principlesList && Array.isArray(about.principles)) {
        principlesList.innerHTML = about.principles.map(p => `
            <div class="principle">
                <span>${escapeHtml(p.num)}</span>
                <div>
                    <strong>${escapeHtml(p.title)}</strong>
                    <p>${escapeHtml(p.desc)}</p>
                </div>
            </div>
        `).join('');
    }
}

// ===================================
// SKILLS MATRIX SECTION
// ===================================
function loadSkillsSection(texts) {
    const skillsText = texts.skills || {};
    setText('skillsIndex', skillsText.index);
    setText('skillsTitle', skillsText.title);
    setText('skillsNote', skillsText.note);

    const matrix = document.getElementById('skillsMatrix');
    if (!matrix) return;

    const groups = Array.isArray(siteData.skills?.groups) && siteData.skills.groups.length > 0
        ? siteData.skills.groups
        : [
            { num: '01', title: { id: skillsText.languages, en: skillsText.languages }, items: siteData.skills?.languages || [] },
            { num: '02', title: { id: skillsText.tools, en: skillsText.tools }, items: siteData.skills?.tools || [] }
        ];

    matrix.innerHTML = groups.map(group => {
        const title = group.title?.[currentLang] || group.title?.id || '';
        const items = Array.isArray(group.items) ? group.items : [];
        return `
            <div class="skill-column">
                <div class="skill-column-head">
                    <span class="skill-number">${escapeHtml(group.num)}</span>
                    <h3>${escapeHtml(title)}</h3>
                </div>
                <div class="skill-tags">
                    ${items.map(skill => `
                        <span class="skill-tag" data-testid="skill-badge-${escapeHtml(skill)}">${escapeHtml(skill)}</span>
                    `).join('')}
                </div>
            </div>
        `;
    }).join('');
}

// ===================================
// PROJECTS SECTION
// ===================================
function loadProjectsSection(texts) {
    setText('projectsIndex', texts.projects_index);
    setText('projectsTitle', texts.projects_title);
    setText('projectsNote', texts.projects_note);

    loadCategoryFilters();
    renderProjectsDOM();
}

function loadCategoryFilters() {
    const filterContainer = document.getElementById('categoryFilters');
    if (!filterContainer) return;

    filterContainer.innerHTML = '';

    const projects = Array.isArray(siteData.projects) ? siteData.projects : [];
    const categories = [...new Set(projects.map(p => p.category))];

    if (currentCategory !== 'all' && !categories.includes(currentCategory)) {
        currentCategory = 'all';
    }

    const allText = currentLang === 'id' ? 'Semua' : 'All';
    filterContainer.appendChild(
        createFilterButton(allText, projects.length, 'all', currentCategory === 'all')
    );

    categories.forEach(category => {
        const count = projects.filter(p => p.category === category).length;
        filterContainer.appendChild(
            createFilterButton(category, count, category, currentCategory === category)
        );
    });
}

function createFilterButton(text, count, category, isActive) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `filter-btn ${isActive ? 'active' : ''}`;
    btn.dataset.category = category;
    btn.dataset.testid = `filter-btn-${category}`;
    btn.innerHTML = `<span>${escapeHtml(text)}</span><span class="filter-count">(${count})</span>`;
    btn.addEventListener('click', () => filterProjects(category, btn));
    return btn;
}

function resetColumnAnimStyles(col) {
    col.classList.remove('is-exiting', 'is-entering-init', 'is-entering-active');
    col.style.transition = '';
    col.style.transitionDelay = '';
    col.style.transform = '';
    col.style.opacity = '';
}

function syncEmptyState(visibleCount) {
    const projectsGrid = document.getElementById('projectsGrid');
    if (!projectsGrid) return;

    let emptyEl = document.getElementById('projectsEmptyState');
    if (visibleCount === 0) {
        const noProjectText = siteData.texts?.[currentLang]?.no_project_found
            || (currentLang === 'id' ? 'Tidak ada proyek pada kategori ini.' : 'No projects found in this category.');
        if (!emptyEl) {
            emptyEl = document.createElement('div');
            emptyEl.id = 'projectsEmptyState';
            emptyEl.className = 'col-12';
            projectsGrid.appendChild(emptyEl);
        }
        emptyEl.innerHTML = `<p class="loading-state text-center">${escapeHtml(noProjectText)}</p>`;
        emptyEl.classList.remove('d-none');
    } else if (emptyEl) {
        emptyEl.classList.add('d-none');
    }
}

function renderProjectsDOM() {
    const projectsGrid = document.getElementById('projectsGrid');
    if (!projectsGrid) return;

    ++filterAnimToken;
    projectsGrid.removeAttribute('aria-busy');
    projectsGrid.innerHTML = '';

    const projects = Array.isArray(siteData.projects) ? siteData.projects : [];
    const buttonText = siteData.texts?.[currentLang]?.card_button || (currentLang === 'id' ? 'Lihat Proyek' : 'View Project');

    let visibleIdx = 0;

    projects.forEach(project => {
        const matches = currentCategory === 'all' || project.category === currentCategory;
        const col = document.createElement('div');
        col.className = `col-lg-4 col-md-6 col-12 project-col${matches ? '' : ' is-hidden'}`;
        col.dataset.category = project.category;

        const title = project.title?.[currentLang] || project.title?.id || '';
        const description = project.short_description?.[currentLang] || project.short_description?.id || '';
        const rawImg = project.images?.[0] || '';
        const imageSrc = rawImg ? normalizeAssetPath(rawImg) : getFallbackImage(title);
        const tools = Array.isArray(project.tools) ? project.tools : [];
        const detailUrl = `detail-project.html?id=${encodeURIComponent(project.id)}`;

        col.innerHTML = `
            <a href="${detailUrl}" class="project-card" data-testid="project-card-${escapeHtml(project.id)}" aria-label="${escapeHtml(title)}">
                <div class="project-media">
                    <div class="project-card-top">
                        <span class="project-category-badge">${escapeHtml(project.category)}</span>
                        <span class="project-id-pill">ID-${String(project.id).padStart(2, '0')}</span>
                    </div>
                    <div class="project-image-wrapper img-skeleton">
                        <img src="${escapeHtml(imageSrc)}" class="project-image img-loading" alt="${escapeHtml(title)}" decoding="async">
                    </div>
                </div>
                <div class="project-body">
                    <h3 class="project-title">${escapeHtml(title)}</h3>
                    <p class="project-description">${escapeHtml(description)}</p>
                    <div class="project-footer">
                        <div class="project-tools">
                            ${tools.slice(0, 2).map(tool => `
                                <span class="tool-icon" title="${escapeHtml(tool)}">${escapeHtml(tool)}</span>
                            `).join('')}
                            ${tools.length > 2 ? `
                                <span class="tool-icon" title="${tools.slice(2).map(escapeHtml).join(', ')}">+${tools.length - 2}</span>
                            ` : ''}
                        </div>
                        <span class="project-link" data-testid="project-detail-btn-${escapeHtml(project.id)}">
                            <span>${escapeHtml(buttonText)}</span>
                            <i class="fas fa-arrow-right"></i>
                        </span>
                    </div>
                </div>
            </a>
        `;

        const imgEl = col.querySelector('.project-image');
        if (imgEl) {
            bindImageSkeleton(imgEl, '.project-image-wrapper', title);
        }

        if (matches) {
            col.style.animation = `fadeInUp 0.4s ease ${Math.min(visibleIdx, 8) * 0.04}s both`;
            visibleIdx++;
        }

        projectsGrid.appendChild(col);
    });

    syncEmptyState(visibleIdx);
}

function filterProjects(category, clickedButton) {
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    if (clickedButton) {
        clickedButton.classList.add('active');
        const container = clickedButton.parentElement;
        if (container && container.scrollWidth > container.clientWidth) {
            const btnLeft = clickedButton.offsetLeft;
            const btnRight = btnLeft + clickedButton.offsetWidth;
            const viewLeft = container.scrollLeft;
            const viewRight = viewLeft + container.clientWidth;
            if (btnLeft < viewLeft + 16) {
                container.scrollTo({ left: Math.max(0, btnLeft - 16), behavior: 'smooth' });
            } else if (btnRight > viewRight - 16) {
                container.scrollTo({ left: btnRight - container.clientWidth + 16, behavior: 'smooth' });
            }
        }
    }

    if (category === currentCategory) return;
    currentCategory = category;

    const projectsGrid = document.getElementById('projectsGrid');
    if (!projectsGrid) return;

    const token = ++filterAnimToken;
    const cols = Array.from(projectsGrid.querySelectorAll('.project-col'));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    cols.forEach(col => {
        col.style.animation = '';
        resetColumnAnimStyles(col);
    });

    if (reducedMotion) {
        let count = 0;
        cols.forEach(col => {
            const matches = category === 'all' || col.dataset.category === category;
            col.classList.toggle('is-hidden', !matches);
            if (matches) count++;
        });
        syncEmptyState(count);
        window.PortfolioAnim?.refresh();
        return;
    }

    const leaving = [];
    const staying = [];
    const entering = [];

    cols.forEach(col => {
        const matches = category === 'all' || col.dataset.category === category;
        const isVisible = !col.classList.contains('is-hidden');
        if (isVisible && !matches) {
            leaving.push(col);
        } else if (isVisible && matches) {
            staying.push(col);
        } else if (!isVisible && matches) {
            entering.push(col);
        }
    });

    // Phase 1: Shrink & fade out unmatched visible cards smoothly
    let exitWaitMs = 0;
    if (leaving.length > 0) {
        let maxExitDelay = 0;
        leaving.forEach((col, i) => {
            const delay = Math.min(i * 12, 72);
            maxExitDelay = Math.max(maxExitDelay, delay);
            col.style.transitionDelay = `${delay}ms`;
            col.classList.add('is-exiting');
        });
        exitWaitMs = 230 + maxExitDelay;
    }

    const runReflowAndEntrance = () => {
        if (token !== filterAnimToken) return;

        // Capture current positions of staying cards for FLIP glide
        const firstRects = new Map();
        staying.forEach(col => {
            firstRects.set(col, col.getBoundingClientRect());
        });

        leaving.forEach(col => {
            col.classList.add('is-hidden');
            resetColumnAnimStyles(col);
        });

        entering.forEach(col => {
            col.classList.remove('is-hidden');
            col.classList.add('is-entering-init');
        });

        // Force layout reflow so target coordinates are accurate
        void projectsGrid.offsetHeight;

        const flipMoves = [];
        staying.forEach(col => {
            const first = firstRects.get(col);
            const last = col.getBoundingClientRect();
            const dx = first.left - last.left;
            const dy = first.top - last.top;
            if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
                col.style.transition = 'none';
                col.style.transform = `translate(${dx}px, ${dy}px)`;
                flipMoves.push(col);
            } else {
                col.style.transition = 'none';
                col.style.transform = 'scale(0.97)';
                flipMoves.push(col);
            }
        });

        if (flipMoves.length > 0) {
            void projectsGrid.offsetHeight;
        }

        requestAnimationFrame(() => {
            if (token !== filterAnimToken) return;

            flipMoves.forEach(col => {
                col.style.transition = 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)';
                col.style.transform = 'translate(0, 0) scale(1)';
            });

            let maxEnterDelay = 0;
            entering.forEach((col, idx) => {
                const delay = Math.min(idx * 36, 420);
                maxEnterDelay = Math.max(maxEnterDelay, delay);
                col.classList.remove('is-entering-init');
                col.style.transitionDelay = `${delay}ms`;
                col.classList.add('is-entering-active');
            });

            syncEmptyState(staying.length + entering.length);

            const cleanupWait = Math.max(440, 390 + maxEnterDelay);
            setTimeout(() => {
                if (token !== filterAnimToken) return;
                [...staying, ...entering].forEach(resetColumnAnimStyles);
                window.PortfolioAnim?.refresh();
            }, cleanupWait);
        });
    };

    if (exitWaitMs > 0) {
        setTimeout(runReflowAndEntrance, exitWaitMs);
    } else {
        runReflowAndEntrance();
    }
}

// ===================================
// EXPERIENCE TIMELINE SECTION
// ===================================
function loadExperienceSection(texts) {
    setText('experienceIndex', texts.experience_index);
    setText('experienceTitle', texts.experience_title);
    setText('experienceNote', texts.experience_note);

    const container = document.getElementById('experienceTimeline');
    if (!container) return;

    const experiences = Array.isArray(siteData.experience) ? siteData.experience : [];
    container.innerHTML = experiences.map(exp => {
        const date = exp.date?.[currentLang] || exp.date?.id || '';
        const role = exp.role?.[currentLang] || exp.role?.id || '';
        const company = exp.company || '';
        const summary = exp.summary?.[currentLang] || exp.summary?.id || '';
        const highlights = exp.highlights?.[currentLang] || exp.highlights?.id || [];
        const tags = Array.isArray(exp.tags) ? exp.tags : [];

        return `
            <div class="timeline-item">
                <div class="timeline-date">${escapeHtml(date)}</div>
                <div class="timeline-marker" aria-hidden="true"></div>
                <div class="timeline-content">
                    <p class="timeline-org">${escapeHtml(company)}</p>
                    <h3>${escapeHtml(role)}</h3>
                    <p>${escapeHtml(summary)}</p>
                    ${highlights.length > 0 ? `
                        <ul class="timeline-highlights">
                            ${highlights.map(item => `<li>${escapeHtml(item)}</li>`).join('')}
                        </ul>
                    ` : ''}
                    <div class="timeline-tags">
                        ${tags.map(tag => `<span>${escapeHtml(tag)}</span>`).join('')}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ===================================
// CONTACT SECTION
// ===================================
function loadContactSection(texts) {
    setText('contactIndex', texts.contact_index);
    setText('contactTitle', texts.contact);
    setText('contactDesc', texts.contact_desc);
    setText('copyEmailLabel', texts.contact_copy_btn);
    setText('contactCvLabel', texts.hero?.cv_button);
    setText('terminalContactTitle', texts.terminal_contact_title);
    setText('terminalContactBranch', texts.terminal_contact_branch);

    const formTexts = texts.form || {};
    setText('nameLabel', formTexts.name);
    setText('emailLabel', formTexts.email);
    setText('messageLabel', formTexts.message);
    setText('sendBtnText', formTexts.send_button);

    const nameInput = document.getElementById('nameInput');
    const emailInput = document.getElementById('emailInput');
    const messageInput = document.getElementById('messageInput');
    if (nameInput) nameInput.placeholder = currentLang === 'id' ? 'Nama lengkap / perusahaan' : 'Your name / company';
    if (emailInput) emailInput.placeholder = 'name@company.com';
    if (messageInput) messageInput.placeholder = currentLang === 'id' ? 'Ceritakan kebutuhan sistem atau peluang kerja sama...' : 'Tell me about your project or role opportunity...';

    const contactCvLink = document.getElementById('contactCvLink');
    if (contactCvLink && texts.about?.cv) {
        contactCvLink.href = normalizeAssetPath(texts.about.cv);
    }
}

window.copyEmail = async function () {
    const email = 'deva.adzany00@gmail.com';
    const copiedText = siteData?.texts?.[currentLang]?.contact_copied
        || (currentLang === 'id' ? 'Disalin!' : 'Copied!');
    const defaultText = siteData?.texts?.[currentLang]?.contact_copy_btn
        || (currentLang === 'id' ? 'Salin email' : 'Copy email');

    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(email);
        } else {
            const temp = document.createElement('input');
            temp.value = email;
            document.body.appendChild(temp);
            temp.select();
            document.execCommand('copy');
            document.body.removeChild(temp);
        }
        setText('copyEmailLabel', copiedText);
        setTimeout(() => setText('copyEmailLabel', defaultText), 2400);
    } catch {
        window.location.href = `mailto:${email}`;
    }
};

function showContactFeedback(type, message) {
    const box = document.getElementById('contactFeedback');
    if (!box) return;
    box.className = `form-status ${type}`;
    box.textContent = message;
}

async function handleContactSubmit(e) {
    e.preventDefault();

    const form = e.target;
    const sendBtn = document.getElementById('sendBtn');
    const sendBtnText = document.getElementById('sendBtnText');
    const name = (document.getElementById('nameInput')?.value || '').trim();
    const email = (document.getElementById('emailInput')?.value || '').trim();
    const message = (document.getElementById('messageInput')?.value || '').trim();

    if (!name || !email || !message) {
        showContactFeedback(
            'error',
            currentLang === 'id' ? 'Mohon lengkapi semua kolom terlebih dahulu.' : 'Please complete all fields first.'
        );
        return;
    }

    const originalText = sendBtnText ? sendBtnText.textContent : '';
    if (sendBtn) sendBtn.disabled = true;
    if (sendBtnText) {
        sendBtnText.textContent = currentLang === 'id' ? 'Mengirim...' : 'Sending...';
    }

    try {
        if (window.location.protocol === 'file:') {
            throw new Error('Local file:// preview does not host /api/send-email');
        }

        const response = await fetch('/api/send-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, message })
        });

        let result = null;
        try {
            result = await response.json();
        } catch {
            result = null;
        }

        if (response.ok && result?.success) {
            showContactFeedback(
                'success',
                currentLang === 'id'
                    ? 'Pesan berhasil dikirim! Terima kasih telah menghubungi.'
                    : 'Message sent successfully! Thank you for reaching out.'
            );
            form.reset();
        } else {
            throw new Error(result?.error || `HTTP ${response.status}`);
        }
    } catch (err) {
        console.error('Contact form error:', err);
        showContactFeedback(
            'error',
            currentLang === 'id'
                ? 'Endpoint email tidak aktif di pratinjau ini atau gagal merespons. Hubungi langsung via deva.adzany00@gmail.com atau WhatsApp.'
                : 'Email endpoint unavailable here or failed to respond. Please contact directly via deva.adzany00@gmail.com or WhatsApp.'
        );
    } finally {
        if (sendBtn) sendBtn.disabled = false;
        if (sendBtnText && originalText) sendBtnText.textContent = originalText;
    }
}

// ===================================
// FOOTER
// ===================================
function loadFooter(texts) {
    setText('footerText', texts.footer);
    setText('backToTop', currentLang === 'id' ? 'Kembali ke Atas' : 'Back to Top');

    const footerCvLink = document.getElementById('footerCvLink');
    if (footerCvLink && texts.about?.cv) {
        footerCvLink.href = normalizeAssetPath(texts.about.cv);
        footerCvLink.textContent = currentLang === 'id' ? 'CV (PDF ID)' : 'Resume (PDF EN)';
    }
}

// ===================================
// THEME & LANGUAGE TOGGLES
// ===================================
window.toggleTheme = function () {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', currentTheme);
    applyTheme(currentTheme);
};

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-bs-theme', theme);
    const icon = document.getElementById('themeIcon');
    if (icon) {
        icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }
}

window.toggleLanguage = function () {
    currentLang = currentLang === 'id' ? 'en' : 'id';
    localStorage.setItem('language', currentLang);
    initializePage();
};

function updateLanguageDisplay() {
    const langText = document.getElementById('langText');
    if (langText) {
        langText.textContent = currentLang === 'id' ? 'EN' : 'ID';
    }
}

// ===================================
// EVENT LISTENERS & REVEAL OBSERVER
// ===================================
function setupEventListeners() {
    const contactForm = document.getElementById('contactForm');
    if (contactForm) {
        contactForm.addEventListener('submit', handleContactSubmit);
    }

    window.addEventListener('scroll', handleNavbarScroll, { passive: true });
    window.addEventListener('scroll', updateActiveNavLink, { passive: true });
    handleNavbarScroll();

    document.addEventListener('click', function (e) {
        const anchor = e.target.closest('a[href^="#"]');
        if (!anchor) return;

        const href = anchor.getAttribute('href');
        if (!href || href === '#') return;

        const target = document.querySelector(href);
        if (!target) return;

        e.preventDefault();
        const nav = document.getElementById('mainNav');
        const navHeight = nav ? nav.offsetHeight : 0;
        if (window.PortfolioAnim?.scrollTo) {
            window.PortfolioAnim.scrollTo(target, -navHeight);
        } else {
            const targetPosition = target.getBoundingClientRect().top + window.scrollY - navHeight;
            window.scrollTo({
                top: Math.max(0, targetPosition),
                behavior: 'smooth'
            });
        }

        const navbarCollapse = document.getElementById('navbarNav');
        if (navbarCollapse && navbarCollapse.classList.contains('show') && window.bootstrap?.Collapse) {
            bootstrap.Collapse.getOrCreateInstance(navbarCollapse).hide();
        }
    });
}

function setupRevealObserver() {
    const reveals = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
        reveals.forEach(el => el.classList.add('is-visible'));
        return;
    }

    const observer = new IntersectionObserver(
        entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    observer.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );

    reveals.forEach(el => observer.observe(el));
}

function handleNavbarScroll() {
    const navbar = document.getElementById('mainNav');
    if (!navbar) return;
    navbar.classList.toggle('scrolled', window.scrollY > 36);
}

function updateActiveNavLink() {
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.nav-link');

    let current = 'home';
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        if (window.scrollY >= sectionTop - 220) {
            current = section.getAttribute('id');
        }
    });

    navLinks.forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === `#${current}`);
    });
}
