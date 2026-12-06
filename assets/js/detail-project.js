// ===================================
// GLOBAL STATE
// ===================================
let currentLang = 'id';
let currentTheme = 'dark';
let siteData = null;
let currentProject = null;
let currentErrorMode = null;
let lastRelatedBreakpoint = null;
let hasRunDetailEntrance = false;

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

function getFallbackImage(label = 'Image Preview') {
    const safeLabel = escapeHtml(label).slice(0, 42);
    const isLight = currentTheme === 'light';
    const styles = window.getComputedStyle ? window.getComputedStyle(document.documentElement) : null;
    const c1 = styles?.getPropertyValue('--surface').trim() || (isLight ? '#E5E7EB' : '#0D0D0D');
    const c2 = styles?.getPropertyValue('--elevated').trim() || (isLight ? '#D1D5DB' : '#262626');
    const fg = styles?.getPropertyValue('--text-bright').trim() || (isLight ? '#111827' : '#EDEDED');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="500" viewBox="0 0 1200 500">
        <defs>
            <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="${c1}"/>
                <stop offset="100%" stop-color="${c2}"/>
            </linearGradient>
        </defs>
        <rect width="1200" height="500" fill="url(#g)"/>
        <rect x="28" y="28" width="1144" height="444" rx="12" fill="none" stroke="${fg}" stroke-opacity="0.25" stroke-width="2"/>
        <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="${fg}" font-family="JetBrains Mono, monospace, Arial, sans-serif" font-size="26" font-weight="600">${safeLabel}</text>
    </svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

function setText(id, text) {
    const el = document.getElementById(id);
    if (el && text !== undefined && text !== null) {
        el.textContent = text;
    }
}

function clearHeaderSkeletons() {
    ['projectCategory', 'projectTitle', 'projectShortDesc'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.remove('skeleton-box', 'skeleton-pill', 'skeleton-heading', 'skeleton-text-lg');
        el.removeAttribute('aria-busy');
    });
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

function setContentSectionsVisible(visible) {
    const ids = ['projectGallerySection', 'projectDetailsSection', 'relatedProjectsSection', 'ctaSection'];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('d-none', !visible);
    });
}

function getRelatedItemsPerSlide() {
    if (window.innerWidth >= 992) return 3;
    if (window.innerWidth >= 768) return 2;
    return 1;
}

// ===================================
// INITIALIZATION
// ===================================
document.addEventListener('DOMContentLoaded', async function () {
    currentLang = localStorage.getItem('language') || 'id';
    if (currentLang !== 'en' && currentLang !== 'id') currentLang = 'id';

    currentTheme = localStorage.getItem('theme') || 'dark';
    if (currentTheme !== 'light' && currentTheme !== 'dark') currentTheme = 'dark';

    applyTheme(currentTheme);
    setupEventListeners();

    const loaded = await loadData();
    if (loaded) {
        initializeDetailPage();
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
        showErrorState('load_error');
        return false;
    }
}

function showErrorState(mode) {
    clearHeaderSkeletons();
    currentErrorMode = mode;
    setContentSectionsVisible(false);

    const headerContent = document.getElementById('projectHeaderContent');
    const errorState = document.getElementById('projectErrorState');
    if (headerContent) headerContent.classList.add('d-none');
    if (errorState) errorState.classList.remove('d-none');

    const texts = siteData?.texts?.[currentLang] || siteData?.texts?.id;
    const detail = texts?.detail || {};

    const errorIcon = document.getElementById('projectErrorIcon');
    const errorAction = document.getElementById('projectErrorAction');
    const breadcrumbCurrent = document.getElementById('breadcrumbCurrent');

    if (mode === 'load_error') {
        if (errorIcon) errorIcon.className = 'fas fa-triangle-exclamation';
        if (errorAction) errorAction.href = 'index.html';
        setText('projectErrorTitle', detail.error_title || (currentLang === 'id' ? 'Gagal Memuat Data Proyek' : 'Failed to Load Project Data'));
        setText('projectErrorDesc', detail.error_desc || (currentLang === 'id' ? 'Data proyek tidak dapat dimuat. Silakan muat ulang halaman atau kembali ke beranda.' : 'Unable to retrieve project records. Please refresh the page or return home.'));
        setText('projectErrorBtn', detail.back_home || (currentLang === 'id' ? 'Kembali ke Beranda' : 'Back to Home'));
        if (breadcrumbCurrent) breadcrumbCurrent.textContent = 'Error';
    } else {
        if (errorIcon) errorIcon.className = 'fas fa-folder-open';
        if (errorAction) errorAction.href = 'index.html#projects';
        setText('projectErrorTitle', detail.not_found || (currentLang === 'id' ? 'Proyek Tidak Ditemukan' : 'Project Not Found'));
        setText('projectErrorDesc', detail.not_found_desc || (currentLang === 'id' ? 'Maaf, proyek yang Anda cari tidak tersedia atau telah dihapus.' : 'Sorry, the project you are looking for is not available or has been removed.'));
        setText('projectErrorBtn', detail.back || (currentLang === 'id' ? 'Kembali ke Proyek' : 'Back to Projects'));
        if (breadcrumbCurrent) breadcrumbCurrent.textContent = detail.not_found || (currentLang === 'id' ? 'Tidak Ditemukan' : 'Not Found');
    }
}

// ===================================
// PAGE INITIALIZATION
// ===================================
function initializeDetailPage() {
    if (!siteData) {
        showErrorState('load_error');
        return;
    }

    document.documentElement.lang = currentLang;
    const texts = siteData.texts?.[currentLang] || siteData.texts?.id;
    if (!texts) return;

    loadNavbar(texts);
    loadFooter(texts);
    updateLanguageDisplay();

    const urlParams = new URLSearchParams(window.location.search);
    const projectId = parseInt(urlParams.get('id'), 10);

    if (!projectId || Number.isNaN(projectId)) {
        loadBreadcrumb(texts);
        showErrorState('not_found');
        return;
    }

    currentProject = (siteData.projects || []).find(p => p.id === projectId);

    if (!currentProject) {
        loadBreadcrumb(texts);
        showErrorState('not_found');
        return;
    }

    currentErrorMode = null;
    const headerContent = document.getElementById('projectHeaderContent');
    const errorState = document.getElementById('projectErrorState');
    if (headerContent) headerContent.classList.remove('d-none');
    if (errorState) errorState.classList.add('d-none');

    setContentSectionsVisible(true);
    loadBreadcrumb(texts);
    loadProjectHeader(texts);
    loadProjectGallery(texts);
    loadProjectDetails(texts);
    loadRelatedProjects(texts);
    loadCTA(texts);

    if (!hasRunDetailEntrance) {
        hasRunDetailEntrance = true;
        window.PortfolioAnim?.animateDetailEntrance();
    } else {
        window.PortfolioAnim?.refresh();
    }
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
        a.className = `nav-link ${sectionId === 'projects' ? 'active' : ''}`.trim();
        a.href = `index.html#${sectionId}`;
        a.dataset.testid = `nav-link-${sectionId}`;
        a.textContent = item;

        li.appendChild(a);
        navMenu.appendChild(li);
    });
}

// ===================================
// BREADCRUMB & HEADER
// ===================================
function loadBreadcrumb(texts) {
    const nav = texts.navbar || [];
    setText('breadcrumbHome', nav[0] || (currentLang === 'id' ? 'Beranda' : 'Home'));
    setText('breadcrumbProjects', nav[3] || nav[2] || (currentLang === 'id' ? 'Proyek' : 'Projects'));
    if (currentProject) {
        setText('breadcrumbCurrent', currentProject.title?.[currentLang] || currentProject.title?.id || 'Detail');
    }
}

function loadProjectHeader(texts) {
    clearHeaderSkeletons();
    const title = currentProject.title?.[currentLang] || currentProject.title?.id || '';
    const shortDesc = currentProject.short_description?.[currentLang] || currentProject.short_description?.id || '';

    setText('pageTitle', `${title} - Deva Adzny`);
    setText('projectCategory', currentProject.category);
    setText('projectTitle', title);
    setText('projectShortDesc', shortDesc);
    setText('backBtn', texts.detail?.back || (currentLang === 'id' ? 'Kembali ke Proyek' : 'Back to Projects'));
}

// ===================================
// PROJECT GALLERY & LIGHTBOX
// ===================================
function openLightbox(src, title, index, total) {
    const modalEl = document.getElementById('imageLightboxModal');
    const imgEl = document.getElementById('lightboxImage');
    const titleEl = document.getElementById('lightboxModalTitle');
    const captionEl = document.getElementById('lightboxCaption');

    if (!modalEl || !imgEl) return;

    const modalBody = imgEl.closest('.modal-body');
    if (modalBody) modalBody.classList.add('img-skeleton');
    imgEl.classList.remove('img-loaded');
    imgEl.classList.add('img-loading');

    const revealLightbox = () => {
        imgEl.classList.remove('img-loading');
        imgEl.classList.add('img-loaded');
        if (modalBody) modalBody.classList.remove('img-skeleton');
    };

    imgEl.onload = revealLightbox;
    imgEl.onerror = () => {
        imgEl.src = getFallbackImage(title);
        revealLightbox();
    };

    imgEl.src = src;
    imgEl.alt = `${title} - ${index + 1}`;
    if (imgEl.complete && imgEl.naturalWidth > 0) {
        revealLightbox();
    }

    if (titleEl) titleEl.textContent = title;
    if (captionEl) captionEl.textContent = `${index + 1} / ${total}`;

    if (window.bootstrap?.Modal) {
        bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
}

function loadProjectGallery(texts) {
    const container = document.getElementById('projectCarouselContainer');
    const galleryHint = document.getElementById('galleryHint');
    if (!container) return;
    container.removeAttribute('aria-busy');

    const existingCarousel = document.getElementById('projectCarousel');
    if (existingCarousel && window.bootstrap?.Carousel) {
        bootstrap.Carousel.getInstance(existingCarousel)?.dispose();
    }

    const images = Array.isArray(currentProject.images) ? currentProject.images : [];
    const title = currentProject.title?.[currentLang] || currentProject.title?.id || 'Project';

    if (images.length === 0) {
        const emptyText = currentLang === 'id'
            ? 'Tidak ada gambar tersedia untuk proyek ini.'
            : 'No images available for this project.';
        if (galleryHint) galleryHint.classList.add('d-none');
        container.innerHTML = `
            <div class="detail-error-card">
                <i class="fas fa-image"></i>
                <p class="mb-0 text-soft">${escapeHtml(emptyText)}</p>
            </div>
        `;
        return;
    }

    if (galleryHint) {
        setText('galleryHintText', texts.detail?.click_zoom || (currentLang === 'id' ? 'Klik gambar untuk memperbesar resolusi penuh' : 'Click image to inspect full resolution'));
        galleryHint.classList.remove('d-none');
    }

    let indicators = '';
    let items = '';

    images.forEach((img, index) => {
        const activeClass = index === 0 ? 'active' : '';
        const ariaCurrent = index === 0 ? 'aria-current="true"' : '';
        const normalizedImg = normalizeAssetPath(img);

        indicators += `
            <button type="button"
                    data-bs-target="#projectCarousel"
                    data-bs-slide-to="${index}"
                    class="${activeClass}"
                    ${ariaCurrent}
                    aria-label="Slide ${index + 1}">
            </button>
        `;

        items += `
            <div class="carousel-item img-skeleton ${activeClass}">
                <img src="${escapeHtml(normalizedImg)}"
                     class="d-block w-100 img-loading"
                     data-slide-index="${index}"
                     alt="${escapeHtml(title)} - Image ${index + 1}">
            </div>
        `;
    });

    container.innerHTML = `
        <div id="projectCarousel" class="carousel slide">
            ${images.length > 1 ? `<div class="carousel-indicators">${indicators}</div>` : ''}
            <div class="carousel-inner">
                ${items}
            </div>
            ${images.length > 1 ? `
                <button class="carousel-control-prev" type="button" data-bs-target="#projectCarousel" data-bs-slide="prev" aria-label="Previous slide">
                    <i class="fas fa-chevron-left" aria-hidden="true"></i>
                    <span class="visually-hidden">Previous</span>
                </button>
                <button class="carousel-control-next" type="button" data-bs-target="#projectCarousel" data-bs-slide="next" aria-label="Next slide">
                    <i class="fas fa-chevron-right" aria-hidden="true"></i>
                    <span class="visually-hidden">Next</span>
                </button>
            ` : ''}
        </div>
    `;

    container.querySelectorAll('img').forEach(imgEl => {
        bindImageSkeleton(imgEl, '.carousel-item', title);

        imgEl.addEventListener('click', function () {
            const idx = parseInt(this.dataset.slideIndex || '0', 10);
            openLightbox(this.currentSrc || this.src, title, idx, images.length);
        });
    });

    const newCarouselEl = document.getElementById('projectCarousel');
    if (newCarouselEl && images.length > 1 && window.bootstrap?.Carousel) {
        new bootstrap.Carousel(newCarouselEl, {
            interval: 4500,
            wrap: true,
            ride: 'carousel'
        });
    }
}

// ===================================
// PROJECT DETAILS
// ===================================
function loadProjectDetails(texts) {
    const detail = texts.detail || {};
    setText('overviewEyebrow', currentLang === 'id' ? 'Studi Kasus' : 'Case Study');
    setText('overviewTitle', detail.overview);
    setText('problemLabel', detail.problem);
    setText('solutionLabel', detail.solution);
    setText('toolsUsedLabel', detail.tools);

    setText('projectProblem', currentProject.problem?.[currentLang] || currentProject.problem?.id || '');
    setText('projectSolution', currentProject.solution?.[currentLang] || currentProject.solution?.id || '');
    document.getElementById('projectProblem')?.removeAttribute('aria-busy');
    document.getElementById('projectSolution')?.removeAttribute('aria-busy');

    const purposeSection = document.getElementById('projectPurposeSection');
    if (purposeSection) {
        const purposeText = currentProject.purpose?.[currentLang] || currentProject.purpose?.id;
        if (purposeText) {
            setText('purposeLabel', currentLang === 'id' ? 'Tujuan' : 'Purpose');
            setText('projectPurpose', purposeText);
            purposeSection.classList.remove('d-none');
        } else {
            purposeSection.classList.add('d-none');
        }
    }

    const featuresSection = document.getElementById('projectFeaturesSection');
    const featuresList = document.getElementById('projectFeatures');
    if (featuresSection && featuresList) {
        const features = Array.isArray(currentProject.features) ? currentProject.features : [];
        if (features.length > 0) {
            setText('featuresLabel', currentLang === 'id' ? 'Fitur Utama' : 'Key Features');
            featuresList.innerHTML = '';
            features.forEach(feat => {
                const li = document.createElement('li');
                li.textContent = feat;
                featuresList.appendChild(li);
            });
            featuresSection.classList.remove('d-none');
        } else {
            featuresSection.classList.add('d-none');
        }
    }

    loadTools();
    loadProjectInfo(texts);
}

function loadTools() {
    const toolsContainer = document.getElementById('projectTools');
    if (!toolsContainer) return;

    toolsContainer.removeAttribute('aria-busy');
    toolsContainer.innerHTML = '';
    (currentProject.tools || []).forEach(tool => {
        const toolItem = document.createElement('div');
        toolItem.className = 'tool-item';
        toolItem.textContent = tool;
        toolsContainer.appendChild(toolItem);
    });
}

function loadProjectInfo(texts) {
    const detail = texts.detail || {};
    setText('projectInfoTitle', currentLang === 'id' ? 'Informasi Proyek' : 'Project Info');
    setText('categoryLabel', currentLang === 'id' ? 'Kategori' : 'Category');
    setText('statusLabel', 'Status');
    setText('imagesCountLabel', detail.images_count || (currentLang === 'id' ? 'Tangkapan Layar' : 'Screenshots'));
    setText('projectIdLabel', detail.project_id || (currentLang === 'id' ? 'ID Proyek' : 'Project ID'));

    setText('projectCategoryInfo', currentProject.category);
    setText('projectStatus', currentLang === 'id' ? 'Selesai / Produksi' : 'Completed / Live');
    const imgCount = Array.isArray(currentProject.images) ? currentProject.images.length : 0;
    setText('projectImagesCount', `${imgCount}`);
    setText('projectIdInfo', `#${String(currentProject.id).padStart(2, '0')}`);
}

// ===================================
// RELATED PROJECTS (RESPONSIVE SLIDES)
// ===================================
function loadRelatedProjects(texts) {
    if (!currentProject || !siteData) return;

    setText('relatedEyebrow', currentLang === 'id' ? 'Karya Lainnya' : 'Selected Works');
    setText('relatedTitle', texts.detail?.related || (currentLang === 'id' ? 'Proyek Terkait' : 'Related Projects'));

    const carouselElement = document.getElementById('relatedProjectsCarousel');
    if (carouselElement && window.bootstrap?.Carousel) {
        bootstrap.Carousel.getInstance(carouselElement)?.dispose();
    }

    let relatedProjects = (siteData.projects || []).filter(
        p => p.id !== currentProject.id && p.category === currentProject.category
    );

    if (relatedProjects.length < 3) {
        const otherProjects = (siteData.projects || []).filter(
            p => p.id !== currentProject.id && p.category !== currentProject.category
        );
        relatedProjects = [...relatedProjects, ...otherProjects].slice(0, 6);
    } else {
        relatedProjects = relatedProjects.slice(0, 6);
    }

    const innerContainer = document.getElementById('relatedProjectsInner');
    const prevBtn = document.getElementById('relatedPrevBtn');
    const nextBtn = document.getElementById('relatedNextBtn');
    if (!innerContainer) return;

    innerContainer.innerHTML = '';

    if (relatedProjects.length === 0) {
        const emptyText = currentLang === 'id' ? 'Tidak ada proyek terkait.' : 'No related projects.';
        innerContainer.innerHTML = `
            <div class="carousel-item active">
                <div class="text-center text-muted p-5"><p class="mb-0">${escapeHtml(emptyText)}</p></div>
            </div>
        `;
        if (prevBtn) prevBtn.classList.add('d-none');
        if (nextBtn) nextBtn.classList.add('d-none');
        return;
    }

    const itemsPerSlide = getRelatedItemsPerSlide();
    lastRelatedBreakpoint = itemsPerSlide;

    const hasMultipleSlides = relatedProjects.length > itemsPerSlide;
    if (prevBtn) prevBtn.classList.toggle('d-none', !hasMultipleSlides);
    if (nextBtn) nextBtn.classList.toggle('d-none', !hasMultipleSlides);

    const colClass = itemsPerSlide === 3 ? 'col-lg-4 col-md-6' : itemsPerSlide === 2 ? 'col-md-6' : 'col-12';

    for (let i = 0; i < relatedProjects.length; i += itemsPerSlide) {
        const slideProjects = relatedProjects.slice(i, i + itemsPerSlide);
        const isActive = i === 0 ? 'active' : '';

        const itemDiv = document.createElement('div');
        itemDiv.className = `carousel-item ${isActive}`;

        const rowDiv = document.createElement('div');
        rowDiv.className = 'row g-4';

        slideProjects.forEach(project => {
            const pTitle = project.title?.[currentLang] || project.title?.id || '';
            const pDesc = project.short_description?.[currentLang] || project.short_description?.id || '';
            const pImg = project.images?.[0] ? normalizeAssetPath(project.images[0]) : getFallbackImage(pTitle);

            const col = document.createElement('div');
            col.className = colClass;
            col.innerHTML = `
                <a href="detail-project.html?id=${encodeURIComponent(project.id)}" class="related-project-card">
                    <div class="related-project-media img-skeleton">
                        <img src="${escapeHtml(pImg)}" class="related-project-image img-loading" alt="${escapeHtml(pTitle)}" loading="lazy">
                    </div>
                    <div class="related-project-body">
                        <span class="related-project-category">${escapeHtml(project.category)}</span>
                        <h6 class="related-project-title">${escapeHtml(pTitle)}</h6>
                        <p class="related-project-desc">${escapeHtml(pDesc)}</p>
                    </div>
                </a>
            `;

            const imgEl = col.querySelector('.related-project-image');
            if (imgEl) {
                bindImageSkeleton(imgEl, '.related-project-media', pTitle);
            }

            rowDiv.appendChild(col);
        });

        itemDiv.appendChild(rowDiv);
        innerContainer.appendChild(itemDiv);
    }

    if (carouselElement && hasMultipleSlides && window.bootstrap?.Carousel) {
        new bootstrap.Carousel(carouselElement, {
            interval: 5500,
            wrap: true,
            ride: 'carousel'
        });
    }
}

// ===================================
// CTA & FOOTER
// ===================================
function loadCTA(texts) {
    const detail = texts.detail || {};
    setText('ctaTitle', detail.collab_title);
    setText(
        'ctaDescription',
        detail.collab_desc || (currentLang === 'id'
            ? 'Mari wujudkan sistem digital yang cepat dan andal bersama saya. Hubungi sekarang untuk diskusi lebih lanjut.'
            : "Let's build fast, reliable software together. Reach out to discuss engineering roles or system architecture.")
    );
    setText('ctaButton', currentLang === 'id' ? 'Hubungi Saya' : 'Contact Me');
}

function loadFooter(texts) {
    setText('footerText', texts.footer);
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

    if (!siteData) {
        updateLanguageDisplay();
        showErrorState(currentErrorMode || 'load_error');
        return;
    }

    initializeDetailPage();
};

function updateLanguageDisplay() {
    const langText = document.getElementById('langText');
    if (langText) {
        langText.textContent = currentLang === 'id' ? 'EN' : 'ID';
    }
}

// ===================================
// EVENT LISTENERS
// ===================================
function setupEventListeners() {
    window.addEventListener('scroll', handleNavbarScroll, { passive: true });
    window.addEventListener('scroll', handleBackToTopButton, { passive: true });
    window.addEventListener('resize', handleResize);

    const lightboxModal = document.getElementById('imageLightboxModal');
    if (lightboxModal) {
        lightboxModal.addEventListener('show.bs.modal', () => {
            window.PortfolioAnim?.stopScroll();
        });
        lightboxModal.addEventListener('hidden.bs.modal', () => {
            window.PortfolioAnim?.startScroll();
        });
    }

    handleNavbarScroll();
}

let resizeTimer = null;
function handleResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        if (!currentProject || !siteData) return;
        const bp = getRelatedItemsPerSlide();
        if (bp !== lastRelatedBreakpoint) {
            const texts = siteData.texts?.[currentLang] || siteData.texts?.id;
            if (texts) loadRelatedProjects(texts);
        }
    }, 150);
}

function handleNavbarScroll() {
    const navbar = document.getElementById('mainNav');
    if (!navbar) return;
    navbar.classList.toggle('scrolled', window.scrollY > 36);
}

function handleBackToTopButton() {
    const backToTopBtn = document.getElementById('backToTopBtn');
    if (!backToTopBtn) return;
    backToTopBtn.classList.toggle('show', window.scrollY > 300);
}

window.scrollToTop = function () {
    if (window.PortfolioAnim?.scrollTo) {
        window.PortfolioAnim.scrollTo(0);
        return;
    }
    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
};
