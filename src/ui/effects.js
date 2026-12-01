/**
 * Motor de Animaciones, Partículas Atmosféricas, Glows Interactivos y Scroll-Reveals — AERO·LAB
 */

export class PageEffects {
  constructor() {
    this.canvas = document.getElementById('ambientWindCanvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.scrollBar = document.getElementById('scrollProgressBar');
    this.brandRotor = document.getElementById('brandRotorSvg');

    this.enabled = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.windSpeedMs = 5.4;
    this.theme = document.documentElement.getAttribute('data-theme') || 'dark';

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.mouse = { x: -9999, y: -9999, active: false };
    this.particles = [];
    this.rafId = null;
    this.lastTs = 0;

    this._initRevealObserver();
    this._initSpotlightGlows();
    this._initScrollProgressAndSpy();
    this._initAmbientParticles();
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    document.body.classList.toggle('fx-reduced', !this.enabled);
    if (this.canvas) {
      this.canvas.style.opacity = this.enabled ? '1' : '0';
    }
    if (!this.enabled && this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }

  setTheme(theme) {
    this.theme = theme;
  }

  setWindSpeed(vMs) {
    this.windSpeedMs = Math.max(1.5, Math.min(18, vMs));
    if (this.brandRotor) {
      const dur = Math.max(1.4, Math.min(12, 16 / Math.max(1.2, this.windSpeedMs)));
      this.brandRotor.style.setProperty('--rotor-spin-duration', `${dur.toFixed(2)}s`);
    }
  }

  /* ========================================================================
     1. Scroll-Reveal con Fade + Slide + Stagger
     ======================================================================== */
  _initRevealObserver() {
    this.revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            this.revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );
    this.observeReveals(document);
  }

  observeReveals(root = document) {
    const els = root.querySelectorAll('[data-reveal]:not(.is-visible)');
    els.forEach((el, idx) => {
      if (!el.style.getPropertyValue('--reveal-delay')) {
        const stagger = el.getAttribute('data-stagger');
        const delayMs = stagger !== null ? Number(stagger) * 70 : Math.min(idx % 6, 5) * 65;
        el.style.setProperty('--reveal-delay', `${delayMs}ms`);
      }
      this.revealObserver.observe(el);
    });
  }

  /* ========================================================================
     2. Glow Spotlight reactivo al cursor sobre tarjetas (.surface-card)
     ======================================================================== */
  _initSpotlightGlows() {
    document.addEventListener('pointermove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.active = true;

      if (!this.enabled) return;
      const card = e.target.closest?.('.surface-card');
      if (card) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${(e.clientX - rect.left).toFixed(1)}px`);
        card.style.setProperty('--my', `${(e.clientY - rect.top).toFixed(1)}px`);
      }
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
      this.mouse.active = false;
    });
  }

  /* ========================================================================
     3. Barra de progreso superior + Scroll Spy en navegación
     ======================================================================== */
  _initScrollProgressAndSpy() {
    const navLinks = [...document.querySelectorAll('header nav a[href^="#"]')];
    const sections = navLinks
      .map((a) => document.querySelector(a.getAttribute('href')))
      .filter(Boolean);

    const onScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));
      if (this.scrollBar) {
        this.scrollBar.style.width = `${pct.toFixed(2)}%`;
      }

      // Scroll-spy para resaltar sección activa
      let activeId = '';
      for (const sec of sections) {
        const top = sec.getBoundingClientRect().top;
        if (top <= 160) activeId = sec.id;
      }
      navLinks.forEach((a) => {
        const isActive = a.getAttribute('href') === `#${activeId}`;
        a.classList.toggle('nav-link-active', isActive);
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ========================================================================
     4. Pulso sutil en KPIs al actualizar simulaciones
     ======================================================================== */
  pulseElements(ids) {
    if (!this.enabled) return;
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.remove('kpi-pulse');
      // Forzar reflow para reiniciar animación
      void el.offsetWidth;
      el.classList.add('kpi-pulse');
    });
  }

  /* ========================================================================
     5. Campo de Partículas de Viento Atmosféricas (Fondo Full-Viewport)
     ======================================================================== */
  _initAmbientParticles() {
    if (!this.canvas || !this.ctx) return;

    const resize = () => {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    };
    window.addEventListener('resize', resize, { passive: true });
    resize();

    const count = Math.min(72, Math.max(36, Math.floor(this.width / 22)));
    this.particles = Array.from({ length: count }, () => this._spawn(Math.random() * this.width));

    const tick = (ts) => {
      if (!this.lastTs) this.lastTs = ts;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;

      if (this.enabled && document.visibilityState === 'visible') {
        this._stepParticles(dt, ts * 0.001);
        this._drawParticles();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _spawn(x = -30) {
    return {
      x,
      y: Math.random() * this.height,
      len: 14 + Math.random() * 44,
      speed: 0.65 + Math.random() * 0.9,
      amp: 6 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      size: 0.9 + Math.random() * 1.4,
      alpha: 0.14 + Math.random() * 0.34,
      isEmerald: Math.random() > 0.72,
      vyBoost: 0
    };
  }

  _stepParticles(dt, t) {
    const baseVx = 24 + this.windSpeedMs * 11;
    for (const p of this.particles) {
      let vx = baseVx * p.speed;
      let vy = Math.sin(t * 1.1 + p.phase + p.x * 0.004) * p.amp;

      // Deflexión aerodinámica suave alrededor del cursor
      if (this.mouse.active) {
        const dx = p.x - this.mouse.x;
        const dy = p.y - this.mouse.y;
        const dist2 = dx * dx + dy * dy;
        if (dist2 < 24000 && dist2 > 25) {
          const dist = Math.sqrt(dist2);
          const force = (1 - dist / 155) * 140;
          vx += (dx / dist) * force * 0.55 + force * 0.35;
          vy += (dy / dist) * force * 0.85;
        }
      }

      p.x += vx * dt;
      p.y += vy * dt;

      if (p.x > this.width + 60 || p.y < -40 || p.y > this.height + 40) {
        const fresh = this._spawn(-20 - Math.random() * 60);
        p.x = fresh.x;
        p.y = fresh.y;
        p.len = fresh.len;
        p.speed = fresh.speed;
        p.alpha = fresh.alpha;
        p.isEmerald = fresh.isEmerald;
      }
    }
  }

  _drawParticles() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const isLight = this.theme === 'light';
    for (const p of this.particles) {
      const a = isLight ? p.alpha * 0.55 : p.alpha;
      const color = p.isEmerald
        ? (isLight ? `rgba(5, 150, 105, ${a})` : `rgba(16, 185, 129, ${a})`)
        : (isLight ? `rgba(2, 132, 199, ${a})` : `rgba(34, 211, 238, ${a})`);

      const grad = ctx.createLinearGradient(p.x - p.len, p.y, p.x, p.y);
      grad.addColorStop(0, 'rgba(34, 211, 238, 0)');
      grad.addColorStop(1, color);

      ctx.strokeStyle = grad;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - p.len, p.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      // Cabeza luminosa sutil
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
