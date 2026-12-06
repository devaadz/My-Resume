// ===================================
// PORTFOLIO ANIMATIONS (LENIS + GSAP + SCROLLTRIGGER)
// Luxury editorial choreography with strict reduced-motion & offline safety
// ===================================
(function (window, document) {
    'use strict';

    let lenisInstance = null;
    let rafId = null;
    let refreshRaf = null;
    let initialized = false;
    let homeEntranceDone = false;
    let detailEntranceDone = false;

    function isReducedMotion() {
        return Boolean(
            window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
        );
    }

    function hasGsap() {
        return typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
    }

    function getElements(selector, scope = document) {
        return Array.from(scope.querySelectorAll(selector));
    }

    function init() {
        if (initialized) return;
        initialized = true;

        if (isReducedMotion()) {
            return;
        }

        const gsapAvailable = hasGsap();
        if (gsapAvailable) {
            window.gsap.registerPlugin(window.ScrollTrigger);
            document.documentElement.classList.add('gsap-ready');
        }

        if (typeof window.Lenis === 'function') {
            try {
                lenisInstance = new window.Lenis({
                    duration: 1.15,
                    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
                    smoothWheel: true,
                    touchMultiplier: 1.4
                });

                if (gsapAvailable) {
                    lenisInstance.on('scroll', window.ScrollTrigger.update);
                    window.gsap.ticker.add((time) => {
                        if (lenisInstance) {
                            lenisInstance.raf(time * 1000);
                        }
                    });
                    window.gsap.ticker.lagSmoothing(0);
                } else {
                    const rafLoop = (time) => {
                        if (lenisInstance) {
                            lenisInstance.raf(time);
                            rafId = window.requestAnimationFrame(rafLoop);
                        }
                    };
                    rafId = window.requestAnimationFrame(rafLoop);
                }
            } catch (err) {
                console.warn('Lenis initialization skipped:', err);
                lenisInstance = null;
            }
        }
    }

    function scrollTo(target, offset = 0, options = {}) {
        init();
        const reduced = isReducedMotion();
        const duration = typeof options.duration === 'number' ? options.duration : 1.15;

        if (lenisInstance && !reduced) {
            lenisInstance.scrollTo(target, {
                offset,
                duration,
                force: true,
                onComplete: typeof options.onComplete === 'function' ? options.onComplete : undefined
            });
            return;
        }

        let top = 0;
        if (typeof target === 'number') {
            top = target + offset;
        } else {
            const el = typeof target === 'string' ? document.querySelector(target) : target;
            if (!el) return;
            top = el.getBoundingClientRect().top + window.scrollY + offset;
        }

        window.scrollTo({
            top: Math.max(0, top),
            behavior: reduced ? 'auto' : 'smooth'
        });

        if (typeof options.onComplete === 'function') {
            window.setTimeout(options.onComplete, reduced ? 0 : 900);
        }
    }

    function stopScroll() {
        if (lenisInstance) {
            lenisInstance.stop();
        }
    }

    function startScroll() {
        if (lenisInstance) {
            lenisInstance.start();
        }
    }

    function refresh() {
        if (isReducedMotion() || !hasGsap()) return;
        if (refreshRaf) {
            window.cancelAnimationFrame(refreshRaf);
        }
        refreshRaf = window.requestAnimationFrame(() => {
            refreshRaf = null;
            window.ScrollTrigger.refresh();
        });
    }

    function animateHomeEntrance() {
        init();
        if (homeEntranceDone || isReducedMotion() || !hasGsap()) return;
        homeEntranceDone = true;

        const gsap = window.gsap;
        const ScrollTrigger = window.ScrollTrigger;

        // Hero editorial entrance
        const heroItems = [
            ...getElements('.hero-section .eyebrow'),
            ...getElements('.hero-section .hero-kicker'),
            ...getElements('#heroHeadline'),
            ...getElements('#heroQuote'),
            ...getElements('.hero-section .hero-actions .btn'),
            ...getElements('.hero-section .hero-metrics .metric')
        ];
        const heroDossier = document.querySelector('.hero-dossier .terminal-window');
        const heroScroll = document.querySelector('.hero-scroll');

        if (heroItems.length > 0 || heroDossier || heroScroll) {
            const tl = gsap.timeline({
                defaults: { ease: 'power3.out', clearProps: 'transform,opacity' }
            });

            if (heroItems.length > 0) {
                tl.from(heroItems, {
                    y: 22,
                    opacity: 0,
                    duration: 0.7,
                    stagger: 0.06
                });
            }

            if (heroDossier) {
                tl.from(heroDossier, {
                    y: 28,
                    scale: 0.985,
                    opacity: 0,
                    duration: 0.85
                }, 0.18);
            }

            if (heroScroll) {
                tl.from(heroScroll, {
                    opacity: 0,
                    y: 10,
                    duration: 0.5
                }, '-=0.35');
            }
        }

        // Desktop-only subtle parallax on hero dossier
        const homeSection = document.getElementById('home');
        const dossierWrap = document.querySelector('.hero-dossier');
        if (window.innerWidth >= 992 && homeSection && dossierWrap) {
            gsap.to(dossierWrap, {
                y: -24,
                ease: 'none',
                scrollTrigger: {
                    trigger: homeSection,
                    start: 'top top',
                    end: 'bottom top',
                    scrub: 0.6
                }
            });
        }

        // Section heading reveals
        getElements('.section-heading-row').forEach((row) => {
            gsap.from(row, {
                y: 22,
                opacity: 0,
                duration: 0.72,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                    trigger: row,
                    start: 'top 86%',
                    once: true
                }
            });
        });

        // About intro & staggered principles
        const aboutGrid = document.querySelector('#about .about-grid');
        const aboutIntro = document.querySelector('#about .about-intro');
        const principles = getElements('#principlesList .principle');
        if (aboutGrid && (aboutIntro || principles.length > 0)) {
            const aboutTargets = [...(aboutIntro ? [aboutIntro] : []), ...principles];
            gsap.from(aboutTargets, {
                y: 20,
                opacity: 0,
                duration: 0.7,
                stagger: 0.08,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                    trigger: aboutGrid,
                    start: 'top 86%',
                    once: true
                }
            });
        }

        // Skills matrix staggered columns
        const skillsMatrix = document.getElementById('skillsMatrix');
        const skillCols = getElements('#skillsMatrix .skill-column');
        if (skillsMatrix && skillCols.length > 0) {
            gsap.from(skillCols, {
                y: 24,
                opacity: 0,
                duration: 0.7,
                stagger: 0.08,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                    trigger: skillsMatrix,
                    start: 'top 86%',
                    once: true
                }
            });
        }

        // Experience timeline staggered entries
        const experienceTimeline = document.getElementById('experienceTimeline');
        const timelineItems = getElements('#experienceTimeline .timeline-item');
        if (experienceTimeline && timelineItems.length > 0) {
            gsap.from(timelineItems, {
                y: 24,
                opacity: 0,
                duration: 0.72,
                stagger: 0.1,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                    trigger: experienceTimeline,
                    start: 'top 86%',
                    once: true
                }
            });
        }

        // Contact section copy & form card
        const contactGrid = document.querySelector('#contact .contact-grid');
        const contactCopy = document.querySelector('#contact .contact-copy');
        const contactTerminal = document.querySelector('#contact .contact-terminal');
        if (contactGrid && (contactCopy || contactTerminal)) {
            const contactTargets = [
                ...(contactCopy ? [contactCopy] : []),
                ...(contactTerminal ? [contactTerminal] : [])
            ];
            gsap.from(contactTargets, {
                y: 22,
                opacity: 0,
                duration: 0.72,
                stagger: 0.12,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                    trigger: contactGrid,
                    start: 'top 86%',
                    once: true
                }
            });
        }

        ScrollTrigger.refresh();
    }

    function animateDetailEntrance() {
        init();
        if (detailEntranceDone || isReducedMotion() || !hasGsap()) return;
        detailEntranceDone = true;

        const gsap = window.gsap;
        const ScrollTrigger = window.ScrollTrigger;

        const headerItems = [
            ...getElements('.breadcrumb-section .breadcrumb'),
            ...getElements('#projectCategory'),
            ...getElements('#projectTitle'),
            ...getElements('#projectShortDesc'),
            ...getElements('.detail-back-btn')
        ];
        const galleryContainer = document.getElementById('projectCarouselContainer');

        if (headerItems.length > 0 || galleryContainer) {
            const tl = gsap.timeline({
                defaults: { ease: 'power3.out', clearProps: 'transform,opacity' }
            });

            if (headerItems.length > 0) {
                tl.from(headerItems, {
                    y: 18,
                    opacity: 0,
                    duration: 0.65,
                    stagger: 0.06
                });
            }

            if (galleryContainer) {
                tl.from(galleryContainer, {
                    y: 22,
                    scale: 0.985,
                    opacity: 0,
                    duration: 0.75
                }, 0.18);
            }
        }

        // Detail cards
        const detailsSection = document.getElementById('projectDetailsSection');
        const detailCards = getElements('.project-details-section .detail-card');
        if (detailsSection && detailCards.length > 0) {
            gsap.from(detailCards, {
                y: 22,
                opacity: 0,
                duration: 0.7,
                stagger: 0.1,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                    trigger: detailsSection,
                    start: 'top 88%',
                    once: true
                }
            });
        }

        // Visible overview detail sections
        const visibleDetailSections = getElements('.detail-section:not(.d-none)');
        if (visibleDetailSections.length > 0) {
            gsap.from(visibleDetailSections, {
                y: 16,
                opacity: 0,
                duration: 0.65,
                stagger: 0.08,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                    trigger: visibleDetailSections[0],
                    start: 'top 88%',
                    once: true
                }
            });
        }

        // Tools pills stagger
        const toolsContainer = document.getElementById('projectTools');
        const toolItems = getElements('#projectTools .tool-item');
        if (toolsContainer && toolItems.length > 0) {
            gsap.from(toolItems, {
                y: 12,
                opacity: 0,
                duration: 0.55,
                stagger: 0.03,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                    trigger: toolsContainer,
                    start: 'top 88%',
                    once: true
                }
            });
        }

        // Related projects & CTA reveals
        const relatedHeader = document.querySelector('#relatedProjectsSection .section-header');
        if (relatedHeader) {
            gsap.from(relatedHeader, {
                y: 22,
                opacity: 0,
                duration: 0.7,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                    trigger: relatedHeader,
                    start: 'top 88%',
                    once: true
                }
            });
        }

        const relatedCarousel = document.getElementById('relatedProjectsCarousel');
        if (relatedCarousel) {
            gsap.from(relatedCarousel, {
                y: 22,
                opacity: 0,
                duration: 0.72,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                    trigger: relatedCarousel,
                    start: 'top 88%',
                    once: true
                }
            });
        }

        const ctaCard = document.querySelector('#ctaSection .cta-card');
        if (ctaCard) {
            gsap.from(ctaCard, {
                y: 22,
                opacity: 0,
                duration: 0.72,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                    trigger: ctaCard,
                    start: 'top 88%',
                    once: true
                }
            });
        }

        ScrollTrigger.refresh();
    }

    window.PortfolioAnim = {
        init,
        scrollTo,
        stopScroll,
        startScroll,
        refresh,
        animateHomeEntrance,
        animateDetailEntrance,
        getLenis: () => lenisInstance
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})(window, document);
