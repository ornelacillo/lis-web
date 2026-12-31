/**
 * LIS. Creative Studio — Shared Navigation
 * Injects a unified pill nav into every page.
 *
 * Usage: add <script src="/nav.js"></script> inside <head> or before </body>
 *
 * Per-page config via data attributes on the <body>:
 *   data-nav-page="home|branding|web|identidad|curaduria|asesoria|freebies|blog"
 *   Language comes from the URL: pages under /en get the English menu.
 *
 * Automatic theme switching:
 *   The nav pill switches between "light" (white text on dark) and "dark"
 *   (dark text on light) based on what section is currently visible.
 *   Mark dark-background sections with  data-nav-theme="light"
 *   Mark light-background sections with data-nav-theme="dark"
 *   If none observed → defaults to "light" (pill on dark bg).
 */

(function () {
  'use strict';

  /* ─── CSS ─────────────────────────────────────────────────── */
  const CSS = `
    #lis-nav {
      position: fixed; top: 0; left: 0; right: 0; z-index: 900;
      display: flex; align-items: center; justify-content: center;
      padding: 14px 24px;
      pointer-events: none;
      gap: 0;
    }

    /* ── pill ── */
    #lis-nav-pill {
      display: flex; align-items: center; gap: 2px;
      padding: 4px 6px;
      border-radius: 12px;
      pointer-events: all;
      transition:
        background 0.35s ease,
        border-color 0.35s ease,
        box-shadow 0.35s ease;
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
    }

    /* LIGHT mode: white text, semi-transparent dark pill */
    #lis-nav.nav-light #lis-nav-pill {
      background: rgba(15, 15, 15, 0.55);
      border: 0.5px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 2px 20px rgba(0,0,0,0.35);
    }

    /* DARK mode: dark text, semi-transparent white pill */
    #lis-nav.nav-dark #lis-nav-pill {
      background: rgba(255, 255, 255, 0.72);
      border: 0.5px solid rgba(0, 0, 0, 0.08);
      box-shadow: 0 2px 20px rgba(0,0,0,0.10);
    }

    /* ── nav links ── */
    #lis-nav-pill a,
    #lis-nav-pill button.nav-link-btn {
      text-decoration: none;
      font-family: 'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif;
      font-size: 13px;
      letter-spacing: 0.04em;
      padding: 6px 12px;
      border-radius: 8px;
      white-space: nowrap;
      border: none; background: none; cursor: pointer;
      transition: background 0.15s, opacity 0.15s, color 0.35s;
      display: inline-flex; align-items: center; gap: 4px;
    }

    #lis-nav.nav-light #lis-nav-pill a,
    #lis-nav.nav-light #lis-nav-pill button.nav-link-btn {
      color: rgba(255, 255, 255, 0.90);
    }
    #lis-nav.nav-dark #lis-nav-pill a,
    #lis-nav.nav-dark #lis-nav-pill button.nav-link-btn {
      color: rgba(17, 17, 17, 0.88);
    }

    #lis-nav.nav-light #lis-nav-pill a:hover,
    #lis-nav.nav-light #lis-nav-pill button.nav-link-btn:hover {
      background: rgba(255, 255, 255, 0.12);
      opacity: 1;
    }
    #lis-nav.nav-dark #lis-nav-pill a:hover,
    #lis-nav.nav-dark #lis-nav-pill button.nav-link-btn:hover {
      background: rgba(0, 0, 0, 0.07);
    }

    /* active page highlight */
    #lis-nav.nav-light #lis-nav-pill a.nav-active {
      background: rgba(255,255,255,0.15);
    }
    #lis-nav.nav-dark #lis-nav-pill a.nav-active {
      background: rgba(0,0,0,0.09);
    }

    /* ── separator ── */
    .nav-sep {
      width: 1px; height: 14px; flex-shrink: 0; margin: 0 2px;
      transition: background 0.35s;
    }
    #lis-nav.nav-light .nav-sep { background: rgba(255,255,255,0.18); }
    #lis-nav.nav-dark  .nav-sep { background: rgba(0,0,0,0.12); }

    /* ── lang switcher ── */
    .nav-lang {
      display: flex; align-items: center; gap: 2px;
      margin-left: 4px;
    }
    .nav-lang a {
      font-size: 11px !important;
      letter-spacing: 0.08em !important;
      padding: 4px 7px !important;
      opacity: 0.5;
    }
    .nav-lang a.lang-active { opacity: 1 !important; font-weight: 500; }
    .nav-lang-sep {
      font-size: 10px; opacity: 0.3;
      transition: color 0.35s;
    }
    #lis-nav.nav-light .nav-lang-sep { color: #fff; }
    #lis-nav.nav-dark  .nav-lang-sep { color: #111; }

    /* ── dropdown ── */
    .nav-dropdown { position: relative; }
    .nav-dropdown-menu {
      display: none;
      position: absolute; top: 100%;
      padding-top: 10px; left: 50%;
      transform: translateX(-50%);
      z-index: 1000;
      min-width: 210px;
    }
    .nav-dropdown-inner {
      background: #111;
      border: 0.5px solid rgba(255,255,255,0.08);
      border-radius: 10px;
      padding: 6px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.4);
    }
    .nav-dropdown-menu a {
      display: flex !important;
      padding: 9px 14px !important;
      color: rgba(255,255,255,0.80) !important;
      font-size: 13px !important;
      border-radius: 6px !important;
      border-bottom: none !important;
      transition: background 0.15s !important;
    }
    .nav-dropdown-menu a:hover {
      background: rgba(255,255,255,0.08) !important;
      opacity: 1 !important;
    }
    .nav-dropdown-menu.dd-open { display: block; }
    .nav-dropdown:focus-within .nav-dropdown-menu { display: block; }

    /* chevron */
    .nav-chevron {
      width: 10px; height: 10px; flex-shrink: 0;
      transition: transform 0.2s, opacity 0.35s;
      opacity: 0.5;
    }
    #lis-nav.nav-light .nav-chevron { stroke: #fff; }
    #lis-nav.nav-dark  .nav-chevron { stroke: #111; }
    .nav-dropdown:hover .nav-chevron { transform: rotate(180deg); opacity: 1; }

    /* Menú viejo que traen algunas páginas (freebies, blog): nav.js dibuja el suyo, así que se oculta para que no haya dos */
    .nav-hamburger, .nav-mobile-overlay { display: none !important; }

    /* ── hamburger button (mobile) ── */
    #lis-nav-hamburger {
      display: none;
      background: none; border: none;
      cursor: pointer; padding: 6px;
      width: 40px; height: 40px;
      align-items: center; justify-content: center;
      pointer-events: all;
      border-radius: 8px;
      transition: background 0.15s;
      position: fixed; top: 14px; right: 20px; z-index: 910;
    }
    #lis-nav-hamburger:hover { background: rgba(128,128,128,0.12); }
    #lis-nav-hamburger svg {
      width: 22px; height: 22px;
      transition: stroke 0.35s;
    }
    .hamburger-light svg { stroke: rgba(255,255,255,0.9); }
    .hamburger-dark  svg { stroke: rgba(17,17,17,0.88); }

    /* ── mobile logo (left side) ── */
    #lis-nav-mobile-logo {
      display: none;
      position: fixed; top: 0; left: 0; right: 0; z-index: 905;
      padding: 18px 24px;
      pointer-events: none;
    }
    #lis-nav-mobile-logo a {
      pointer-events: all;
      text-decoration: none;
      font-family: 'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif;
      font-size: 15px; font-weight: 600; letter-spacing: 0.02em;
      transition: color 0.35s;
    }
    .mobile-logo-light a { color: rgba(255,255,255,0.9); }
    .mobile-logo-dark  a { color: rgba(17,17,17,0.9); }
    /* el logo es una imagen: negro sobre fondo claro, blanco sobre fondo oscuro */
    #lis-nav-mobile-logo.mobile-logo-dark img { filter: brightness(0) !important; }

    /* ── mobile overlay ── */
    #lis-nav-overlay {
      display: none;
      position: fixed; inset: 0; z-index: 950;
      background: #09090b;
      flex-direction: column;
      align-items: center; justify-content: center;
      gap: 8px;
    }
    #lis-nav-overlay.open { display: flex; }

    #lis-nav-overlay-close {
      position: absolute; top: 20px; right: 20px;
      background: none; border: none; cursor: pointer;
      width: 44px; height: 44px;
      display: flex; align-items: center; justify-content: center;
    }
    #lis-nav-overlay-close svg {
      width: 22px; height: 22px;
      stroke: rgba(255,255,255,0.6); stroke-width: 2; stroke-linecap: round;
    }

    #lis-nav-overlay a {
      text-decoration: none;
      color: rgba(255,255,255,0.88);
      font-family: 'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif;
      font-size: 24px; font-weight: 400; letter-spacing: -0.01em;
      padding: 10px 0;
      transition: opacity 0.2s;
    }
    #lis-nav-overlay a:hover { opacity: 0.55; }

    /* services sub-group in overlay */
    #lis-nav-overlay .overlay-services-toggle {
      background: none; border: none; cursor: pointer;
      color: rgba(255,255,255,0.88);
      font-family: 'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif;
      font-size: 24px; font-weight: 400; letter-spacing: -0.01em;
      padding: 10px 0;
      display: flex; align-items: center; gap: 8px;
    }
    #lis-nav-overlay .overlay-services-toggle svg {
      width: 16px; height: 16px; stroke: rgba(255,255,255,0.5);
      transition: transform 0.3s;
    }
    #lis-nav-overlay .overlay-services-toggle.open svg {
      transform: rotate(180deg);
    }
    #lis-nav-overlay .overlay-sub {
      display: none;
      flex-direction: column; align-items: center;
      gap: 0; padding: 4px 0 8px;
      border-top: 1px solid rgba(255,255,255,0.07);
      width: 240px;
    }
    #lis-nav-overlay .overlay-sub.open { display: flex; }
    #lis-nav-overlay .overlay-sub a {
      font-size: 15px !important;
      color: rgba(255,255,255,0.45) !important;
      padding: 7px 0 !important;
    }
    #lis-nav-overlay .overlay-sub a:hover {
      color: rgba(255,255,255,0.80) !important;
    }

    /* lang in overlay */
    #lis-nav-overlay .overlay-lang {
      display: flex; gap: 16px; margin-top: 16px;
      border-top: 1px solid rgba(255,255,255,0.07);
      padding-top: 20px; width: 240px; justify-content: center;
    }
    #lis-nav-overlay .overlay-lang a {
      font-size: 13px !important; letter-spacing: 0.08em !important;
      color: rgba(255,255,255,0.35) !important;
      padding: 4px 8px !important;
    }
    #lis-nav-overlay .overlay-lang a.lang-active {
      color: rgba(255,255,255,0.88) !important;
      font-weight: 500;
    }

    /* ── Responsive breakpoints ── */
    @media (max-width: 768px) {
      #lis-nav { display: none; }
      #lis-nav-hamburger { display: flex; }
      #lis-nav-mobile-logo { display: block; }
    }
    @media (min-width: 769px) {
      #lis-nav-hamburger { display: none; }
      #lis-nav-mobile-logo { display: none; }
    }
  `;

  /* ─── Helpers ─────────────────────────────────────────────── */
  function injectStyles() {
    const style = document.createElement('style');
    style.id = 'lis-nav-styles';
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function svgChevron() {
    return `<svg class="nav-chevron" viewBox="0 0 10 10" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3.5l3 3 3-3"/></svg>`;
  }

  /* Spanish page ↔ English page (/en). Pages without an English version switch to /en */
  const LANG_PAIRS = [
    ['/', '/en'],
    ['/identidad-visual', '/en/visual-identity'],
    ['/web', '/en/web-design'],
    ['/asesoria', '/en/consulting'],
    ['/prensa', '/en/press'],
    ['/herramientas', '/en/tools'],
    ['/privacidad', '/en/privacy'],
    ['/blog', '/en/blog'],
    ['/blog/marca-estudio-de-arquitectura', '/en/blog/architecture-studio-brand'],
    ['/blog/fotos-de-obra-arquitectura', '/en/blog/architecture-project-photography'],
    ['/blog/redisenar-marca-o-empezar-de-cero', '/en/blog/rebrand-or-start-from-scratch'],
    ['/blog/web-estudio-arquitectura', '/en/blog/architecture-studio-website'],
    ['/blog/cuanto-cuesta-web-estudio-arquitectura', '/en/blog/architecture-firm-website-cost'],
    ['/blog/portfolio-estudio-de-arquitectura', '/en/blog/architecture-portfolio-online'],
  ];

  function currentPath() {
    return window.location.pathname.replace(/\.html$/, '').replace(/\/index$/, '').replace(/\/$/, '') || '/';
  }

  function isEn() {
    const path = currentPath();
    return path === '/en' || path.startsWith('/en/');
  }

  function langHrefs() {
    const path = currentPath();
    const pair = LANG_PAIRS.find(p => p[0] === path || p[1] === path);
    return { es: pair ? pair[0] : '/', en: pair ? pair[1] : '/en' };
  }

  function langSwitch(cls) {
    const h = langHrefs(), en = isEn();
    return `<div class="${cls}">
        <a href="${h.es}" hreflang="es" lang="es"${en ? '' : ' class="lang-active" aria-current="true"'}>ES</a>${cls === 'nav-lang' ? '<span class="nav-lang-sep">/</span>' : ''}
        <a href="${h.en}" hreflang="en" lang="en"${en ? ' class="lang-active" aria-current="true"' : ''}>EN</a>
      </div>`;
  }

  /* Menu links for each language: the English site has no freebies, since they are in Spanish */
  function navLinks() {
    if (isEn()) return {
      links: [
        { label: 'home',      href: '/en' },
        { label: 'about',     href: '/en#about' },
        { label: 'portfolio', href: '/en#portfolio' },
        { label: 'blog',      href: '/en/blog' },
        { label: 'contact',   href: '/en#contact', cta: true },
      ],
      services: [],
    };
    return {
      links: [
        { label: 'home',      href: '/' },
        { label: 'about',     href: '/#about' },
        { label: 'portfolio', href: '/#portfolio' },
        { label: 'tienda',    href: '/tienda' },
        { label: 'suscripción', href: '/suscripcion' }, // reemplaza a programa (18/12/2026)
        { label: 'freebies',  href: '/freebies' }, // a la página propia, que tiene el formulario de Planta Libre (29/12/2026)
        { label: 'blog',      href: '/blog' },
        { label: 'newsletter', href: '/freebies#newsletter', cta: true }, // portada sin servicios desde el 18/11/2026
      ],
      services: [],
    };
  }

  /* Botón flotante de WhatsApp, abajo a la derecha en todas las páginas (18/11/2026) */
  function addWhatsApp() {
    if (document.getElementById('lis-wa')) return;
    var msg = isEn() ? 'Hi Orne, I found you through the LIS website.' : 'Hola Orne, te escribo desde la web de LIS.';
    var a = document.createElement('a');
    a.id = 'lis-wa';
    a.href = 'https://wa.me/5493413780854?text=' + encodeURIComponent(msg);
    a.target = '_blank'; a.rel = 'noopener';
    a.setAttribute('aria-label', isEn() ? 'Write to me on WhatsApp' : 'Escribime por WhatsApp');
    a.innerHTML = '<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><path fill="#fff" d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2 7L3 29l6.4-2c2 1.1 4.3 1.7 6.6 1.7 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm0 23.4c-2.1 0-4.1-.6-5.9-1.6l-.4-.3-3.8 1.2 1.2-3.7-.3-.4c-1.2-1.8-1.8-3.8-1.8-5.9C5 9.9 9.9 5.2 16 5.2s11 4.7 11 10.6-4.9 10.6-11 10.6zm6-7.9c-.3-.2-2-1-2.3-1.1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.7-1.6-1-.9-1.7-2-1.9-2.3-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.4.3-.6.1-.2.1-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.7s1.2 3.2 1.4 3.4c.2.2 2.4 3.6 5.8 5 .8.3 1.4.5 1.9.7.8.2 1.5.2 2.1.1.6-.1 2-.8 2.2-1.6.3-.8.3-1.4.2-1.6-.1-.1-.3-.2-.6-.3z"/></svg>';
    var s = document.createElement('style');
    s.textContent = '#lis-wa{position:fixed;right:22px;bottom:22px;z-index:9998;width:58px;height:58px;border-radius:50%;background:#1b1a17;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 26px rgba(0,0,0,.22);transition:transform .2s ease}#lis-wa:hover{transform:scale(1.07)}@media (max-width:640px){#lis-wa{right:16px;bottom:16px;width:52px;height:52px}}';
    document.head.appendChild(s);
    document.body.appendChild(a);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addWhatsApp); else addWhatsApp();

  /* Mark active link */
  function markActive(pill) {
    const path = currentPath();
    pill.querySelectorAll('a').forEach(a => {
      if (a.closest('.nav-lang')) return;
      const href = a.getAttribute('href') || '';
      if (href.includes('#')) return;
      const aPath = href.replace(/\/$/, '') || '/';
      if (aPath === path) a.classList.add('nav-active');
    });
  }

  /* ─── Build pill HTML ─────────────────────────────────────── */
  function buildPill() {
    const { links, services } = navLinks();
    let html = '';

    links.forEach(link => {
      // Add sep before contact
      if (link.cta) {
        html += `<span class="nav-sep"></span>`;
      }

      if (link.dropdown) {
        // Services dropdown
        const ddItems = services.map(s =>
          `<a href="${s.href}">${s.label}</a>`
        ).join('');

        html += `
          <div class="nav-dropdown">
            <a href="${link.href}" style="display:inline-flex;align-items:center;gap:4px;">
              ${link.label}
              ${svgChevron()}
            </a>
            <div class="nav-dropdown-menu">
              <div class="nav-dropdown-inner">
                ${ddItems}
              </div>
            </div>
          </div>`;
      } else {
        const ctaStyle = link.cta ? ' style="background:rgba(255,255,255,0.12);"' : '';
        html += `<a href="${link.href}"${ctaStyle}${link.ext ? ' target="_blank" rel="noopener"' : ''}>${link.label}</a>`;
      }
    });

    html += `<span class="nav-sep"></span>` + langSwitch('nav-lang');
    return html;
  }

  /* ─── Build mobile overlay ────────────────────────────────── */
  function buildOverlay() {
    const { links, services } = navLinks();
    const subItems = services.map(s => `<a href="${s.href}">${s.label}</a>`).join('');

    return `
      <button id="lis-nav-overlay-close" aria-label="${isEn() ? 'Close menu' : 'Cerrar menú'}">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M18 6L6 18M6 6l12 12"/>
        </svg>
      </button>
      ${links.map(link => link.dropdown ? `
      <button class="overlay-services-toggle" id="overlay-services-btn">
        ${link.label}
        <svg viewBox="0 0 16 16" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 6l4 4 4-4"/>
        </svg>
      </button>
      <div class="overlay-sub" id="overlay-sub">
        ${subItems}
      </div>` : `
      <a href="${link.href}"${link.ext ? ' target="_blank" rel="noopener"' : ''}>${link.label}</a>`).join('')}
      ${langSwitch('overlay-lang')}
    `;
  }

  /* ─── Theme switching logic ───────────────────────────────── */
  function setupThemeObserver(navEl, hamburgerEl, mobileLogoEl) {
    // Default theme: light (white text on dark bg)
    // This is set on page load and refined by observers

    // Check body data attribute for forced override
    const bodyTheme = document.body.getAttribute('data-nav-theme');

    // Find all elements with data-nav-theme
    const themedSections = document.querySelectorAll('[data-nav-theme]');

    if (themedSections.length === 0 && !bodyTheme) {
      // No sections defined — use body attribute or default light
      setTheme(navEl, hamburgerEl, mobileLogoEl, bodyTheme || 'light');
      return;
    }

    if (bodyTheme) {
      setTheme(navEl, hamburgerEl, mobileLogoEl, bodyTheme);
    }

    // Map to track which sections are intersecting
    const intersecting = new Map();

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        const theme = entry.target.getAttribute('data-nav-theme');
        intersecting.set(entry.target, entry.isIntersecting ? theme : null);
      });

      // Find topmost visible themed section
      // Sort by their position on page (top to bottom)
      let activeTheme = bodyTheme || 'light';

      // Get all sections sorted by how close their top is to viewport top
      const visible = [];
      intersecting.forEach((theme, el) => {
        if (theme) {
          const rect = el.getBoundingClientRect();
          visible.push({ theme, top: rect.top });
        }
      });

      if (visible.length > 0) {
        // Use the section whose top is closest to (or just above) the top of viewport
        visible.sort((a, b) => a.top - b.top);
        // Find the last section that started above mid-screen
        const midScreen = window.innerHeight * 0.3;
        const above = visible.filter(v => v.top <= midScreen);
        if (above.length > 0) {
          activeTheme = above[above.length - 1].theme;
        } else {
          activeTheme = visible[0].theme;
        }
      }

      setTheme(navEl, hamburgerEl, mobileLogoEl, activeTheme);
    }, {
      threshold: [0, 0.1, 0.3, 0.5],
      rootMargin: '0px 0px -40% 0px'
    });

    themedSections.forEach(el => {
      intersecting.set(el, null);
      observer.observe(el);
    });
  }

  function setTheme(navEl, hamburgerEl, mobileLogoEl, theme) {
    if (!navEl || !hamburgerEl || !mobileLogoEl) return;
    navEl.classList.toggle('nav-light', theme === 'light');
    navEl.classList.toggle('nav-dark',  theme === 'dark');
    hamburgerEl.classList.toggle('hamburger-light', theme === 'light');
    hamburgerEl.classList.toggle('hamburger-dark',  theme === 'dark');
    mobileLogoEl.classList.toggle('mobile-logo-light', theme === 'light');
    mobileLogoEl.classList.toggle('mobile-logo-dark',  theme === 'dark');
  }


  function setupDropdowns() {
    document.querySelectorAll('.nav-dropdown').forEach(function(dd) {
      var menu = dd.querySelector('.nav-dropdown-menu');
      if (!menu) return;
      var timer;
      function openMenu() { clearTimeout(timer); menu.classList.add('dd-open'); }
      function closeMenu() { timer = setTimeout(function() { if(menu) menu.classList.remove('dd-open'); }, 120); }
      dd.addEventListener('mouseenter', openMenu);
      dd.addEventListener('mouseleave', closeMenu);
      menu.addEventListener('mouseenter', function() { clearTimeout(timer); });
      menu.addEventListener('mouseleave', closeMenu);
    });
  }

  /* ─── Init ────────────────────────────────────────────────── */
  function init() {
    injectStyles();

    // ── Nav pill wrapper ──
    const nav = document.createElement('nav');
    nav.id = 'lis-nav';
    nav.setAttribute('role', 'navigation');
    nav.setAttribute('aria-label', isEn() ? 'Main menu' : 'Menú principal');

    const pill = document.createElement('div');
    pill.id = 'lis-nav-pill';
    pill.innerHTML = buildPill();
    nav.appendChild(pill);
    document.body.insertBefore(nav, document.body.firstChild);

    markActive(pill);
    setupDropdowns();

    // ── Mobile logo ──
    const mobileLogo = document.createElement('div');
    mobileLogo.id = 'lis-nav-mobile-logo';
    var _mhref = isEn() ? '/en' : '/';
    mobileLogo.innerHTML = '<a href="'+_mhref+'"><img src="/Branding_2026_logo_blanco_sin_fondo.png" alt="LIS." style="height:26px;width:auto;display:block;filter:brightness(0) invert(1);opacity:0.9;"></a>';
    document.body.insertBefore(mobileLogo, document.body.firstChild);

    // ── Hamburger button ──
    const hamburger = document.createElement('button');
    hamburger.id = 'lis-nav-hamburger';
    hamburger.setAttribute('aria-label', isEn() ? 'Open menu' : 'Abrir menú');
    hamburger.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round">
        <path d="M4 6h16M4 12h16M4 18h16"/>
      </svg>`;
    document.body.insertBefore(hamburger, document.body.firstChild);

    // ── Mobile overlay ──
    const overlay = document.createElement('div');
    overlay.id = 'lis-nav-overlay';
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('role', 'dialog');
    overlay.innerHTML = buildOverlay();
    document.body.appendChild(overlay);

    // ── Theme observer ──
    setupThemeObserver(nav, hamburger, mobileLogo);

    // ── Hamburger toggle ──
    hamburger.addEventListener('click', () => {
      overlay.classList.toggle('open');
      document.body.style.overflow = overlay.classList.contains('open') ? 'hidden' : '';
    });

    // ── Overlay close button ──
    overlay.querySelector('#lis-nav-overlay-close').addEventListener('click', () => {
      overlay.classList.remove('open');
      document.body.style.overflow = '';
    });

    // ── Services toggle in overlay ──
    const serviceBtn = overlay.querySelector('#overlay-services-btn');
    const serviceSub = overlay.querySelector('#overlay-sub');
    if (serviceBtn && serviceSub) {
      serviceBtn.addEventListener('click', () => {
        serviceBtn.classList.toggle('open');
        serviceSub.classList.toggle('open');
      });
    }

    // ── Close overlay on link click ──
    overlay.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        overlay.classList.remove('open');
        document.body.style.overflow = '';
      });
    });

    // ── Close overlay on Escape ──
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && overlay.classList.contains('open')) {
        overlay.classList.remove('open');
        document.body.style.overflow = '';
      }
    });

    // ── Scroll: add subtle shadow after scrolling ──
    window.addEventListener('scroll', () => {
      const scrolled = window.scrollY > 40;
      pill.style.boxShadow = scrolled
        ? (nav.classList.contains('nav-dark')
            ? '0 2px 24px rgba(0,0,0,0.13)'
            : '0 2px 24px rgba(0,0,0,0.45)')
        : '';
    }, { passive: true });
  }

  /* ─── Movimiento reducido: frena los videos que arrancan solos ─ */
  function calmVideos() {
    if (!window.matchMedia || !matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('video[autoplay]').forEach(function (v) {
      v.removeAttribute('autoplay');
      v.pause();
      v.currentTime = 0;
    });
  }

  /* ─── Run when DOM ready ──────────────────────────────────── */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
    document.addEventListener('DOMContentLoaded', calmVideos);
  } else {
    init();
    calmVideos();
  }

})();
