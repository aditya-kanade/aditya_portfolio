/* =====================================================================
   ADITYA KANADE — V9 INTERACTIVE ENGINE
   GSAP + ScrollTrigger | Three.js + WebGL | Lenis | GLSL Shaders |
   SVG Animations | 2D Interactive Canvas | CSS 3D Transforms
   ===================================================================== */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const two = n => String(n).padStart(2, '0');

  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined';
  const hasST = hasGSAP && typeof window.ScrollTrigger !== 'undefined';
  const hasLenis = typeof window.Lenis !== 'undefined';
  const hasTHREE = typeof window.THREE !== 'undefined';

  if (hasST) window.gsap.registerPlugin(window.ScrollTrigger);

  let fxEnabled = !reducedQuery.matches;
  try {
    if (!reducedQuery.matches && localStorage.getItem('ak-fx-v9') === 'off') fxEnabled = false;
  } catch (_) {}

  document.documentElement.classList.add('js-ready');

  /* ---------------- SHARED STATE ---------------- */
  const state = {
    mx: window.innerWidth * 0.5,
    my: window.innerHeight * 0.4,
    nmx: 0, // -1..1
    nmy: 0, // -1..1
    smx: window.innerWidth * 0.5,
    smy: window.innerHeight * 0.4,
    snmx: 0,
    snmy: 0,
    scrollY: window.scrollY || 0,
    scrollProgress: 0,
    scrollVelocity: 0,
    activeChapter: 0,
    menuOpen: false,
    lightboxOpen: false,
    isMobile: window.innerWidth <= 900
  };

  /* ---------------- LIVE IST CLOCK & YEAR ---------------- */
  const clockEl = $('#ist-clock');
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  function tickClock() {
    if (!clockEl) return;
    try {
      clockEl.textContent = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).format(new Date());
    } catch (_) {
      const d = new Date();
      clockEl.textContent = `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
    }
  }
  tickClock();
  setInterval(tickClock, 1000);

  /* ---------------- MOTION / FX TOGGLE ---------------- */
  const motionToggle = $('#motion-toggle');
  const motionLabel = motionToggle ? $('.motion-label', motionToggle) : null;
  function syncMotionClasses() {
    document.body.classList.toggle('no-motion', !fxEnabled);
    document.body.classList.toggle('has-custom-cursor', fxEnabled && finePointer);
    if (motionToggle) {
      motionToggle.setAttribute('aria-pressed', String(fxEnabled));
      motionToggle.setAttribute('aria-label', fxEnabled ? 'Disable animations and 3D FX' : 'Enable animations and 3D FX');
    }
    if (motionLabel) motionLabel.textContent = fxEnabled ? 'FX' : 'OFF';
    if (!fxEnabled) {
      document.body.classList.remove('cursor-active', 'cursor-hover');
      $$('.tilt-card').forEach(el => { el.style.transform = ''; });
      const stage = $('#portrait-stage');
      if (stage) stage.style.transform = '';
      if (manifestoWords.length) manifestoWords.forEach(w => { w.style.color = ''; });
    }
    document.dispatchEvent(new CustomEvent('ak-fx-change', { detail: { enabled: fxEnabled } }));
  }
  if (motionToggle) {
    motionToggle.addEventListener('click', () => {
      fxEnabled = !fxEnabled;
      try { localStorage.setItem('ak-fx-v9', fxEnabled ? 'on' : 'off'); } catch (_) {}
      syncMotionClasses();
    });
  }
  reducedQuery.addEventListener?.('change', () => {
    fxEnabled = !reducedQuery.matches;
    syncMotionClasses();
  });

  /* ---------------- CHAPTER TRACKING & HUD ---------------- */
  const chapters = $$('.chapter');
  const sideLinks = $$('.side-nav a');
  const menuLinks = $$('.menu-links a');
  const topbar = $('#topbar');
  const currentNum = $('#current-number');
  const currentLabel = $('#current-label');
  const currentCount = $('#current-count');
  const microFill = $('#chapter-micro-fill');
  const progressBar = $('#progress');
  const topProgressFill = $('#top-progress-fill');
  const scrollRingFill = $('#scroll-ring-fill');
  const astrolabeRotor = $('#astrolabe-rotor');
  const scrollPct = $('#scroll-pct');
  const RING_LEN = 94.248;

  function updateHUD() {
    const sy = window.scrollY || window.pageYOffset || 0;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    state.scrollY = sy;
    state.scrollProgress = clamp(sy / maxScroll, 0, 1);

    if (topbar) topbar.classList.toggle('scrolled', sy > 36);
    if (progressBar) progressBar.style.transform = `scaleX(${state.scrollProgress})`;
    if (topProgressFill) topProgressFill.style.transform = `scaleX(${state.scrollProgress})`;
    if (scrollRingFill) scrollRingFill.style.strokeDashoffset = String(RING_LEN * (1 - state.scrollProgress));
    if (astrolabeRotor) astrolabeRotor.style.transform = `rotate(${(state.scrollProgress * 360).toFixed(1)}deg)`;
    if (scrollPct) scrollPct.textContent = `${two(Math.round(state.scrollProgress * 100))}%`;

    const probe = window.innerHeight * 0.44;
    let best = 0;
    let minDist = Infinity;
    chapters.forEach((ch, idx) => {
      const r = ch.getBoundingClientRect();
      const dist = probe < r.top ? r.top - probe : probe > r.bottom ? probe - r.bottom : 0;
      if (dist < minDist) { minDist = dist; best = idx; }
    });
    if (best !== state.activeChapter || !updateHUD._init) {
      updateHUD._init = true;
      state.activeChapter = best;
      const label = chapters[best]?.dataset.label || 'HOME';
      if (currentNum) currentNum.textContent = two(best + 1);
      if (currentLabel) currentLabel.textContent = label;
      if (currentCount) currentCount.textContent = `${two(best + 1)} / ${two(chapters.length)}`;
      if (microFill) microFill.style.transform = `scaleX(${(best + 1) / chapters.length})`;
      sideLinks.forEach((a, i) => {
        a.classList.toggle('active', i === best);
        if (i === best) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
      menuLinks.forEach((a, i) => a.classList.toggle('active', i === best));
    }
  }

  /* ---------------- LENIS SMOOTH SCROLL + GSAP SYNC ---------------- */
  let lenis = null;
  let lenisTicker = null;
  function initLenis() {
    if (lenis || !hasLenis || !fxEnabled) return;
    try {
      lenis = new window.Lenis({
        autoRaf: false,
        lerp: 0.085,
        smoothWheel: true,
        wheelMultiplier: 1,
        touchMultiplier: 1.5
      });
      lenis.on('scroll', e => {
        state.scrollVelocity = clamp(e.velocity || 0, -40, 40);
        if (hasST) window.ScrollTrigger.update();
        updateHUD();
        updateManifesto();
      });
      if (hasGSAP) {
        lenisTicker = time => {
          if (lenis && fxEnabled) lenis.raf(time * 1000);
        };
        window.gsap.ticker.add(lenisTicker);
        window.gsap.ticker.lagSmoothing(0);
      } else {
        const rafLenis = t => {
          if (!lenis || !fxEnabled) return;
          lenis.raf(t);
          requestAnimationFrame(rafLenis);
        };
        requestAnimationFrame(rafLenis);
      }
    } catch (_) { lenis = null; }
  }
  function destroyLenis() {
    if (!lenis) return;
    if (hasGSAP && lenisTicker) {
      window.gsap.ticker.remove(lenisTicker);
      lenisTicker = null;
    }
    try { lenis.destroy(); } catch (_) {}
    lenis = null;
    state.scrollVelocity = 0;
  }
  initLenis();

  window.addEventListener('scroll', () => {
    if (!lenis || !fxEnabled) {
      updateHUD();
      updateManifesto();
    }
  }, { passive: true });
  window.addEventListener('resize', () => {
    state.isMobile = window.innerWidth <= 900;
    updateHUD();
    if (hasST) window.ScrollTrigger.refresh();
  }, { passive: true });

  document.addEventListener('ak-fx-change', e => {
    if (e.detail.enabled) {
      initLenis();
      if (lenis && (state.menuOpen || state.lightboxOpen)) lenis.stop();
    } else {
      destroyLenis();
    }
  });

  function scrollToTarget(id, instant = false) {
    const target = document.getElementById(id);
    if (!target) return;
    if (lenis && fxEnabled && !instant) {
      lenis.scrollTo(target, { offset: 0, duration: 1.15, easing: t => 1 - Math.pow(1 - t, 4) });
    } else {
      target.scrollIntoView({ behavior: instant || !fxEnabled ? 'auto' : 'smooth', block: 'start' });
    }
    try { history.replaceState(null, '', '#' + id); } catch (_) {}
  }

  /* ---------------- ABOUT MANIFESTO WORD ILLUMINATION ---------------- */
  const manifestoEl = $('#manifesto-words');
  let manifestoWords = [];
  if (manifestoEl) {
    const highlightSet = new Set(['aditya', 'kanade,', 'data', 'analytics,', 'digital', 'marketing', 'content', 'creation.']);
    const tokens = manifestoEl.textContent.trim().split(/\s+/);
    manifestoWords = tokens.map(word => {
      const span = document.createElement('span');
      span.textContent = word + ' ';
      if (highlightSet.has(word.toLowerCase())) span.dataset.hl = '1';
      return span;
    });
    manifestoEl.replaceChildren(...manifestoWords);
  }
  function updateManifesto() {
    if (!manifestoEl || !manifestoWords.length || !fxEnabled) return;
    const r = manifestoEl.getBoundingClientRect();
    const vh = window.innerHeight;
    const p = clamp((vh * 0.86 - r.top) / (vh * 0.42), 0, 1);
    const len = manifestoWords.length;
    for (let i = 0; i < len; i++) {
      const w = manifestoWords[i];
      if (i / len < p) w.style.color = w.dataset.hl ? '#d4ff3a' : '#f3efe6';
      else w.style.color = '#556e64';
    }
  }

  /* ---------------- POINTER TRACKING & MAGNETIC CURSOR ---------------- */
  const cursorRing = $('#cursor-ring');
  const cursorDot = $('#cursor-dot');
  const cursorLabel = $('#cursor-label');
  const pointerGlow = $('#pointer-glow');
  let cursorActivated = false;

  if (finePointer) {
    window.addEventListener('pointermove', e => {
      state.mx = e.clientX;
      state.my = e.clientY;
      state.nmx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      state.nmy = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      if (pointerGlow) {
        pointerGlow.style.setProperty('--mx', e.clientX + 'px');
        pointerGlow.style.setProperty('--my', e.clientY + 'px');
      }
      const xyHud = $('#xy-hud');
      if (xyHud) xyHud.textContent = `X ${String(Math.round(e.clientX)).padStart(3, '0')} · Y ${String(Math.round(e.clientY)).padStart(3, '0')}`;
      if (!cursorActivated && fxEnabled) {
        cursorActivated = true;
        document.body.classList.add('cursor-active');
      }
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
      document.body.classList.remove('cursor-active');
      cursorActivated = false;
    });

    document.addEventListener('mouseover', e => {
      if (!fxEnabled) return;
      const target = e.target.closest('[data-cursor], a, button');
      if (target) {
        document.body.classList.add('cursor-hover');
        if (cursorLabel) cursorLabel.textContent = target.dataset.cursor || (target.tagName === 'A' ? 'OPEN' : 'TAP');
      } else {
        document.body.classList.remove('cursor-hover');
      }
    });
  }

  /* Magnetic pull on interactive controls */
  if (finePointer) {
    $$('.magnet').forEach(el => {
      const strength = el.classList.contains('cta') ? 0.24 : 0.30;
      el.addEventListener('pointermove', e => {
        if (!fxEnabled) return;
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * strength;
        const dy = (e.clientY - (r.top + r.height / 2)) * strength;
        if (hasGSAP) {
          window.gsap.to(el, { x: dx, y: dy, duration: 0.35, ease: 'power3.out', overwrite: 'auto' });
        } else {
          el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
        }
      });
      el.addEventListener('pointerleave', () => {
        if (hasGSAP) {
          window.gsap.to(el, { x: 0, y: 0, duration: 0.65, ease: 'elastic.out(1, 0.45)', overwrite: 'auto' });
        } else {
          el.style.transform = '';
        }
      });
    });
  }

  /* ---------------- CSS 3D TILT CARDS + SPECULAR GLARE ---------------- */
  if (finePointer) {
    $$('.tilt-card').forEach(card => {
      let raf = 0;
      let tx = 0, ty = 0;
      card.addEventListener('pointermove', e => {
        if (!fxEnabled) return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / Math.max(1, r.width);
        const py = (e.clientY - r.top) / Math.max(1, r.height);
        card.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
        card.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
        const maxRot = card.classList.contains('skill-card') ? 10 : card.classList.contains('video-card') ? 7 : 4.5;
        tx = (0.5 - py) * maxRot * 2;
        ty = (px - 0.5) * maxRot * 2;
        if (!raf) {
          raf = requestAnimationFrame(() => {
            raf = 0;
            card.style.transform = `perspective(900px) rotateX(${tx.toFixed(2)}deg) rotateY(${ty.toFixed(2)}deg) translateZ(8px)`;
          });
        }
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });
  }

  /* Smooth global pointer loop for cursor, portrait 3D parallax & marquee */
  const portraitStage = $('#portrait-stage');
  const marqueeTrack = $('#marquee-track');
  let marqueeX = 0;

  function masterTick() {
    state.smx = lerp(state.smx, state.mx, 0.16);
    state.smy = lerp(state.smy, state.my, 0.16);
    state.snmx = lerp(state.snmx, state.nmx, 0.08);
    state.snmy = lerp(state.snmy, state.nmy, 0.08);
    state.scrollVelocity = lerp(state.scrollVelocity, 0, 0.08);

    if (fxEnabled && finePointer && cursorRing && cursorDot) {
      cursorDot.style.transform = `translate3d(${state.mx.toFixed(1)}px, ${state.my.toFixed(1)}px, 0)`;
      cursorRing.style.transform = `translate3d(${state.smx.toFixed(1)}px, ${state.smy.toFixed(1)}px, 0)`;
    }

    if (fxEnabled && finePointer && portraitStage && !state.isMobile) {
      const tx = -state.snmx * 16;
      const ty = -state.snmy * 10;
      portraitStage.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(1.035)`;
    }

    if (fxEnabled && marqueeTrack) {
      const velBoost = state.scrollVelocity * 0.14;
      marqueeX -= 0.055 + Math.abs(velBoost) * 0.35;
      if (marqueeX <= -50) marqueeX += 50;
      if (marqueeX > 0) marqueeX -= 50;
      const skew = clamp(state.scrollVelocity * -0.18, -6, 6);
      marqueeTrack.style.transform = `translate3d(${marqueeX.toFixed(3)}%, 0, 0) skewX(${skew.toFixed(2)}deg)`;
    }

    requestAnimationFrame(masterTick);
  }
  requestAnimationFrame(masterTick);

  /* ---------------- 3D PERSPECTIVE MENU ---------------- */
  const menu = $('#menu');
  const menuOpenBtn = $('#menu-open');
  const menuCloseBtn = $('#menu-close');

  function setMenu(open, restoreFocus = true) {
    if (!menu || !menuOpenBtn || !menuCloseBtn) return;
    if (open) {
      state.menuOpen = true;
      menu.hidden = false;
      menuOpenBtn.setAttribute('aria-expanded', 'true');
      if (lenis) lenis.stop();
      requestAnimationFrame(() => {
        document.body.classList.add('menu-open');
        menuCloseBtn.focus({ preventScroll: true });
      });
    } else if (state.menuOpen || !menu.hidden) {
      state.menuOpen = false;
      document.body.classList.remove('menu-open');
      menuOpenBtn.setAttribute('aria-expanded', 'false');
      if (lenis && fxEnabled && !state.lightboxOpen) lenis.start();
      setTimeout(() => {
        if (!state.menuOpen) menu.hidden = true;
      }, 360);
      if (restoreFocus) menuOpenBtn.focus({ preventScroll: true });
    }
  }
  menuOpenBtn?.addEventListener('click', () => setMenu(true));
  menuCloseBtn?.addEventListener('click', () => setMenu(false));
  menu?.addEventListener('click', e => { if (e.target === menu) setMenu(false); });

  $$('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      const id = link.getAttribute('href').slice(1);
      if (!id || !document.getElementById(id)) return;
      e.preventDefault();
      if (link.dataset.skillJump) setSkillFilter(link.dataset.skillJump);
      if (!menu.hidden) setMenu(false, false);
      scrollToTarget(id);
    });
  });

  /* ---------------- SKILLS FILTER & CONSTELLATION ---------------- */
  const skillFilters = $$('.skill-filter');
  const skillCards = $$('.skill-card');
  function setSkillFilter(category) {
    const before = skillCards.map(el => el.hidden ? null : el.getBoundingClientRect());
    skillFilters.forEach(btn => {
      const active = btn.dataset.filter === category;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    skillCards.forEach(el => {
      el.hidden = category !== 'all' && !el.dataset.category.split(' ').includes(category);
    });
    if (fxEnabled && Element.prototype.animate) {
      skillCards.forEach((el, i) => {
        if (el.hidden) return;
        const r = el.getBoundingClientRect();
        const old = before[i];
        el.getAnimations().filter(a => a.id === 'sk-flip').forEach(a => a.cancel());
        const kf = old
          ? [{ transform: `translate(${old.left - r.left}px, ${old.top - r.top}px)`, opacity: 0.72 }, { transform: 'translate(0,0)', opacity: 1 }]
          : [{ transform: 'translateY(24px) scale(0.92)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }];
        const anim = el.animate(kf, { duration: 480, delay: old ? 0 : i * 18, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
        anim.id = 'sk-flip';
      });
    }
    const skillBalance = $('#skill-balance');
    const sbLabel = $('#sb-label');
    const sbCount = $('#sb-count');
    if (skillBalance) {
      skillBalance.dataset.mode = category;
      const meta = {
        all: ['DISCIPLINE MIX', '13 TOOLS'],
        data: ['DATA ANALYTICS', '05 TOOLS'],
        web: ['DEVELOPMENT', '07 TOOLS'],
        creative: ['CREATIVE & FILM', '03 TOOLS']
      }[category] || ['DISCIPLINE MIX', '13 TOOLS'];
      if (sbLabel) sbLabel.textContent = meta[0];
      if (sbCount) sbCount.textContent = meta[1];
    }
    if (hasST) setTimeout(() => window.ScrollTrigger.refresh(), 120);
  }
  skillFilters.forEach(btn => btn.addEventListener('click', () => setSkillFilter(btn.dataset.filter)));

  /* Skills Constellation Canvas connecting related tools on hover */
  const constCanvas = $('#skills-constellation');
  const skillsStage = $('#skills-stage');
  if (constCanvas && skillsStage) {
    const cctx = constCanvas.getContext('2d');
    let hoveredSkill = null;
    function resizeConst() {
      const r = skillsStage.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 1.5);
      constCanvas.width = Math.max(1, Math.round((r.width + 32) * d));
      constCanvas.height = Math.max(1, Math.round((r.height + 32) * d));
      if (cctx) cctx.setTransform(d, 0, 0, d, 0, 0);
    }
    function drawConst() {
      if (!cctx) return;
      cctx.clearRect(0, 0, constCanvas.width, constCanvas.height);
      if (!fxEnabled || !hoveredSkill || hoveredSkill.hidden) return;
      const sr = skillsStage.getBoundingClientRect();
      const cats = hoveredSkill.dataset.category.split(' ');
      const hr = hoveredSkill.getBoundingClientRect();
      const hx = hr.left - sr.left + hr.width / 2 + 16;
      const hy = hr.top - sr.top + hr.height / 2 + 16;
      skillCards.forEach(other => {
        if (other === hoveredSkill || other.hidden) return;
        const share = other.dataset.category.split(' ').some(c => cats.includes(c));
        if (!share) return;
        const or = other.getBoundingClientRect();
        const ox = or.left - sr.left + or.width / 2 + 16;
        const oy = or.top - sr.top + or.height / 2 + 16;
        const grad = cctx.createLinearGradient(hx, hy, ox, oy);
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.62)');
        grad.addColorStop(1, 'rgba(212, 255, 58, 0.24)');
        cctx.beginPath();
        cctx.moveTo(hx, hy);
        cctx.lineTo(ox, oy);
        cctx.strokeStyle = grad;
        cctx.lineWidth = 1.3;
        cctx.stroke();
        cctx.beginPath();
        cctx.arc(ox, oy, 2.9, 0, Math.PI * 2);
        cctx.fillStyle = '#38bdf8';
        cctx.fill();
      });
    }
    skillCards.forEach(card => {
      card.addEventListener('pointerenter', () => { hoveredSkill = card; resizeConst(); drawConst(); });
      card.addEventListener('pointerleave', () => { hoveredSkill = null; drawConst(); });
    });
    window.addEventListener('resize', resizeConst, { passive: true });
    resizeConst();
  }

  /* ---------------- 3D PERSPECTIVE PROJECT CAROUSEL DECK ---------------- */
  const deck = $('#project-deck');
  const projectCards = deck ? $$('.project-card', deck) : [];
  const deckDots = $$('.carousel-indicators button');
  const deckFill = $('#deck-progress-fill');
  const deckCounter = $('#deck-counter');
  const projectStatus = $('#project-status');
  let activeProject = 0;

  function selectProject(index) {
    if (!projectCards.length) return;
    activeProject = (index + projectCards.length) % projectCards.length;
    projectCards.forEach((card, i) => {
      const rel = (i - activeProject + projectCards.length) % projectCards.length;
      const isCurrent = rel === 0;
      const isLeft = rel === projectCards.length - 1;
      const isRight = rel === 1;
      card.style.order = isLeft ? '-1' : isCurrent ? '0' : '1';
      card.classList.toggle('is-current', isCurrent);
      card.classList.toggle('is-side', !isCurrent);
      card.classList.toggle('is-left', isLeft);
      card.classList.toggle('is-right', isRight);
      card.querySelector('.project-select')?.setAttribute('aria-pressed', String(isCurrent));
    });
    deckDots.forEach((dot, i) => {
      dot.classList.toggle('active', i === activeProject);
      dot.setAttribute('aria-pressed', String(i === activeProject));
    });
    if (deckFill) deckFill.style.transform = `scaleX(${(activeProject + 1) / projectCards.length})`;
    if (deckCounter) deckCounter.textContent = `${two(activeProject + 1)} / ${two(projectCards.length)} · DRAG OR CLICK`;
    if (projectStatus) {
      projectStatus.textContent = `${projectCards[activeProject].querySelector('h3')?.textContent || 'Project'}, ${activeProject + 1} of ${projectCards.length}`;
    }
  }
  projectCards.forEach((card, i) => {
    $('.project-select', card)?.addEventListener('click', () => selectProject(i));
  });
  deckDots.forEach((dot, i) => dot.addEventListener('click', () => selectProject(i)));
  $('#previous-project')?.addEventListener('click', () => selectProject(activeProject - 1));
  $('#next-project')?.addEventListener('click', () => selectProject(activeProject + 1));

  $('#project-carousel')?.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      selectProject(activeProject + (e.key === 'ArrowRight' ? 1 : -1));
      deckDots[activeProject]?.focus({ preventScroll: true });
    }
  });
  if (deck) {
    let sx = 0, sy = 0;
    deck.addEventListener('touchstart', e => { sx = e.changedTouches[0].clientX; sy = e.changedTouches[0].clientY; }, { passive: true });
    deck.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) selectProject(activeProject + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }
  selectProject(0);

  /* ---------------- PROJECT LIGHTBOX QUICK INSPECT ---------------- */
  const lightbox = $('#lightbox');
  const lbImg = $('#lightbox-img');
  const lbKicker = $('#lightbox-kicker');
  const lbTitle = $('#lightbox-title');
  const lbDesc = $('#lightbox-desc');
  const lbLink = $('#lightbox-link');
  const lbClose = $('#lightbox-close');
  const inspectData = {
    '0': {
      kicker: '01 · PORTFOLIO / WEB',
      title: 'Personal Portfolio Website',
      desc: 'An earlier responsive portfolio showcasing Aditya’s skills, bio and projects.',
      img: 'assets/original-portfolio.webp',
      link: 'https://github.com/aditya-kanade/aditya_portfolio',
      label: 'View GitHub repository ↗'
    },
    '2': {
      kicker: '03 · WEATHER / UI CONCEPT',
      title: 'Weather App',
      desc: 'Real-time weather updates powered by the OpenWeather API, paired with the supplied UI concept.',
      img: 'assets/weather.webp',
      link: 'https://github.com/aditya-kanade/Wheather-app',
      label: 'View GitHub repository ↗'
    },
    dashboard: {
      kicker: 'DATA ANALYTICS · POWER BI SAMPLE',
      title: 'Diwali Sales Analysis Dashboard',
      desc: 'Visualizing 438K in amount, 37K profit, 5,615 quantity and 121K average order value across states, categories, payment modes and months.',
      img: 'assets/dashboard.webp',
      link: '',
      label: ''
    }
  };
  function openLightbox(key) {
    const item = inspectData[key];
    if (!item || !lightbox) return;
    state.lightboxOpen = true;
    lbImg.src = item.img;
    lbImg.alt = item.title;
    lbKicker.textContent = item.kicker;
    lbTitle.textContent = item.title;
    lbDesc.textContent = item.desc;
    if (item.link) {
      lbLink.hidden = false;
      lbLink.href = item.link;
      lbLink.textContent = item.label;
    } else {
      lbLink.hidden = true;
    }
    lightbox.hidden = false;
    document.body.classList.add('lightbox-open');
    if (lenis) lenis.stop();
    lbClose?.focus({ preventScroll: true });
  }
  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    state.lightboxOpen = false;
    lightbox.hidden = true;
    document.body.classList.remove('lightbox-open');
    if (lenis && fxEnabled && !state.menuOpen) lenis.start();
  }
  $$('[data-inspect]').forEach(btn => btn.addEventListener('click', () => openLightbox(btn.dataset.inspect)));
  lbClose?.addEventListener('click', closeLightbox);
  lightbox?.addEventListener('click', e => { if (e.target === lightbox) closeLightbox(); });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (state.lightboxOpen) { e.preventDefault(); closeLightbox(); }
      else if (state.menuOpen) { e.preventDefault(); setMenu(false); }
    }
    if (state.menuOpen && e.key === 'Tab') {
      const focusables = [menuCloseBtn, ...menuLinks].filter(Boolean);
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------------- YOUTUBE CREATOR GALLERY SLIDER ---------------- */
  const gallery = $('#thumb-gallery');
  const ytPrev = $('#yt-prev');
  const ytNext = $('#yt-next');
  const galFill = $('#gallery-progress-fill');
  function updateGalleryState() {
    if (!gallery) return;
    const max = Math.max(0, gallery.scrollWidth - gallery.clientWidth);
    if (ytPrev) ytPrev.disabled = gallery.scrollLeft < 4;
    if (ytNext) ytNext.disabled = gallery.scrollLeft >= max - 4;
    if (galFill) {
      const pct = max > 0 ? (gallery.scrollLeft / max) * 212 : 0;
      galFill.style.transform = `translateX(${pct.toFixed(1)}%)`;
    }
  }
  if (gallery) {
    const slide = dir => {
      const card = $('.video-card', gallery);
      const step = (card ? card.offsetWidth : 320) + 17;
      gallery.scrollBy({ left: dir * step, behavior: fxEnabled ? 'smooth' : 'auto' });
    };
    ytPrev?.addEventListener('click', () => slide(-1));
    ytNext?.addEventListener('click', () => slide(1));
    gallery.addEventListener('scroll', updateGalleryState, { passive: true });
    window.addEventListener('resize', updateGalleryState, { passive: true });
    updateGalleryState();
  }

  /* ---------------- COPY EMAIL ---------------- */
  const copyBtn = $('#copy-email');
  let copyTimer;
  copyBtn?.addEventListener('click', async () => {
    const email = 'adityakanade42@gmail.com';
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(email);
        ok = true;
      }
    } catch (_) {}
    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = email; ta.readOnly = true; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.append(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (_) {}
      ta.remove();
    }
    copyBtn.textContent = ok ? 'Copied ✓' : 'Select email';
    const st = $('#copy-status');
    if (st) st.textContent = ok ? 'Email copied to clipboard.' : 'Copy unavailable. Select manually.';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copyBtn.textContent = 'Copy email'; }, 2200);
  });

  /* ---------------- GLSL IMAGE DISTORTION ENGINE ---------------- */
  function initGLSLImageDistortion() {
    const mediaEls = $$('.glsl-media');
    if (!mediaEls.length) return;
    const isHTTP = /^https?:$/i.test(location.protocol);

    // Fallback SVG liquid shader animation (works seamlessly on file:// too!)
    const disp = $('#liquid-disp');
    const turb = $('#liquid-turb');
    let svgRaf = 0, svgTarget = 0, svgScale = 0, svgTime = 0;

    function tickSvgLiquid() {
      svgScale = lerp(svgScale, svgTarget, 0.12);
      svgTime += 0.018;
      if (disp) disp.setAttribute('scale', svgScale.toFixed(2));
      if (turb) {
        const bx = (0.014 + Math.sin(svgTime) * 0.004).toFixed(4);
        const by = (0.036 + Math.cos(svgTime * 1.2) * 0.008).toFixed(4);
        turb.setAttribute('baseFrequency', `${bx} ${by}`);
      }
      if (Math.abs(svgScale - svgTarget) > 0.15 || svgTarget > 0.2) {
        svgRaf = requestAnimationFrame(tickSvgLiquid);
      } else {
        svgRaf = 0;
        if (disp) disp.setAttribute('scale', '0');
      }
    }

    function attachSvgFallback(el) {
      el.classList.add('svg-liquid');
      el.addEventListener('pointerenter', () => {
        if (!fxEnabled) return;
        svgTarget = 22;
        if (!svgRaf) svgRaf = requestAnimationFrame(tickSvgLiquid);
      });
      el.addEventListener('pointerleave', () => {
        svgTarget = 0;
        if (!svgRaf) svgRaf = requestAnimationFrame(tickSvgLiquid);
      });
    }

    if (!hasTHREE || !isHTTP) {
      mediaEls.forEach(attachSvgFallback);
      return;
    }

    const THREE = window.THREE;
    const loader = new THREE.TextureLoader();

    const vertSrc = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;
    const fragSrc = `
      uniform sampler2D uTex;
      uniform float uTime;
      uniform float uHover;
      uniform vec2 uMouse;
      varying vec2 vUv;
      void main() {
        vec2 uv = vUv;
        float dist = distance(uv, uMouse);
        float ripple = sin(dist * 24.0 - uTime * 5.2) * exp(-dist * 3.8) * 0.035 * uHover;
        vec2 dir = normalize(uv - uMouse + 0.0001);
        vec2 wave = vec2(
          sin(uv.y * 14.0 + uTime * 2.6) * 0.008,
          cos(uv.x * 14.0 - uTime * 2.2) * 0.008
        ) * uHover;
        vec2 dUv = clamp(uv + dir * ripple + wave, 0.002, 0.998);
        float rgbShift = (0.012 * uHover) + abs(ripple) * 0.55;
        float r = texture2D(uTex, clamp(dUv + vec2(rgbShift, 0.0), 0.0, 1.0)).r;
        float g = texture2D(uTex, dUv).g;
        float b = texture2D(uTex, clamp(dUv - vec2(rgbShift, 0.0), 0.0, 1.0)).b;
        gl_FragColor = vec4(r, g, b, 1.0);
      }
    `;

    mediaEls.forEach(el => {
      const src = el.dataset.glslSrc;
      if (!src) return;
      loader.load(
        src,
        tex => {
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          const canvas = document.createElement('canvas');
          canvas.className = 'glsl-canvas';
          el.appendChild(canvas);

          let renderer;
          try {
            renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: false, powerPreference: 'low-power' });
          } catch (_) {
            canvas.remove();
            attachSvgFallback(el);
            return;
          }
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
          const scene = new THREE.Scene();
          const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
          const mat = new THREE.ShaderMaterial({
            uniforms: {
              uTex: { value: tex },
              uTime: { value: 0 },
              uHover: { value: 0 },
              uMouse: { value: new THREE.Vector2(0.5, 0.5) }
            },
            vertexShader: vertSrc,
            fragmentShader: fragSrc
          });
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
          scene.add(mesh);
          el.classList.add('glsl-ready');

          let hoverTarget = 0, hoverVal = 0, activeRaf = 0;
          function renderPlane(t) {
            hoverVal = lerp(hoverVal, hoverTarget, 0.09);
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) {
              if (canvas.width !== Math.round(r.width * renderer.getPixelRatio()) ||
                  canvas.height !== Math.round(r.height * renderer.getPixelRatio())) {
                renderer.setSize(r.width, r.height, false);
              }
            }
            mat.uniforms.uTime.value = t * 0.001;
            mat.uniforms.uHover.value = hoverVal;
            renderer.render(scene, camera);
            if (hoverVal > 0.005 || hoverTarget > 0) {
              activeRaf = requestAnimationFrame(renderPlane);
            } else {
              activeRaf = 0;
              el.classList.remove('is-hovering');
            }
          }
          el.addEventListener('pointerenter', () => {
            if (!fxEnabled) return;
            hoverTarget = 1;
            el.classList.add('is-hovering');
            if (!activeRaf) activeRaf = requestAnimationFrame(renderPlane);
          });
          el.addEventListener('pointermove', e => {
            if (!fxEnabled) return;
            const r = el.getBoundingClientRect();
            mat.uniforms.uMouse.value.set(
              clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1),
              clamp(1 - (e.clientY - r.top) / Math.max(1, r.height), 0, 1)
            );
          });
          el.addEventListener('pointerleave', () => { hoverTarget = 0; });
        },
        undefined,
        () => attachSvgFallback(el)
      );
    });
  }

  /* ---------------- INTERACTIVE PARTICLE LAB (AK / WAVE / GALAXY / PLAY) ---------------- */
  function initParticleLab() {
    const canvas = $('#particle-lab-canvas');
    const dockEl = $('#core-3d-dock');
    const modeBtns = $$('[data-lab-mode]');
    const statusEl = $('#lab-status');
    const gameHud = $('#lab-game-hud');
    const scoreEl = $('#lab-score');
    const timerEl = $('#lab-timer');
    const gameoverEl = $('#lab-gameover');
    const finalScoreEl = $('#lab-final-score');
    const bestScoreEl = $('#lab-best-score');
    const replayBtn = $('#lab-replay');
    if (!canvas || !dockEl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W = 400, H = 400;
    function resize() {
      const r = dockEl.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(180, r.width);
      H = Math.max(180, r.height);
      canvas.width = Math.round(W * d);
      canvas.height = Math.round(H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      if (mode === 'ak') sampleAKTargets();
    }

    const COUNT = window.innerWidth < 700 ? 420 : 680;
    const particles = Array.from({ length: COUNT }, (_, i) => ({
      x: Math.random() * 400,
      y: Math.random() * 400,
      tx: 200,
      ty: 200,
      vx: 0,
      vy: 0,
      z: (Math.random() - 0.5) * 2,
      r: 1.2 + Math.random() * 1.9,
      gold: i % 3 === 0 || i % 5 === 0,
      phase: Math.random() * Math.PI * 2
    }));

    const ripples = [];
    let mode = 'ak';
    let mx = -999, my = -999, inside = false;
    let t = 0;

    // Sample crisp AK monogram coordinates offscreen so particles assemble into Aditya's logo!
    function sampleAKTargets() {
      const off = document.createElement('canvas');
      off.width = Math.round(W);
      off.height = Math.round(H);
      const octx = off.getContext('2d');
      if (!octx) return;
      octx.clearRect(0, 0, off.width, off.height);
      octx.fillStyle = '#fff';
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      const fSize = Math.round(Math.min(W, H) * 0.40);
      octx.font = `700 ${fSize}px 'Switzer', Headline, sans-serif`;
      octx.fillText('AK', W * 0.5, H * 0.51);
      // Outer subtle ring
      octx.strokeStyle = '#fff';
      octx.lineWidth = Math.max(3, W * 0.014);
      octx.beginPath();
      octx.arc(W * 0.5, H * 0.5, Math.min(W, H) * 0.36, 0, Math.PI * 2);
      octx.stroke();

      const data = octx.getImageData(0, 0, off.width, off.height).data;
      const pts = [];
      const step = Math.max(4, Math.round(W / 68));
      for (let y = 0; y < off.height; y += step) {
        for (let x = 0; x < off.width; x += step) {
          if (data[(y * off.width + x) * 4 + 3] > 140) pts.push([x, y]);
        }
      }
      if (!pts.length) return;
      for (let i = 0; i < COUNT; i++) {
        const p = pts[i % pts.length];
        particles[i].tx = p[0] + (Math.random() - 0.5) * 3;
        particles[i].ty = p[1] + (Math.random() - 0.5) * 3;
      }
    }

    // Mini-game state ("Catch the Gold Orbs · Avoid Red")
    let score = 0, timeLeft = 15, gameActive = false, gameTimerId = null, spawnTimer = 0;
    let bestScore = 0;
    try { bestScore = Number(localStorage.getItem('ak-orb-best') || 0); } catch (_) {}
    const orbs = [];
    const pops = [];

    function stopGame() {
      gameActive = false;
      clearInterval(gameTimerId);
      gameTimerId = null;
      orbs.length = 0;
    }
    function startGame() {
      stopGame();
      score = 0;
      timeLeft = 15;
      gameActive = true;
      orbs.length = 0;
      pops.length = 0;
      if (gameoverEl) gameoverEl.hidden = true;
      if (gameHud) gameHud.hidden = false;
      if (scoreEl) scoreEl.textContent = '0';
      if (timerEl) timerEl.textContent = '15s';
      if (statusEl) statusEl.textContent = 'CLICK GOLD ORBS · AVOID RED';
      spawnOrb(); spawnOrb();
      gameTimerId = setInterval(() => {
        timeLeft -= 1;
        if (timerEl) timerEl.textContent = `${Math.max(0, timeLeft)}s`;
        if (timeLeft <= 0) {
          stopGame();
          if (score > bestScore) {
            bestScore = score;
            try { localStorage.setItem('ak-orb-best', String(bestScore)); } catch (_) {}
          }
          if (finalScoreEl) finalScoreEl.textContent = String(score);
          if (bestScoreEl) bestScoreEl.textContent = `BEST ${bestScore}`;
          if (gameoverEl) gameoverEl.hidden = false;
          snd.morph();
        }
      }, 1000);
    }
    function spawnOrb() {
      const bad = Math.random() < 0.24;
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * (Math.min(W, H) * 0.30);
      orbs.push({
        x: W * 0.5 + Math.cos(angle) * dist,
        y: H * 0.5 + Math.sin(angle) * dist,
        vx: (Math.random() - 0.5) * 1.4,
        vy: (Math.random() - 0.5) * 1.4,
        r: bad ? 14 : 16 + Math.random() * 6,
        bad,
        life: bad ? 2.4 : 2.1,
        maxLife: bad ? 2.4 : 2.1
      });
    }

    function setMode(next) {
      mode = next;
      modeBtns.forEach(b => {
        const act = b.dataset.labMode === next;
        b.classList.toggle('active', act);
        b.setAttribute('aria-pressed', String(act));
      });
      if (next !== 'game') {
        stopGame();
        if (gameoverEl) gameoverEl.hidden = true;
        if (gameHud) gameHud.hidden = true;
        if (statusEl) {
          statusEl.textContent = next === 'ak'
            ? 'MOVE TO RIPPLE · CLICK TO BURST'
            : next === 'wave'
              ? 'DRAG ACROSS DATA WAVE'
              : 'SPIRAL GALAXY · CLICK TO PULSE';
        }
        if (next === 'ak') sampleAKTargets();
        // Gentle scatter burst on morph
        particles.forEach(p => {
          const a = Math.random() * Math.PI * 2;
          p.vx += Math.cos(a) * 4;
          p.vy += Math.sin(a) * 4;
        });
      } else {
        startGame();
      }
      snd.morph();
    }
    modeBtns.forEach(btn => btn.addEventListener('click', () => setMode(btn.dataset.labMode)));
    replayBtn?.addEventListener('click', e => { e.stopPropagation(); startGame(); });

    dockEl.addEventListener('pointermove', e => {
      const r = dockEl.getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
      inside = true;
    }, { passive: true });
    dockEl.addEventListener('pointerleave', () => { inside = false; mx = -999; my = -999; });
    dockEl.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      const r = dockEl.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;

      if (mode === 'game' && gameActive) {
        let hit = false;
        for (let i = orbs.length - 1; i >= 0; i--) {
          const o = orbs[i];
          if (Math.hypot(px - o.x, py - o.y) <= o.r + 12) {
            hit = true;
            if (o.bad) {
              score = Math.max(0, score - 2);
              pops.push({ x: o.x, y: o.y, text: '-2', color: '#ff5f6d', life: 1 });
              playTone(160, 0.14, 0.04, 'sawtooth', 90);
            } else {
              score += 1;
              pops.push({ x: o.x, y: o.y, text: '+1', color: '#d4ff3a', life: 1 });
              playTone(540 + Math.min(score, 12) * 35, 0.08, 0.03, 'triangle', 860);
            }
            if (scoreEl) scoreEl.textContent = String(score);
            ripples.push({ x: o.x, y: o.y, r: 6, life: 1, color: o.bad ? '#ff6b4a' : '#d4ff3a' });
            orbs.splice(i, 1);
            spawnOrb();
            break;
          }
        }
        if (!hit) ripples.push({ x: px, y: py, r: 4, life: 0.7, color: '#9be6c6' });
        return;
      }

      // Shockwave burst in AK / Wave / Galaxy modes!
      ripples.push({ x: px, y: py, r: 6, life: 1, color: '#d4ff3a' });
      particles.forEach(p => {
        const dx = p.x - px, dy = p.y - py;
        const d = Math.hypot(dx, dy) + 1;
        if (d < 190) {
          const f = (1 - d / 190) * 14;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
      });
      snd.click();
    });

    resize();
    document.fonts?.ready.then(() => { if (mode === 'ak') sampleAKTargets(); });
    window.addEventListener('resize', resize, { passive: true });

    function draw() {
      requestAnimationFrame(draw);
      if (document.hidden) return;
      t += fxEnabled ? 0.018 : 0.004;
      ctx.clearRect(0, 0, W, H);

      // Clip softly inside circular stage
      ctx.save();
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.5, Math.min(W, H) * 0.495, 0, Math.PI * 2);
      ctx.clip();

      if (mode === 'game') {
        // Gentle background ambient stars during game
        for (let i = 0; i < 60; i++) {
          const p = particles[i];
          const sx = (p.phase * 97 + t * 8 * (i % 2 ? 1 : -1)) % W;
          const sy = ((p.phase * 173 + i * 19) % H);
          ctx.fillStyle = 'rgba(111,155,255,0.22)';
          ctx.fillRect((sx + W) % W, sy, 1.5, 1.5);
        }
        if (gameActive) {
          spawnTimer += 0.016;
          if (spawnTimer > 0.85 && orbs.length < 5) { spawnTimer = 0; spawnOrb(); }
          for (let i = orbs.length - 1; i >= 0; i--) {
            const o = orbs[i];
            o.x += o.vx; o.y += o.vy;
            o.life -= 0.016;
            const dC = Math.hypot(o.x - W * 0.5, o.y - H * 0.5);
            if (dC > Math.min(W, H) * 0.40) { o.vx *= -1; o.vy *= -1; }
            if (o.life <= 0) { orbs.splice(i, 1); continue; }
            const alpha = clamp(o.life / 0.45, 0, 1);
            const grad = ctx.createRadialGradient(o.x, o.y, 2, o.x, o.y, o.r * 1.45);
            if (o.bad) {
              grad.addColorStop(0, `rgba(255,110,125,${alpha})`);
              grad.addColorStop(0.6, `rgba(255,55,80,${(alpha * 0.45).toFixed(2)})`);
              grad.addColorStop(1, 'rgba(255,55,80,0)');
            } else {
              grad.addColorStop(0, `rgba(255,240,175,${alpha})`);
              grad.addColorStop(0.55, `rgba(255,208,71,${(alpha * 0.65).toFixed(2)})`);
              grad.addColorStop(1, 'rgba(255,208,71,0)');
            }
            ctx.fillStyle = grad;
            ctx.beginPath(); ctx.arc(o.x, o.y, o.r * 1.45, 0, Math.PI * 2); ctx.fill();
            // Shrinking life arc
            ctx.strokeStyle = o.bad ? 'rgba(255,110,125,0.7)' : 'rgba(255,208,71,0.75)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(o.x, o.y, o.r + 3, -Math.PI / 2, -Math.PI / 2 + (o.life / o.maxLife) * Math.PI * 2);
            ctx.stroke();
          }
        }
        // Floating score pops
        ctx.font = '700 15px Mono, monospace';
        ctx.textAlign = 'center';
        for (let i = pops.length - 1; i >= 0; i--) {
          const pp = pops[i];
          pp.y -= 1.2; pp.life -= 0.035;
          if (pp.life <= 0) { pops.splice(i, 1); continue; }
          ctx.globalAlpha = pp.life;
          ctx.fillStyle = pp.color;
          ctx.fillText(pp.text, pp.x, pp.y);
        }
        ctx.globalAlpha = 1;
      } else {
        // AK / Wave / Galaxy living 3D particles
        const cx = W * 0.5, cy = H * 0.5, R = Math.min(W, H) * 0.40;
        for (let i = 0; i < COUNT; i++) {
          const p = particles[i];
          let targetX = p.tx, targetY = p.ty;
          if (mode === 'wave') {
            const cols = 30;
            const row = Math.floor(i / cols);
            const col = i % cols;
            const u = col / (cols - 1) - 0.5;
            const v = row / Math.ceil(COUNT / cols) - 0.5;
            const dist = Math.hypot(u, v);
            const zWave = Math.sin(u * 9 + t * 2.2) * Math.cos(v * 7 - t * 1.6) * 26 * (1 - dist * 0.8);
            targetX = cx + u * W * 0.78;
            targetY = cy + v * H * 0.52 + zWave;
          } else if (mode === 'galaxy') {
            const arm = i % 3;
            const norm = i / COUNT;
            const rad = norm * R;
            const ang = norm * 8.5 + arm * ((Math.PI * 2) / 3) + t * 0.35 + state.snmx * 0.8;
            const tilt = 0.56 + state.snmy * 0.2;
            targetX = cx + Math.cos(ang) * rad;
            targetY = cy + Math.sin(ang) * rad * tilt + Math.sin(p.phase + t) * 4;
          } else {
            // Subtle breathing drift in AK mode
            targetX += Math.sin(t + p.phase) * 1.4;
            targetY += Math.cos(t * 1.1 + p.phase) * 1.4;
          }

          p.vx += (targetX - p.x) * 0.06;
          p.vy += (targetY - p.y) * 0.06;
          if (inside) {
            const dx = p.x - mx, dy = p.y - my;
            const d = Math.hypot(dx, dy) + 0.1;
            if (d < 85) {
              const force = (1 - d / 85) * 2.8;
              p.vx += (dx / d) * force;
              p.vy += (dy / d) * force;
            }
          }
          p.vx *= 0.84;
          p.vy *= 0.84;
          p.x += p.vx;
          p.y += p.vy;

          const speed = Math.hypot(p.vx, p.vy);
          ctx.fillStyle = p.gold
            ? `rgba(212, 255, 58, ${clamp(0.58 + speed * 0.08, 0.45, 1).toFixed(2)})`
            : `rgba(56, 189, 248, ${clamp(0.50 + speed * 0.08, 0.36, 0.95).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r + Math.min(speed * 0.12, 1.4), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Expanding shockwave ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rg = ripples[i];
        rg.r += 4.2;
        rg.life -= 0.04;
        if (rg.life <= 0) { ripples.splice(i, 1); continue; }
        ctx.globalAlpha = rg.life * 0.7;
        ctx.strokeStyle = rg.color || '#d4ff3a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }
    requestAnimationFrame(draw);
  }

  function initWebGLStage() {
    // Calm, readable GLSL fluid aurora + soft starfield ONLY (no clutter behind text!)
    initParticleLab();
    const canvas = $('#webgl-bg');
    if (!canvas || !hasTHREE) return;
    const THREE = window.THREE;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (_) { return; }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setSize(window.innerWidth, window.innerHeight);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 120);
    camera.position.set(0, 0, 12);

    // 1. Calm Full-Viewport GLSL Fluid Aurora Backdrop Shader
    const bgGeo = new THREE.PlaneGeometry(2, 2);
    const bgMat = new THREE.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uTime: { value: 0 },
        uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uScroll: { value: 0 },
        uVel: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.9999, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec2 uRes;
        uniform vec2 uMouse;
        uniform float uScroll;
        uniform float uVel;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = rot * p * 2.04 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }
        void main() {
          vec2 uv = gl_FragCoord.xy / uRes.xy;
          vec2 p = uv * 2.0 - 1.0;
          p.x *= uRes.x / max(1.0, uRes.y);

          float t = uTime * 0.12;
          vec2 m = (uMouse * 2.0 - 1.0) * 0.35;
          vec2 q = vec2(
            fbm(p * 1.1 + vec2(t, uScroll * 1.4) + m * 0.3),
            fbm(p * 1.1 + vec2(-t * 0.7, 4.2 - uScroll * 0.9))
          );
          float f = fbm(p * 1.25 + q * 1.55 + vec2(0.0, t * 0.55));

          vec3 colDeep = vec3(0.020, 0.044, 0.052);
          vec3 colNavy = vec3(0.036, 0.095, 0.125);
          vec3 colBlue = vec3(0.14, 0.48, 0.68);
          vec3 colGold = vec3(0.76, 0.96, 0.22);

          vec3 col = mix(colDeep, colNavy, smoothstep(0.20, 0.84, f));
          float vein = pow(smoothstep(0.54, 0.94, f), 2.8);
          col += colBlue * vein * 0.28;

          float mDist = length(p - vec2(m.x * 1.6, m.y));
          float goldBand = smoothstep(0.66, 0.96, sin(f * 5.4 + uScroll * 3.8 + t * 1.6) * 0.5 + 0.5);
          col += colGold * goldBand * exp(-mDist * 1.15) * (0.05 + abs(uVel) * 0.0025);

          float vig = 1.0 - smoothstep(0.42, 1.62, length(p * vec2(0.75, 0.92)));
          col *= mix(0.60, 1.10, vig);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const bgMesh = new THREE.Mesh(bgGeo, bgMat);
    bgMesh.frustumCulled = false;
    bgMesh.renderOrder = -10;
    scene.add(bgMesh);

    // 2. Serene Twinkling Bokeh Starfield (low contrast so every paragraph is crystal clear!)
    const P_COUNT = window.innerWidth < 700 ? 520 : 1050;
    const pPos = new Float32Array(P_COUNT * 3);
    const pColor = new Float32Array(P_COUNT * 3);
    const pSize = new Float32Array(P_COUNT);
    const goldC = new THREE.Color(0xd4ff3a);
    const blueC = new THREE.Color(0x38bdf8);
    const whiteC = new THREE.Color(0xf3efe6);

    for (let i = 0; i < P_COUNT; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 34;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 24;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 24 - 4;
      const pick = Math.random();
      const c = pick < 0.20 ? goldC : pick < 0.72 ? blueC : whiteC;
      pColor[i * 3] = c.r;
      pColor[i * 3 + 1] = c.g;
      pColor[i * 3 + 2] = c.b;
      pSize[i] = 1.2 + Math.random() * 3.0;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('aColor', new THREE.BufferAttribute(pColor, 3));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));

    const pMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uRatio: { value: Math.min(window.devicePixelRatio || 1, 1.6) },
        uBoost: { value: 0 }
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uTime;
        uniform float uRatio;
        uniform float uBoost;
        void main() {
          vColor = aColor;
          vec3 pos = position;
          pos.y += sin(uTime * 0.38 + pos.x * 0.28) * 0.24;
          pos.x += cos(uTime * 0.26 + pos.z * 0.22) * 0.16;
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          float dist = max(3.0, -mv.z);
          gl_PointSize = (aSize + uBoost * 1.1) * uRatio * (9.5 / dist);
          vAlpha = smoothstep(28.0, 8.0, dist) * 0.44;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          if (d > 0.5) discard;
          float glow = pow(1.0 - d * 2.0, 2.4);
          gl_FragColor = vec4(vColor, glow * vAlpha);
        }
      `
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    window.addEventListener('resize', () => {
      const w = window.innerWidth, h = window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      bgMat.uniforms.uRes.value.set(w, h);
    }, { passive: true });

    let t = 0;
    function render() {
      requestAnimationFrame(render);
      if (document.hidden) return;
      t += fxEnabled ? 0.016 : 0.002;
      const p = state.scrollProgress;
      const vel = Math.min(Math.abs(state.scrollVelocity), 30);

      bgMat.uniforms.uTime.value = t;
      bgMat.uniforms.uMouse.value.set(state.snmx * 0.5 + 0.5, 0.5 - state.snmy * 0.5);
      bgMat.uniforms.uScroll.value = p;
      bgMat.uniforms.uVel.value = state.scrollVelocity;

      pMat.uniforms.uTime.value = t;
      pMat.uniforms.uBoost.value = lerp(pMat.uniforms.uBoost.value, vel * 0.08, 0.1);

      particles.rotation.y = t * 0.018 + state.snmx * 0.06;
      particles.rotation.x = state.snmy * 0.04;
      camera.position.z = lerp(camera.position.z, 12 - vel * 0.05, 0.08);
      camera.lookAt(0, 0, -4);

      renderer.render(scene, camera);
    }
    requestAnimationFrame(render);
  }

  /* ---------------- 2D CANVAS: CURSOR RIBBON TRAIL & CLICK SPARKS ---------------- */
  function initFXCanvas() {
    const canvas = $('#fx-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = window.innerWidth, h = window.innerHeight;
    function resize() {
      const d = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const trail = [];
    const MAX_TRAIL = 22;
    const sparks = [];
    const rings = [];

    if (finePointer) {
      window.addEventListener('pointermove', e => {
        if (!fxEnabled) return;
        trail.push({ x: e.clientX, y: e.clientY, life: 1 });
        if (trail.length > MAX_TRAIL) trail.shift();
      }, { passive: true });
    }
    window.addEventListener('pointerdown', e => {
      if (!fxEnabled) return;
      rings.push({ x: e.clientX, y: e.clientY, r: 4, life: 1 });
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
        const sp = 1.6 + Math.random() * 3.4;
        sparks.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 1,
          color: i % 2 === 0 ? '#38bdf8' : '#d4ff3a'
        });
      }
    }, { passive: true });

    function loop() {
      requestAnimationFrame(loop);
      if (document.hidden) return;
      ctx.clearRect(0, 0, w, h);
      if (!fxEnabled) return;

      // Tapered cursor ribbon
      for (let i = 1; i < trail.length; i++) {
        const p0 = trail[i - 1], p1 = trail[i];
        const ratio = i / trail.length;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.strokeStyle = i > trail.length * 0.55
          ? `rgba(56, 189, 248, ${(ratio * 0.38 * p1.life).toFixed(3)})`
          : `rgba(212, 255, 58, ${(ratio * 0.26 * p1.life).toFixed(3)})`;
        ctx.lineWidth = ratio * 3.2;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life -= 0.055;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }

      // Click shockwave rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.r += 3.2;
        rg.life -= 0.045;
        if (rg.life <= 0) { rings.splice(i, 1); continue; }
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(212, 255, 58, ${(rg.life * 0.52).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.94;
        s.vy *= 0.94;
        s.life -= 0.042;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = s.life;
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(loop);
  }

  /* ---------------- HERO INTERACTIVE HARMONIC DATA WAVE CANVAS ---------------- */
  function initHeroWave() {
    const canvas = $('#hero-wave-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cw = 1, ch = 1;
    function resize() {
      const r = canvas.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 1.5);
      cw = Math.max(1, r.width);
      ch = Math.max(1, r.height);
      canvas.width = Math.round(cw * d);
      canvas.height = Math.round(ch * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    let t = 0;
    function draw() {
      requestAnimationFrame(draw);
      if (document.hidden || !fxEnabled || state.scrollY > window.innerHeight * 2.2) return;
      t += 0.012 + Math.abs(state.scrollVelocity) * 0.0005;
      ctx.clearRect(0, 0, cw, ch);
      const amp = 1 + Math.abs(state.snmy) * 0.45 + Math.min(Math.abs(state.scrollVelocity) * 0.03, 0.8);
      for (let i = 0; i < 16; i++) {
        ctx.beginPath();
        for (let j = 0; j <= 84; j++) {
          const u = j / 84;
          const env = Math.sin(u * Math.PI);
          const y = ch * (0.64 + 0.16 * Math.sin(u * 5.2 - t + i * 0.14) * amp * env)
                  + Math.cos(u * 10.5 + t * 1.3 + i * 0.3 + state.snmx * 2.2) * 14 * env
                  + i * 1.4;
          const x = u * cw;
          if (j === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = i % 5 === 0
          ? 'rgba(56, 189, 248, 0.34)'
          : i % 3 === 0
            ? 'rgba(212, 255, 58, 0.22)'
            : 'rgba(243, 239, 230, 0.08)';
        ctx.lineWidth = i % 5 === 0 ? 1.4 : 0.9;
        ctx.stroke();
      }
    }
    requestAnimationFrame(draw);
  }

  /* ---------------- GSAP + SCROLLTRIGGER CHOREOGRAPHY ---------------- */
  function playHeroIntro() {
    if (!hasGSAP || !fxEnabled) return;
    const gsap = window.gsap;
    const tl = gsap.timeline({ defaults: { ease: 'expo.out', overwrite: 'auto' } });
    // Smooth, crisp per-line entrance with gentle settle (no chaotic letter scatter!)
    tl.fromTo('.name .line-inner',
        { yPercent: 108, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.88, stagger: 0.10, ease: 'back.out(1.28)', clearProps: 'transform,opacity' },
        0
      )
      .fromTo('.hero-stagger',
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.82, stagger: 0.08, clearProps: 'transform,opacity' },
        0.16
      )
      .fromTo('.hero-portrait-mask',
        { scale: 1.07, y: 20 },
        { scale: 1, y: 0, duration: 1.25, ease: 'power3.out', clearProps: 'transform' },
        0.04
      )
      .fromTo('.hero-rail a',
        { y: 20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.7, stagger: 0.08, clearProps: 'transform,opacity' },
        0.34
      );
  }

  function initScrollChoreography() {
    if (!hasGSAP || !hasST || !fxEnabled) return;
    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;

    // Hero scrub parallax ONLY (never fades opacity so portrait & headline NEVER vanish!)
    gsap.fromTo('.name .line:nth-child(1)',
      { x: 0 },
      { x: -38, ease: 'none', scrollTrigger: { trigger: '#home', start: 'top top', end: 'bottom top', scrub: 0.7 } }
    );
    gsap.fromTo('.name .line:nth-child(2)',
      { x: 0 },
      { x: 30, ease: 'none', scrollTrigger: { trigger: '#home', start: 'top top', end: 'bottom top', scrub: 0.7 } }
    );
    gsap.fromTo('.name .line:nth-child(3)',
      { x: 0 },
      { x: -24, ease: 'none', scrollTrigger: { trigger: '#home', start: 'top top', end: 'bottom top', scrub: 0.7 } }
    );
    // Gentle arc & aura drift behind portrait while keeping #hero-art 100% visible!
    gsap.fromTo('.hero-portrait-arc',
      { y: 0, rotation: 0 },
      { y: 54, rotation: 24, ease: 'none', scrollTrigger: { trigger: '#home', start: 'top top', end: 'bottom top', scrub: 0.8 } }
    );
    gsap.fromTo('.hero-portrait-aura',
      { y: 0, scale: 1 },
      { y: 40, scale: 1.08, ease: 'none', scrollTrigger: { trigger: '#home', start: 'top top', end: 'bottom top', scrub: 0.8 } }
    );

    // Subtle bouncy elastic glide on accent words in headings
    $$('.reveal-title .accent-word').forEach(el => {
      gsap.fromTo(el,
        { y: 12 },
        {
          y: -10, ease: 'none',
          scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 1.0 }
        }
      );
    });
    // Gentle drift on subtle margin geometric graphics
    $$('.deco-shape').forEach((el, i) => {
      gsap.fromTo(el,
        { y: -24, rotation: i % 2 === 0 ? -12 : 12 },
        {
          y: 32, rotation: i % 2 === 0 ? 18 : -18, ease: 'none',
          scrollTrigger: { trigger: el.closest('.chapter'), start: 'top bottom', end: 'bottom top', scrub: 1.1 }
        }
      );
    });

    // Section title & copy bouncy reveals (high start threshold + clearProps so nothing stays stuck hidden)
    $$('.reveal-title').forEach(el => {
      gsap.fromTo(el,
        { y: 38, scale: 0.94, opacity: 0.18 },
        {
          y: 0, scale: 1, opacity: 1, duration: 0.92, ease: 'back.out(1.65)', clearProps: 'transform,opacity',
          scrollTrigger: { trigger: el, start: 'top 94%', once: true }
        }
      );
    });
    $$('.reveal-copy').forEach(el => {
      gsap.fromTo(el,
        { y: 22, opacity: 0.15 },
        {
          y: 0, opacity: 1, duration: 0.75, ease: 'power3.out', clearProps: 'transform,opacity',
          scrollTrigger: { trigger: el, start: 'top 94%', once: true }
        }
      );
    });

    // Staggered skill tiles 3D flip-in
    gsap.fromTo('.skill-card',
      { y: 28, rotateX: -14, opacity: 0.2, scale: 0.95 },
      {
        y: 0, rotateX: 0, opacity: 1, scale: 1,
        duration: 0.68, stagger: { each: 0.035, from: 'start' }, ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: '#skill-grid', start: 'top 92%', once: true }
      }
    );

    // Projects carousel entrance + scroll-driven 3D depth glide
    gsap.fromTo('#project-carousel',
      { y: 36, opacity: 0.2 },
      {
        y: 0, opacity: 1, duration: 0.82, ease: 'power3.out', clearProps: 'transform,opacity',
        scrollTrigger: { trigger: '#projects', start: 'top 90%', once: true }
      }
    );
    if (!state.isMobile) {
      gsap.fromTo('#project-deck',
        { rotateX: 5, y: 20 },
        {
          rotateX: -3, y: -14, ease: 'none',
          scrollTrigger: { trigger: '#projects', start: 'top bottom', end: 'bottom top', scrub: 0.9 }
        }
      );
    }

    // Diwali Sales KPI Counter scrub/trigger
    $$('.kpi strong[data-count]').forEach(el => {
      const target = Number(el.dataset.count || 0);
      const suffix = el.dataset.suffix || '';
      const useComma = el.dataset.comma === 'true';
      const obj = { val: 0 };
      ScrollTrigger.create({
        trigger: '#analytics-spotlight',
        start: 'top 92%',
        once: true,
        onEnter: () => {
          gsap.to(obj, {
            val: target,
            duration: 1.5,
            ease: 'power3.out',
            onUpdate: () => {
              const v = Math.round(obj.val);
              el.textContent = (useComma ? v.toLocaleString('en-IN') : String(v)) + suffix;
            }
          });
        }
      });
    });

    // Creator video cards
    gsap.fromTo('.video-card',
      { y: 32, opacity: 0.2 },
      {
        y: 0, opacity: 1, duration: 0.72, stagger: 0.07, ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: '#thumb-gallery', start: 'top 92%', once: true }
      }
    );

    // Experience panels & steps
    gsap.fromTo('.role-panel, .tools-panel',
      { y: 32, opacity: 0.2 },
      {
        y: 0, opacity: 1, duration: 0.8, stagger: 0.12, ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: '.experience-layout', start: 'top 92%', once: true }
      }
    );
    gsap.fromTo('.resp-item',
      { x: -18, opacity: 0.2 },
      {
        x: 0, opacity: 1, duration: 0.62, stagger: 0.08, ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: '.responsibilities', start: 'top 94%', once: true }
      }
    );

    // Animated Yellow Hoodie Editorial Feature in About section (ALWAYS visible, never stuck clipped/hidden!)
    gsap.fromTo('#hoodie-feature',
      { y: 36, scale: 0.96 },
      {
        y: 0, scale: 1,
        duration: 0.95,
        ease: 'expo.out',
        clearProps: 'transform',
        scrollTrigger: { trigger: '#about', start: 'top 94%', once: true }
      }
    );
    gsap.fromTo('#hoodie-img',
      { yPercent: -5, scale: 1.12 },
      {
        yPercent: 5, scale: 1.06, ease: 'none',
        scrollTrigger: { trigger: '#about', start: 'top bottom', end: 'bottom top', scrub: 0.75 }
      }
    );

    // Education & certs
    gsap.fromTo('.edu-item, .certifications',
      { x: 26, opacity: 0.2 },
      {
        x: 0, opacity: 1, duration: 0.68, stagger: 0.08, ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: '.education', start: 'top 94%', once: true }
      }
    );

    // Contact CTA finale
    gsap.fromTo('.contact-intro, .contact-email, .social-links',
      { y: 24, opacity: 0.2 },
      {
        y: 0, opacity: 1, duration: 0.76, stagger: 0.09, ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: '#contact', start: 'top 94%', once: true }
      }
    );

    // Refresh positions once images & fonts settle
    window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
  }

  /* ---------------- OPENING SPLIT-SHUTTER PRELOADER ---------------- */
  function runPreloader() {
    const preloader = $('#preloader');
    const countEl = $('#preloader-count');
    const ringEl = $('#pre-ring-prog');
    const barFill = $('#preloader-bar-fill');
    const PRE_RING = 339.292;

    if (!preloader || !fxEnabled) {
      if (preloader) preloader.classList.add('is-done');
      initScrollChoreography();
      return;
    }

    document.body.classList.add('is-loading');
    const start = performance.now();
    const duration = 920;

    function finish() {
      preloader.classList.add('is-open');
      document.body.classList.remove('is-loading');
      playHeroIntro();
      initScrollChoreography();
      setTimeout(() => preloader.classList.add('is-done'), 1000);
    }

    function step(now) {
      const p = clamp((now - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      const pct = Math.round(eased * 100);
      if (countEl) countEl.textContent = two(pct);
      if (ringEl) ringEl.style.strokeDashoffset = String(PRE_RING * (1 - eased));
      if (barFill) barFill.style.transform = `scaleX(${eased.toFixed(4)})`;
      if (p < 1) requestAnimationFrame(step);
      else setTimeout(finish, 140);
    }
    requestAnimationFrame(step);
  }

  /* ---------------- STUDIO CRAFT: WEB AUDIO, CHARTS, CMD+K, DRAWER & DECODE ---------------- */
  const soundBtn = $('#sound-toggle');
  let soundOn = false;
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function playTone(freq, dur = 0.06, gainPeak = 0.025, type = 'sine', endFreq = null) {
    if (!soundOn) return;
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
  const snd = {
    tick: () => playTone(680, 0.035, 0.014, 'triangle', 920),
    click: () => playTone(440, 0.065, 0.024, 'sine', 620),
    morph: () => { playTone(260, 0.16, 0.025, 'sine', 520); setTimeout(() => playTone(390, 0.18, 0.016, 'triangle', 780), 40); },
    swoosh: () => playTone(180, 0.14, 0.018, 'sine', 340)
  };
  soundBtn?.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.setAttribute('aria-label', soundOn ? 'Mute interface sound' : 'Enable interface sound');
    if (soundOn) { ensureAudio(); snd.morph(); }
  });
  document.addEventListener('click', e => {
    if (!soundOn) return;
    if (e.target.closest('.core-mode-btn')) snd.morph();
    else if (e.target.closest('button, a')) snd.click();
  });

  // Subtle hover text-decode scramble on micro links
  const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  $$('[data-scramble]').forEach(el => {
    const textNode = Array.from(el.childNodes).find(n => n.nodeType === 3 && n.textContent.trim().length > 2);
    const labelNode = textNode || el.querySelector('span:last-child') || el;
    let orig = '';
    let raf = 0;
    el.addEventListener('pointerenter', () => {
      if (!fxEnabled || el.dataset.scrambling === '1') return;
      orig = labelNode.textContent;
      if (!orig || orig.length > 36) return;
      el.dataset.scrambling = '1';
      let iter = 0;
      const run = () => {
        labelNode.textContent = orig.split('').map((ch, idx) => {
          if (ch === ' ' || ch === '·' || ch === '↗' || ch === '↑' || ch === '@' || ch === '.') return ch;
          if (idx < iter) return orig[idx];
          return CHARS[Math.floor(Math.random() * CHARS.length)];
        }).join('');
        iter += 0.65;
        if (iter <= orig.length) raf = requestAnimationFrame(run);
        else { labelNode.textContent = orig; el.dataset.scrambling = '0'; }
      };
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(run);
    });
  });

  // Interactive Power BI SVG Donut Charts (exact figures from dashboard.webp)
  const biSegs = $$('.bi-seg');
  const catOut = $('#bi-cat-readout');
  const payOut = $('#bi-pay-readout');
  biSegs.forEach(seg => {
    const activate = () => {
      const group = seg.dataset.chart;
      biSegs.forEach(s => { if (s.dataset.chart === group) s.classList.toggle('is-active', s === seg); });
      const text = `${seg.dataset.label} · ${seg.dataset.val}`;
      if (group === 'cat' && catOut) catOut.textContent = text;
      if (group === 'pay' && payOut) payOut.textContent = text;
      snd.tick();
    };
    seg.addEventListener('pointerenter', activate);
    seg.addEventListener('click', activate);
  });

  // Slide-Over Quick Inquiry Drawer
  const drawer = $('#inquiry-drawer');
  const drawerClose = $('#inquiry-close');
  const inqForm = $('#inquiry-form');
  const inqStatus = $('#inq-status');
  const inqCopy = $('#inq-copy');
  let drawerOpen = false;
  function setDrawer(open) {
    if (!drawer) return;
    drawerOpen = open;
    drawer.hidden = !open;
    document.body.classList.toggle('drawer-open', open);
    if (lenis) { if (open) lenis.stop(); else if (fxEnabled && !state.menuOpen && !state.lightboxOpen) lenis.start(); }
    if (open) {
      snd.swoosh();
      setTimeout(() => $('#inq-name')?.focus({ preventScroll: true }), 80);
    }
  }
  $$('[data-open-inquiry]').forEach(btn => btn.addEventListener('click', () => setDrawer(true)));
  drawerClose?.addEventListener('click', () => setDrawer(false));
  drawer?.addEventListener('click', e => { if (e.target === drawer) setDrawer(false); });

  function getBriefText() {
    const name = ($('#inq-name')?.value || '').trim();
    const email = ($('#inq-email')?.value || '').trim();
    const topic = $('#inq-topic')?.value || 'Inquiry';
    const msg = ($('#inq-msg')?.value || '').trim();
    return { name, email, topic, msg, text: `Hi Aditya,\n\nTopic: ${topic}\nName: ${name}\nEmail: ${email}\n\n${msg}` };
  }
  inqCopy?.addEventListener('click', async () => {
    const b = getBriefText();
    if (!b.msg) { if (inqStatus) inqStatus.textContent = 'Add a short message first.'; return; }
    let ok = false;
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(b.text); ok = true; } } catch (_) {}
    if (!ok) {
      const ta = document.createElement('textarea'); ta.value = b.text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.append(ta); ta.select(); try { ok = document.execCommand('copy'); } catch (_) {} ta.remove();
    }
    if (inqStatus) inqStatus.textContent = ok ? 'Brief copied to clipboard ✓' : 'Select and copy your message manually.';
  });
  inqForm?.addEventListener('submit', e => {
    e.preventDefault();
    const b = getBriefText();
    if (!b.name || !b.email || !b.msg) {
      if (inqStatus) inqStatus.textContent = 'Please fill in your name, email and message.';
      return;
    }
    const mailto = `mailto:adityakanade42@gmail.com?subject=${encodeURIComponent(`${b.topic} — ${b.name}`)}&body=${encodeURIComponent(b.text)}`;
    if (inqStatus) inqStatus.textContent = 'Opening your email app...';
    window.location.href = mailto;
  });

  // Keyboard-First Command Palette (Ctrl+K / Cmd+K)
  const cmdOverlay = $('#cmd-palette');
  const cmdInput = $('#cmd-input');
  const cmdList = $('#cmd-list');
  const cmdOpenBtn = $('#cmd-open');
  const cmdOpenFoot = $('#cmd-open-foot');
  let cmdOpen = false;
  let cmdIndex = 0;

  const commands = [
    { label: 'Go to Home', group: 'Navigate', run: () => scrollToTarget('home') },
    { label: 'Go to Skills & Toolkit', group: 'Navigate', run: () => scrollToTarget('skills') },
    { label: 'Go to Selected Projects', group: 'Navigate', run: () => scrollToTarget('projects') },
    { label: 'Go to YouTube Creator (@LostBoyAdi)', group: 'Navigate', run: () => scrollToTarget('creator') },
    { label: 'Go to Experience (Mechmatrix)', group: 'Navigate', run: () => scrollToTarget('experience-chapter') },
    { label: 'Go to About & Education', group: 'Navigate', run: () => scrollToTarget('about') },
    { label: 'Go to Contact & 3D Core', group: 'Navigate', run: () => scrollToTarget('contact') },
    { label: 'Send a quick brief (Message drawer)', group: 'Action', run: () => setDrawer(true) },
    { label: 'Copy email (adityakanade42@gmail.com)', group: 'Action', run: () => copyBtn?.click() },
    { label: 'Inspect Diwali Sales Power BI dashboard', group: 'Action', run: () => openLightbox('dashboard') },
    { label: 'Filter Skills: Data Analytics', group: 'Skills', run: () => { setSkillFilter('data'); scrollToTarget('skills'); } },
    { label: 'Filter Skills: Development', group: 'Skills', run: () => { setSkillFilter('web'); scrollToTarget('skills'); } },
    { label: 'Filter Skills: Creative & Marketing', group: 'Skills', run: () => { setSkillFilter('creative'); scrollToTarget('skills'); } },
    { label: 'Interactive Lab: AK Particles', group: 'Lab', run: () => { scrollToTarget('contact'); $('[data-lab-mode="ak"]')?.click(); } },
    { label: 'Interactive Lab: 3D Data Wave', group: 'Lab', run: () => { scrollToTarget('contact'); $('[data-lab-mode="wave"]')?.click(); } },
    { label: 'Interactive Lab: Spiral Galaxy', group: 'Lab', run: () => { scrollToTarget('contact'); $('[data-lab-mode="galaxy"]')?.click(); } },
    { label: 'Play Mini-Game: Catch Gold Orbs', group: 'Game', run: () => { scrollToTarget('contact'); $('[data-lab-mode="game"]')?.click(); } },
    { label: 'Toggle UI Sound (SND)', group: 'Settings', run: () => soundBtn?.click() },
    { label: 'Toggle Animations & 3D FX', group: 'Settings', run: () => motionToggle?.click() },
    { label: 'Open GitHub (@aditya-kanade)', group: 'Social', run: () => window.open('https://github.com/aditya-kanade', '_blank', 'noopener') },
    { label: 'Open LinkedIn', group: 'Social', run: () => window.open('https://linkedin.com/in/aditya-kanade-', '_blank', 'noopener') },
    { label: 'Open YouTube (@LostBoyAdi)', group: 'Social', run: () => window.open('https://www.youtube.com/@LostBoyAdi', '_blank', 'noopener') },
    { label: 'Open Instagram', group: 'Social', run: () => window.open('https://instagram.com/aditya_kanade_09', '_blank', 'noopener') }
  ];

  let filteredCmds = commands.slice();
  function renderCmdList() {
    if (!cmdList) return;
    if (!filteredCmds.length) {
      cmdList.innerHTML = '<li class="cmd-empty">No matching commands</li>';
      return;
    }
    cmdIndex = clamp(cmdIndex, 0, filteredCmds.length - 1);
    cmdList.innerHTML = filteredCmds.map((c, i) =>
      `<li class="cmd-item${i === cmdIndex ? ' is-selected' : ''}" role="option" aria-selected="${i === cmdIndex}" data-i="${i}"><span>${c.label}</span><small>${c.group}</small></li>`
    ).join('');
    $$('.cmd-item', cmdList).forEach(li => {
      li.addEventListener('pointerenter', () => {
        cmdIndex = Number(li.dataset.i);
        $$('.cmd-item', cmdList).forEach((el, k) => el.classList.toggle('is-selected', k === cmdIndex));
      });
      li.addEventListener('click', () => runCmd(Number(li.dataset.i)));
    });
  }
  function runCmd(idx) {
    const item = filteredCmds[idx];
    if (!item) return;
    setCmd(false);
    snd.click();
    item.run();
  }
  function setCmd(open) {
    if (!cmdOverlay) return;
    cmdOpen = open;
    cmdOverlay.hidden = !open;
    document.body.classList.toggle('cmd-open', open);
    if (lenis) { if (open) lenis.stop(); else if (fxEnabled && !state.menuOpen && !state.lightboxOpen && !drawerOpen) lenis.start(); }
    if (open) {
      if (cmdInput) cmdInput.value = '';
      filteredCmds = commands.slice();
      cmdIndex = 0;
      renderCmdList();
      snd.swoosh();
      setTimeout(() => cmdInput?.focus({ preventScroll: true }), 40);
    }
  }
  cmdOpenBtn?.addEventListener('click', () => setCmd(true));
  cmdOpenFoot?.addEventListener('click', () => setCmd(true));
  cmdOverlay?.addEventListener('click', e => { if (e.target === cmdOverlay) setCmd(false); });
  cmdInput?.addEventListener('input', () => {
    const q = cmdInput.value.trim().toLowerCase();
    filteredCmds = q ? commands.filter(c => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)) : commands.slice();
    cmdIndex = 0;
    renderCmdList();
  });
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (drawerOpen) setDrawer(false);
      setCmd(!cmdOpen);
      return;
    }
    if (e.key === 'Escape') {
      if (cmdOpen) { e.preventDefault(); setCmd(false); return; }
      if (drawerOpen) { e.preventDefault(); setDrawer(false); return; }
    }
    if (cmdOpen) {
      if (e.key === 'ArrowDown') { e.preventDefault(); cmdIndex = (cmdIndex + 1) % Math.max(1, filteredCmds.length); renderCmdList(); cmdList?.children[cmdIndex]?.scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); cmdIndex = (cmdIndex - 1 + Math.max(1, filteredCmds.length)) % Math.max(1, filteredCmds.length); renderCmdList(); cmdList?.children[cmdIndex]?.scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter') { e.preventDefault(); runCmd(cmdIndex); }
    }
  });

  /* ---------------- PLAYFUL BOUNCY HERO LETTERS ("uchalkud"!) ---------------- */
  function initBouncyText() {
    const headline = $('[data-bounce-text]');
    if (!headline) return;
    function wrapTextNodes(node) {
      Array.from(node.childNodes).forEach(child => {
        if (child.nodeType === 3) {
          const text = child.textContent;
          if (!text) return;
          const frag = document.createDocumentFragment();
          for (const ch of text) {
            if (ch === ' ') {
              const sp = document.createElement('span');
              sp.className = 'k-space';
              sp.innerHTML = '&nbsp;';
              frag.appendChild(sp);
            } else {
              const s = document.createElement('span');
              s.className = 'k-char';
              s.textContent = ch;
              frag.appendChild(s);
            }
          }
          child.replaceWith(frag);
        } else if (child.nodeType === 1) {
          wrapTextNodes(child);
        }
      });
    }
    wrapTextNodes(headline);
    const chars = $$('.k-char', headline);
    chars.forEach((ch, idx) => {
      ch.addEventListener('pointerenter', () => {
        if (!fxEnabled) return;
        if (hasGSAP) {
          window.gsap.fromTo(ch,
            { y: 0 },
            { y: -7, duration: 0.16, ease: 'power2.out',
              onComplete: () => window.gsap.to(ch, { y: 0, duration: 0.42, ease: 'power3.out' })
            }
          );
        } else if (Element.prototype.animate) {
          ch.animate([
            { transform: 'translateY(0)' },
            { transform: 'translateY(-7px)' },
            { transform: 'translateY(0)' }
          ], { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }
        if (soundOn) playTone(400 + (idx % 10) * 28, 0.04, 0.010, 'triangle', 580);
      });
    });
  }
  initBouncyText();

  /* ---------------- CALLIGRAPHIC SVG UNDERLINE DRAW OBSERVER ---------------- */
  const revealTitles = $$('.reveal-title');
  if ('IntersectionObserver' in window && revealTitles.length) {
    const titleObs = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-drawn');
          titleObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 });
    revealTitles.forEach(el => titleObs.observe(el));
  } else {
    revealTitles.forEach(el => el.classList.add('is-drawn'));
  }

  /* ---------------- INTERACTIVE MAGNETIC DOT-GRID MESH (HERO) ---------------- */
  function initInteractiveGrid() {
    const canvas = $('#interactive-grid-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 1, h = 1;
    function resize() {
      const r = canvas.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 1.5);
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    let t = 0;
    function draw() {
      requestAnimationFrame(draw);
      if (document.hidden || !fxEnabled || state.scrollY > window.innerHeight * 1.3) return;
      t += 0.015;
      ctx.clearRect(0, 0, w, h);
      const step = w < 700 ? 44 : 52;
      const maxX = Math.floor(w * 0.68); // keeps dot field primarily on left open space (face clean!)
      const mx = state.smx, my = state.smy;
      for (let y = step * 0.5; y < h; y += step) {
        for (let x = step * 0.5; x < maxX; x += step) {
          const dx = x - mx, dy = y - my;
          const dist = Math.hypot(dx, dy);
          const pull = dist < 170 ? (1 - dist / 170) : 0;
          const ox = pull > 0 ? -(dx / (dist + 1)) * pull * 14 : 0;
          const oy = pull > 0 ? -(dy / (dist + 1)) * pull * 14 : Math.sin(t + x * 0.01 + y * 0.01) * 1.6;
          const r = 1.1 + pull * 2.4;
          const alpha = 0.14 + pull * 0.62;
          ctx.fillStyle = pull > 0.35
            ? `rgba(212, 255, 58, ${alpha.toFixed(2)})`
            : `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    requestAnimationFrame(draw);
  }

  /* ---------------- BOOT ---------------- */
  syncMotionClasses();
  updateHUD();
  updateManifesto();
  initWebGLStage();
  initFXCanvas();
  initHeroWave();
  initInteractiveGrid();
  initGLSLImageDistortion();

  const initialHash = location.hash.slice(1);
  if (initialHash && document.getElementById(initialHash)) {
    setTimeout(() => scrollToTarget(initialHash, true), 50);
  }

  runPreloader();
})();
