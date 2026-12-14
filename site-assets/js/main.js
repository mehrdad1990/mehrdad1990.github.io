/* ============================================================
   Mehrdad Mohajerpour — site interactions
   GSAP-free: vanilla observers, springs & 3D tilt
   ============================================================ */
(() => {
  'use strict';

  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EMAIL = 'mehrdad.mohajerpour@gmail.com';

  /* Strings the markup cannot carry, plus Persian digits for the /fa edition. */
  const FA = (document.documentElement.lang || 'en').toLowerCase().startsWith('fa');
  const T = FA
    ? { menuOpen: 'باز کردن منو', menuClose: 'بستن منو',
        toastCopied: 'ایمیل در کلیپ‌بورد کپی شد', labelCopied: 'کپی شد ✓',
        toastMail: 'در حال باز کردن برنامهٔ ایمیل' }
    : { menuOpen: 'Open menu', menuClose: 'Close menu',
        toastCopied: 'Email copied to clipboard', labelCopied: 'Copied ✓',
        toastMail: 'Opening your mail app' };
  const digits = (n) => FA ? String(n).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]) : String(n);

  /* ------------------------------------------------------------
     0 · Theme (persisted)
     ------------------------------------------------------------ */
  const media = window.matchMedia('(prefers-color-scheme: light)');
  const stored = (() => { try { return localStorage.getItem('mm-theme'); } catch { return null; } })();
  let theme = stored || (media.matches ? 'light' : 'dark');
  document.documentElement.setAttribute('data-theme', theme);

  const themeBtn = $('#themeToggle');
  if (themeBtn) {
    themeBtn.setAttribute('aria-pressed', String(theme === 'light'));
    themeBtn.addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', theme);
      themeBtn.setAttribute('aria-pressed', String(theme === 'light'));
      try { localStorage.setItem('mm-theme', theme); } catch { /* private mode */ }
    });
  }

  /* ------------------------------------------------------------
     1 · Year
     ------------------------------------------------------------ */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = digits(new Date().getFullYear());

  /* ------------------------------------------------------------
     1b · Footer height, so the contact section can centre its card
          in the viewport above the footer
     ------------------------------------------------------------ */
  const footerEl = $('.footer');
  if (footerEl) {
    const syncFooterH = () => document.documentElement.style.setProperty('--footer-h', footerEl.offsetHeight + 'px');
    syncFooterH();
    if ('ResizeObserver' in window) new ResizeObserver(syncFooterH).observe(footerEl);
    else window.addEventListener('resize', syncFooterH, { passive: true });
  }

  /* ------------------------------------------------------------
     2 · Mobile menu
     ------------------------------------------------------------ */
  const burger = $('#burger');
  const navLinks = $('#navLinks');
  if (burger && navLinks) {
    const setMenu = (open) => {
      navLinks.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? T.menuClose : T.menuOpen);
    };
    burger.addEventListener('click', () => setMenu(!navLinks.classList.contains('is-open')));
    $$('.nav__link', navLinks).forEach(l => l.addEventListener('click', () => setMenu(false)));
    // Escape closes the menu, as expected for a modal-ish overlay
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navLinks.classList.contains('is-open')) setMenu(false);
    });
  }

  /* ------------------------------------------------------------
     3 · Nav: elevate + active section
     ------------------------------------------------------------ */
  const nav = $('#nav');
  const onScrollNav = () => {
    if (nav) nav.classList.toggle('is-stuck', window.scrollY > 20);
  };
  onScrollNav();
  window.addEventListener('scroll', onScrollNav, { passive: true });

  const activeLink = (id) => {
    if (!navLinks) return;
    $$('.nav__link', navLinks).forEach(l =>
      l.classList.toggle('is-active', l.getAttribute('href') === `#${id}`));
  };

  /* Scroll-spy: a link is active while its section contains a reference line well
     inside the viewport. Derived from section offsets rather than
     IntersectionObserver, whose intersectionRatio is measured against each target's
     own area and so never fires for sections much taller than the visible band.
     The line must sit below every section's top padding, otherwise it lands in the
     section above the one being viewed. */
  const spySections = $$('main section[id]');
  if (spySections.length) {
    let spyTicking = false;
    const computeSpy = () => {
      spyTicking = false;
      const trigger = Math.max(nav.offsetHeight + 12, window.innerHeight * 0.35);
      const line = window.scrollY + trigger;
      let current = spySections[0].id;
      spySections.forEach(s => { if (s.offsetTop <= line) current = s.id; });
      // at the very bottom the last (shortest) section always wins
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        current = spySections[spySections.length - 1].id;
      }
      if (current !== computeSpy._last) {
        computeSpy._last = current;
        activeLink(current);
      }
    };
    const onSpyScroll = () => {
      if (spyTicking) return;
      spyTicking = true;
      requestAnimationFrame(computeSpy);
    };
    window.addEventListener('scroll', onSpyScroll, { passive: true });
    window.addEventListener('resize', onSpyScroll, { passive: true });
    // an anchor jump lands mid-scroll; re-derive once the hash settles
    window.addEventListener('hashchange', () => requestAnimationFrame(computeSpy));
    computeSpy();
  }

  /* ------------------------------------------------------------
     4 · Reveal on scroll
     ------------------------------------------------------------ */
  const forceAllReveals = () => {
    $$('.reveal').forEach(el => { el.classList.add('force-in'); el.classList.add('is-in'); });
  };

  if (reduceMotion) {
    forceAllReveals();
  } else {
    const revealEls = $$('.reveal');
    const revealed = new WeakSet();

    const reveal = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        revealed.add(entry.target);
        obs.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });

    revealEls.forEach(el => reveal.observe(el));

    // Stagger siblings so a row of cards cascades in rather than popping at once.
    const staggerGroups = new Map();
    revealEls.forEach(el => {
      const parent = el.parentElement;
      if (!parent) return;
      const group = staggerGroups.get(parent) || [];
      group.push(el);
      staggerGroups.set(parent, group);
    });
    staggerGroups.forEach((els, parent) => {
      if (els.length < 2) return;
      // only stagger cards that share a parent — not a whole section's children
      const sameKind = els.every(e => e.classList.toString() === els[0].classList.toString());
      if (!sameKind) return;
      els.forEach((el, i) => el.style.setProperty('--d', `${i * 60}ms`));
    });

    // Failsafe: some environments never deliver IntersectionObserver callbacks.
    // Anything still unrevealed after 2.5s is shown immediately.
    setTimeout(() => {
      revealEls.forEach(el => {
        if (revealed.has(el)) return;
        el.classList.add('force-in');
        el.classList.add('is-in');
      });
    }, 2500);

    // Scroll fallback: belt-and-braces check while scrolling.
    const sweep = () => {
      revealEls.forEach(el => {
        if (revealed.has(el)) return;
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.9 && r.bottom > 0) {
          el.classList.add('is-in');
          revealed.add(el);
        }
      });
    };
    window.addEventListener('scroll', sweep, { passive: true });
    window.addEventListener('resize', sweep, { passive: true });
    sweep();
  }

  /* ------------------------------------------------------------
     5 · Count-up stats
     ------------------------------------------------------------ */
  const countUp = (el) => {
    const target = parseInt(el.dataset.count, 10) || 0;
    const suffix = el.dataset.suffix || '';
    if (reduceMotion) { el.textContent = digits(target) + suffix; return; }
    const dur = 1600;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min((now - t0) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 4);
      el.textContent = digits(Math.round(target * eased)) + (p === 1 ? suffix : '');
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const statEls = $$('.stat__num');
  if ('IntersectionObserver' in window && statEls.length) {
    const statObs = new IntersectionObserver((entries, o) => {
      entries.forEach(e => { if (e.isIntersecting) { countUp(e.target); o.unobserve(e.target); } });
    }, { threshold: 0.6 });
    statEls.forEach(el => statObs.observe(el));
  } else statEls.forEach(countUp);

  /* ------------------------------------------------------------
     6 · Skill bars
     ------------------------------------------------------------ */
  const bars = $$('.bar i');
  if ('IntersectionObserver' in window && bars.length) {
    const barObs = new IntersectionObserver((entries, o) => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        o.unobserve(e.target);
      });
    }, { threshold: 0.4 });
    bars.forEach(b => barObs.observe(b));
  } else bars.forEach(b => b.classList.add('is-in'));

  /* ------------------------------------------------------------
     7 · 3D tilt for hero card
     ------------------------------------------------------------ */
  const stage = $('#heroStage');
  const heroCard = $('#heroCard');
  const isFine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (stage && heroCard && isFine && !reduceMotion) {
    const MAX = 9;
    let raf = null, tx = 0, ty = 0, ax = 8, ay = -14;
    const apply = () => { raf = null; heroCard.style.setProperty('--rx', ax + 'deg'); heroCard.style.setProperty('--ry', ay + 'deg'); };
    const queue = () => { if (!raf) raf = requestAnimationFrame(apply); };

    const onMove = (e) => {
      const r = stage.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;   // 0..1
      const py = (e.clientY - r.top) / r.height;
      ax = ty - MAX + py * MAX * 2;   // flip horizontal
      ay = Math.max(-20, Math.min(2, -14 + (px - 0.5) * 22));
      queue();
    };
    // pointer over the whole hero visual (stage + surrounding gutter)
    const heroVisual = $('.hero__visual') || stage;
    heroVisual.addEventListener('pointermove', onMove);
    heroCard.addEventListener('pointermove', onMove);
    document.addEventListener('pointerleave', () => { ax = 8; ay = -14; queue(); });
  }

  /* ------------------------------------------------------------
     8 · Generic 3D tilt (small cards)
     ------------------------------------------------------------ */
  if (isFine && !reduceMotion) {
    // An ancestor with its own perspective already establishes the 3D view, so
    // adding perspective() to the card's transform as well would apply it twice
    // and over-distort the rotation.
    const ancestorHasPerspective = (el) => {
      let n = el.parentElement;
      while (n && n !== document.body) {
        if (getComputedStyle(n).perspective !== 'none') return true;
        n = n.parentElement;
      }
      return false;
    };

    $$('[data-tilt]').forEach(card => {
      const max = parseFloat(card.dataset.tiltMax || '7');
      const needsOwnPerspective = !ancestorHasPerspective(card);
      let raf = null, rx = 0, ry = 0, rect = null;

      const apply = () => {
        raf = null;
        const t = needsOwnPerspective ? 'perspective(900px) ' : '';
        card.style.transform = `${t}rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      };
      const queue = () => { if (!raf) raf = requestAnimationFrame(apply); };

      // Cache the rect on enter. Reading it on every move returns a *rotated*
      // box, whose edges shift as the card tilts, which feeds back into the
      // pointer position and makes the card wander or jitter.
      card.addEventListener('pointerenter', (e) => {
        rect = card.getBoundingClientRect();
        card.style.transition = '';   // tilt must track the pointer immediately
      });
      card.addEventListener('pointermove', (e) => {
        if (!rect) rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        rx = (0.5 - Math.min(Math.max(py, 0), 1)) * max * 2;
        ry = (Math.min(Math.max(px, 0), 1) - 0.5) * max * 2;
        card.style.setProperty('--mx', `${Math.min(Math.max(px, 0), 1) * 100}%`);
        card.style.setProperty('--my', `${Math.min(Math.max(py, 0), 1) * 100}%`);
        queue();
      });
      const level = () => {
        rect = null; rx = 0; ry = 0;
        // ease back to flat, then hand the transform back to CSS
        card.style.transition = 'transform .55s cubic-bezier(.22, 1, .36, 1), border-color .4s, box-shadow .45s';
        queue();
        setTimeout(() => { card.style.transition = ''; }, 600);
      };
      card.addEventListener('pointerleave', level);
      card.addEventListener('pointercancel', level);
    });
  }

  /* ------------------------------------------------------------
     9 · Project cards: pointer glare + tilt
     ------------------------------------------------------------ */
  const projects = $$('.project');
  projects.forEach(p => {
    p.addEventListener('pointermove', (e) => {
      const r = p.getBoundingClientRect();
      p.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
      p.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
    });
  });
  if (isFine && !reduceMotion) {
    projects.forEach(p => {
      let raf = null;
      p.addEventListener('pointermove', (e) => {
        const r = p.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        const zy = (px - .5) * 7, zx = (0.5 - py) * 7;
        if (!raf) raf = requestAnimationFrame(() => {
          raf = null;
          p.style.setProperty('--rzx', zx.toFixed(2) + 'deg');
          p.style.setProperty('--rzy', zy.toFixed(2) + 'deg');
        });
      });
      p.addEventListener('pointerleave', () => {
        p.style.setProperty('--rzx', '0deg');
        p.style.setProperty('--rzy', '0deg');
      });
    });
  }

  /* ------------------------------------------------------------
     9b · Marquee: guarantee a seamless loop at any viewport
     ------------------------------------------------------------ */
  (() => {
    const track = $('.marquee__track');
    if (!track) return;

    // A percentage keyframe (translateX(-50%)) is only seamless when the content
    // is exactly duplicated AND wide enough to cover the viewport twice. Measure
    // both and repair them in JS rather than trusting the markup to be right.
    const build = () => {
      const groups = Array.from(track.children);
      if (!groups.length) return;
      const one = groups[0].getBoundingClientRect().width;
      if (one <= 0) return;

      const visible = document.querySelector('.marquee').clientWidth || window.innerWidth;
      // enough repeats that the track always covers 2 full viewport widths
      const needed = Math.max(2, Math.ceil((visible * 2) / one) + 1);
      const even = needed % 2 === 0 ? needed : needed + 1;  // keeps -50% on a boundary

      // trim surplus, then top up
      while (track.children.length > even) track.removeChild(track.lastElementChild);
      while (track.children.length < even) {
        const c = groups[0].cloneNode(true);
        c.setAttribute('aria-hidden', 'true');
        track.appendChild(c);
      }
    };

    const speed = () => {
      // constant pixels-per-second regardless of track width
      const half = track.scrollWidth / 2;
      if (half > 0) track.style.animationDuration = (half / 42).toFixed(2) + 's';
    };

    const run = () => { build(); speed(); };
    run();
    // fonts land after first paint and change the measured widths
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
    let t = null;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(run, 200); }, { passive: true });
  })();

  /* ------------------------------------------------------------
     10 · Project filter
     ------------------------------------------------------------ */
  const filters = $$('.filter');
  const grid = $('#projectGrid');
  if (filters.length && grid) {
    filters.forEach(btn => {
      btn.addEventListener('click', () => {
        filters.forEach(b => {
          b.classList.toggle('is-active', b === btn);
          b.setAttribute('aria-pressed', String(b === btn));
        });
        const f = btn.dataset.filter;
        $$('.project', grid).forEach((card, i) => {
          const cats = (card.dataset.cat || '').split(/\s+/);
          const show = f === 'all' || cats.includes(f);
          card.classList.toggle('is-hidden', !show);
          if (show) {
            card.style.transition = 'none';
            card.style.opacity = '0';
            card.style.transform = 'translateY(10px)';
            requestAnimationFrame(() => requestAnimationFrame(() => {
              card.style.transition = `opacity .4s var(--ease) ${i * 35}ms, transform .5s var(--ease) ${i * 35}ms`;
              card.style.opacity = '';
              card.style.transform = '';
            }));
          }
        });
      });
    });
  }

  /* ------------------------------------------------------------
     11 · Copy email + toast
     ------------------------------------------------------------ */
  const toast = $('#toast');
  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('is-show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove('is-show'), 2400);
  };
  const copyBtn = $('#copyMail');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const label = $('.copy-label', copyBtn);
      try {
        await navigator.clipboard.writeText(EMAIL);
        showToast(T.toastCopied);
        if (label) {
          const prev = label.textContent;
          label.textContent = T.labelCopied;
          setTimeout(() => { label.textContent = prev; }, 2000);
        }
      } catch {
        // clipboard blocked (no https / permission) → fall back to opening mail client
        window.location.href = `mailto:${EMAIL}`;
        showToast(T.toastMail);
      }
    });
  }

  /* ------------------------------------------------------------
     12 · Magnetic buttons
     ------------------------------------------------------------ */
  if (isFine && !reduceMotion) {
    $$('[data-magnetic]').forEach(btn => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.22;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.22;
        btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  /* ------------------------------------------------------------
     13 · Parallax: hero stack & orbs on scroll
     ------------------------------------------------------------ */
  if (!reduceMotion) {
    const heroVisual = $('.hero__visual');
    const orbs = $$('.bg__orb');
    let ticking = false;
    const parallax = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        if (heroVisual && y < 900) {
          heroVisual.style.transform = `translateY(${(y * 0.07).toFixed(1)}px)`;
        }
        orbs.forEach((orb, i) => {
          const depth = (i + 1) * 12;
          orb.style.translate = `0 ${(y / depth).toFixed(1)}px`;
        });
        ticking = false;
      });
    };
    window.addEventListener('scroll', parallax, { passive: true });
  }

  /* ------------------------------------------------------------
     14 · Scroll-hint hide on scroll
     ------------------------------------------------------------ */
  const hint = $('.hero__scroll');
  if (hint) {
    window.addEventListener('scroll', () => {
      hint.style.opacity = String(Math.max(0, 1 - window.scrollY / 260));
    }, { passive: true });
  }
})();