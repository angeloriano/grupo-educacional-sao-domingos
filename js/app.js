(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isPaused = () => document.documentElement.classList.contains('is-still') || reducedMotion();

  /* ---------- 1. Som sutil sintetizado (Web Audio, 100% offline) ---------- */
  const sound = {
    enabled: false,
    ctx: null,
    ensure() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },
    play(type = 'pop') {
      if (!this.enabled) return;
      this.ensure();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      if (type === 'click') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.05);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.06);
      } else if (type === 'flip') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(360, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.08);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.start(now);
        osc.stop(now + 0.11);
      }
    }
  };

  /* ---------- 2. Topo, som e botão de pausa ---------- */
  function initChrome() {
    const soundBtn = $('[data-sound-toggle]');
    const soundLabel = $('[data-sound-label]');
    const motionBtn = $('[data-motion-toggle]');
    const motionLabel = $('[data-motion-label]');
    const topbar = $('[data-topbar]');
    const gamesSection = $('[data-games]');
    const marginsSection = $('[data-margins]');

    if (soundBtn) {
      soundBtn.addEventListener('click', () => {
        sound.enabled = !sound.enabled;
        soundBtn.setAttribute('aria-pressed', String(sound.enabled));
        if (soundLabel) soundLabel.textContent = sound.enabled ? 'Som ligado' : 'Som desligado';
        if (sound.enabled) sound.play('pop');
      });
    }

    if (motionBtn) {
      motionBtn.addEventListener('click', () => {
        const paused = document.documentElement.classList.toggle('is-still');
        motionBtn.classList.toggle('is-paused', paused);
        motionBtn.setAttribute('aria-label', paused ? 'Retomar animações' : 'Pausar animações');
        if (motionLabel) motionLabel.textContent = paused ? 'Retomar' : 'Pausar';
        sound.play('click');
      });
    }

    const updateScrollChrome = () => {
      const mid = window.innerHeight * 0.45;
      const gRect = gamesSection ? gamesSection.getBoundingClientRect() : null;
      const mRect = marginsSection ? marginsSection.getBoundingClientRect() : null;
      const inGames = gRect ? (gRect.top <= mid && gRect.bottom >= 140) : false;
      const inMargins = mRect ? (mRect.top <= mid && mRect.bottom >= 140) : false;
      document.body.classList.toggle('in-games', Boolean(inGames));
      if (topbar) topbar.classList.toggle('is-kraft', Boolean(inGames || inMargins));
    };

    addEventListener('scroll', updateScrollChrome, { passive: true });
    updateScrollChrome();
  }

  /* ---------- 3. Sublinhado das seções ao entrar na tela ---------- */
  function initReveal() {
    const targets = $$('[data-underline]');
    if (!targets.length) return;
    if (!('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.25 });
    targets.forEach((el) => io.observe(el));
  }

  /* ---------- 4. Abertura: perspectiva 2.5D + rabiscos vivos + rodapé ---------- */
  function initHeroAndDoodles() {
    const hero = $('[data-hero]');
    const canvas = $('[data-doodles]');
    const countEl = $('[data-doodle-count]');
    const clearBtn = $('[data-doodle-clear]');
    const hint = $('[data-doodle-hint]');
    const hintText = $('[data-hint-text]');
    const demoBtn = $('[data-doodle-demo]');
    const pens = $$('[data-pen]');
    const footCast = $('[data-foot-cast]');

    if (!hero || !canvas) return;
    const ctx = canvas.getContext('2d');

    let penColor = '#1018ad';
    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let groundY = 0;
    let drawing = false;
    let currentStroke = [];
    const creatures = [];
    let visitorAdded = false;

    const plural = (n) => (n === 0 ? 'nenhum rabisco vivo' : n === 1 ? '1 rabisco vivo' : `${n} rabiscos vivos`);

    const syncCount = () => {
      if (countEl) countEl.textContent = plural(creatures.length);
      if (clearBtn) clearBtn.hidden = creatures.length === 0;
    };

    const resize = () => {
      const rect = hero.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const groundEl = $('.hero__ground', hero);
      groundY = groundEl ? groundEl.getBoundingClientRect().top - rect.top + 4 : height - 92;
    };
    resize();
    addEventListener('resize', resize);

    // Perspectiva 2.5D seguindo o ponteiro na abertura
    hero.addEventListener('pointermove', (e) => {
      if (isPaused()) return;
      const r = hero.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * 100;
      const py = ((e.clientY - r.top) / r.height) * 100;
      hero.style.perspectiveOrigin = `${(42 + px * 0.16).toFixed(1)}% ${(28 + py * 0.12).toFixed(1)}%`;
    });

    // Seleção de caneta
    const pickPen = (btn) => {
      pens.forEach((p) => {
        const active = p === btn;
        p.setAttribute('aria-checked', String(active));
        p.tabIndex = active ? 0 : -1;
      });
      penColor = btn.dataset.pen || '#1018ad';
      sound.play('click');
    };
    pens.forEach((btn, idx) => {
      btn.tabIndex = btn.getAttribute('aria-checked') === 'true' ? 0 : -1;
      btn.addEventListener('click', () => pickPen(btn));
      btn.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = pens[(idx + step + pens.length) % pens.length];
        pickPen(next);
        next.focus();
      });
    });

    function addVisitorToFooter(pts, color) {
      if (visitorAdded || !footCast) return;
      visitorAdded = true;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      pts.forEach((p) => {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      });
      const w = Math.max(30, maxX - minX);
      const h = Math.max(30, maxY - minY);
      const c = document.createElement('canvas');
      c.width = 140;
      c.height = 160;
      const cctx = c.getContext('2d');
      const scale = Math.min(96 / w, 96 / h);
      cctx.translate(70 - ((minX + maxX) / 2) * scale, 64 - ((minY + maxY) / 2) * scale);
      cctx.lineCap = 'round';
      cctx.lineJoin = 'round';
      cctx.strokeStyle = color;
      cctx.lineWidth = 5;
      cctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? cctx.moveTo(p.x * scale, p.y * scale) : cctx.lineTo(p.x * scale, p.y * scale)));
      cctx.stroke();
      // Olhinhos e pernas
      cctx.fillStyle = '#fffdf7';
      cctx.strokeStyle = '#1018ad';
      cctx.lineWidth = 2.4;
      cctx.beginPath();
      cctx.arc(62, 58, 5, 0, Math.PI * 2);
      cctx.arc(78, 58, 5, 0, Math.PI * 2);
      cctx.fill();
      cctx.stroke();
      cctx.fillStyle = '#1018ad';
      cctx.beginPath();
      cctx.arc(63, 58, 2.2, 0, Math.PI * 2);
      cctx.arc(79, 58, 2.2, 0, Math.PI * 2);
      cctx.fill();
      cctx.beginPath();
      cctx.moveTo(60, 114);
      cctx.lineTo(56, 144);
      cctx.moveTo(80, 114);
      cctx.lineTo(84, 144);
      cctx.stroke();

      const wrap = document.createElement('span');
      wrap.className = 'foot__standee foot__standee--visitor';
      wrap.style.setProperty('--i', '4');
      wrap.style.setProperty('--h', '.62');
      const img = document.createElement('img');
      img.src = c.toDataURL('image/png');
      img.alt = '';
      wrap.appendChild(img);
      footCast.appendChild(wrap);
    }

    function spawnCreature(rawPts, color, byHand = true) {
      if (rawPts.length < 3) return;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      rawPts.forEach((p) => {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      });
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const w = Math.max(26, maxX - minX);
      const h = Math.max(26, maxY - minY);

      const relPts = rawPts.map((p) => ({ x: p.x - cx, y: p.y - cy }));
      creatures.push({
        pts: relPts,
        color,
        x: cx,
        y: cy,
        w,
        h,
        vx: (Math.random() > 0.5 ? 1 : -1) * (45 + Math.random() * 45),
        vy: -110,
        phase: Math.random() * Math.PI * 2,
        leg: 18
      });

      if (creatures.length > 14) creatures.shift();
      syncCount();
      sound.play('pop');

      if (byHand && hint && hintText) {
        hintText.textContent = 'olha ele ganhando vida!';
        setTimeout(() => hint.classList.add('is-faded'), 3200);
      }
      addVisitorToFooter(rawPts, color);
    }

    function spawnDemoDoodle() {
      const r = hero.getBoundingClientRect();
      const baseX = r.width > 820 ? r.width * (0.48 + Math.random() * 0.14) : r.width * (0.35 + Math.random() * 0.3);
      const baseY = r.height * (0.34 + Math.random() * 0.16);
      const pts = [];
      const kind = Math.floor(Math.random() * 3);
      if (kind === 0) {
        // Estrela rabiscada
        for (let i = 0; i <= 10; i++) {
          const ang = (i / 10) * Math.PI * 2 - Math.PI / 2;
          const rad = i % 2 === 0 ? 36 : 16;
          pts.push({ x: baseX + Math.cos(ang) * rad, y: baseY + Math.sin(ang) * rad });
        }
      } else if (kind === 1) {
        // Coração rabiscado
        for (let t = 0; t <= Math.PI * 2; t += 0.25) {
          const x = 16 * Math.pow(Math.sin(t), 3) * 2.1;
          const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 2.1;
          pts.push({ x: baseX + x, y: baseY + y });
        }
      } else {
        // Nuvem / bichinho redondo
        for (let t = 0; t <= Math.PI * 2; t += 0.25) {
          const rad = 30 + Math.sin(t * 5) * 6;
          pts.push({ x: baseX + Math.cos(t) * rad, y: baseY + Math.sin(t) * rad });
        }
      }
      spawnCreature(pts, penColor, true);
    }

    if (demoBtn) demoBtn.addEventListener('click', spawnDemoDoodle);
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        creatures.length = 0;
        syncCount();
        sound.play('click');
      });
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      drawing = true;
      canvas.setPointerCapture(e.pointerId);
      const r = canvas.getBoundingClientRect();
      currentStroke = [{ x: e.clientX - r.left, y: e.clientY - r.top }];
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const r = canvas.getBoundingClientRect();
      const pt = { x: e.clientX - r.left, y: e.clientY - r.top };
      const last = currentStroke[currentStroke.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 4) {
        currentStroke.push(pt);
      }
    });

    const endStroke = () => {
      if (!drawing) return;
      drawing = false;
      if (currentStroke.length >= 4) {
        spawnCreature(currentStroke, penColor, true);
      }
      currentStroke = [];
    };
    canvas.addEventListener('pointerup', endStroke);
    canvas.addEventListener('pointercancel', endStroke);

    // Loop de animação
    let lastTime = performance.now();
    function tick(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      // Traço sendo desenhado agora
      if (currentStroke.length > 1) {
        ctx.save();
        ctx.strokeStyle = penColor;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        currentStroke.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.restore();
      }

      const marginLeft = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--margin-x')) || 64;

      // Criaturas vivas na folha
      creatures.forEach((c) => {
        if (!isPaused()) {
          c.phase += dt * 7;
          c.vy += 460 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;

          const floorY = groundY - c.h / 2 - c.leg;
          if (c.y >= floorY) {
            c.y = floorY;
            c.vy = -140 - Math.random() * 90;
          }
          if (c.x < marginLeft + c.w / 2) {
            c.x = marginLeft + c.w / 2;
            c.vx = Math.abs(c.vx);
          } else if (c.x > width - 30 - c.w / 2) {
            c.x = width - 30 - c.w / 2;
            c.vx = -Math.abs(c.vx);
          }
        }

        ctx.save();
        ctx.translate(c.x, c.y);
        const tilt = Math.sin(c.phase) * 0.06;
        ctx.rotate(tilt);

        // Corpo desenhado
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        c.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();

        // Olhinhos fofos
        ctx.fillStyle = '#fffdf7';
        ctx.strokeStyle = '#1018ad';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(-6, -4, 4.5, 0, Math.PI * 2);
        ctx.arc(6, -4, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#1018ad';
        const lookX = c.vx >= 0 ? 1.2 : -1.2;
        ctx.beginPath();
        ctx.arc(-6 + lookX, -4, 2, 0, Math.PI * 2);
        ctx.arc(6 + lookX, -4, 2, 0, Math.PI * 2);
        ctx.fill();

        // Perninhas animadas
        const swing = Math.sin(c.phase * 1.4) * 5;
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-7, c.h / 2 - 2);
        ctx.lineTo(-9 + swing, c.h / 2 + c.leg);
        ctx.moveTo(7, c.h / 2 - 2);
        ctx.lineTo(9 - swing, c.h / 2 + c.leg);
        ctx.stroke();

        ctx.restore();
      });

      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------- 5. Ato 2: Quadro interativo "Cada aluno é único" ---------- */
  function initAutoStage() {
    const canvas = $('[data-auto-canvas]');
    const countEl = $('[data-auto-count]');
    const resetBtn = $('[data-auto-stamp]');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width = 0;
    let height = 0;
    let items = [];
    const palette = ['#1018ad', '#e3611a', '#1f7a34', '#7a3fb5', '#0e7490', '#d42a2f'];

    const syncBar = () => {
      const freed = items.filter((i) => i.freed).length;
      const copies = items.length - freed;
      if (countEl) {
        countEl.textContent = `${copies} ${copies === 1 ? 'cópia' : 'cópias'} · ${freed} ${freed === 1 ? 'traço livre' : 'traços livres'}`;
      }
    };

    const buildGrid = () => {
      items = [];
      const cols = width < 640 ? 4 : 8;
      const rows = width < 640 ? 4 : 3;
      const cellW = width / (cols + 1);
      const cellH = height / (rows + 1);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          items.push({
            homeX: cellW * (c + 1),
            homeY: cellH * (r + 1),
            x: cellW * (c + 1),
            y: cellH * (r + 1),
            vx: 0,
            vy: 0,
            freed: false,
            color: palette[(r * cols + c) % palette.length],
            kind: (r * cols + c) % 3,
            phase: Math.random() * Math.PI * 2
          });
        }
      }
      syncBar();
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildGrid();
    };
    resize();
    addEventListener('resize', resize);

    const freeNear = (px, py) => {
      let changed = false;
      items.forEach((it) => {
        if (!it.freed && Math.hypot(it.x - px, it.y - py) < 48) {
          it.freed = true;
          it.vx = (Math.random() - 0.5) * 90;
          it.vy = -50 - Math.random() * 50;
          changed = true;
        }
      });
      if (changed) {
        syncBar();
        sound.play('pop');
      }
    };

    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      freeNear(e.clientX - r.left, e.clientY - r.top);
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      freeNear(e.clientX - r.left, e.clientY - r.top);
    });
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        buildGrid();
        sound.play('click');
      });
    }

    let last = performance.now();
    function loop(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, width, height);

      items.forEach((it, idx) => {
        if (!isPaused()) {
          it.phase += dt * (it.freed ? 5 : 2.5);
          if (it.freed) {
            it.x += it.vx * dt;
            it.y += it.vy * dt;
            it.vy += 120 * dt;
            if (it.y > height - 38) {
              it.y = height - 38;
              it.vy = -80 - Math.random() * 60;
            }
            if (it.x < 34 || it.x > width - 34) it.vx *= -1;
          } else {
            it.x = it.homeX + Math.sin(now / 450 + idx * 0.2) * 4;
            it.y = it.homeY;
          }
        }

        ctx.save();
        ctx.translate(it.x, it.y);
        if (!it.freed) {
          // Cópia carimbada uniforme em vermelho apagado
          ctx.strokeStyle = '#b4575a';
          ctx.lineWidth = 2.2;
          ctx.strokeRect(-14, -18, 28, 36);
          ctx.beginPath();
          ctx.arc(0, -6, 6, 0, Math.PI * 2);
          ctx.moveTo(-7, 6);
          ctx.lineTo(7, 6);
          ctx.moveTo(-4, 14);
          ctx.lineTo(4, 14);
          ctx.stroke();
        } else {
          // Traço livre vivo e colorido
          ctx.rotate(Math.sin(it.phase) * 0.14);
          ctx.strokeStyle = it.color;
          ctx.fillStyle = '#fffdf7';
          ctx.lineWidth = 3;
          ctx.beginPath();
          if (it.kind === 0) {
            ctx.arc(0, 0, 18, 0, Math.PI * 2);
          } else if (it.kind === 1) {
            ctx.roundRect(-17, -17, 34, 34, 10);
          } else {
            ctx.moveTo(0, -21);
            ctx.lineTo(20, 15);
            ctx.lineTo(-20, 15);
            ctx.closePath();
          }
          ctx.fill();
          ctx.stroke();

          // Sorriso e olhinhos
          ctx.fillStyle = it.color;
          ctx.beginPath();
          ctx.arc(-5, -4, 2.2, 0, Math.PI * 2);
          ctx.arc(5, -4, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(0, 1, 7, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
        ctx.restore();
      });

      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  /* ---------- 6. Ato 3: Caderno de Espiral (Segmentos) ---------- */
  function initFlipbook() {
    const sheets = $$('[data-sheet]');
    const tabs = $$('[data-tab]');
    const prevBtn = $('[data-book-prev]');
    const nextBtn = $('[data-book-next]');
    const counter = $('[data-book-counter]');
    if (!sheets.length) return;

    let current = 0;

    const show = (index, scrollInto = false) => {
      current = (index + sheets.length) % sheets.length;
      sheets.forEach((s, i) => s.classList.toggle('is-active', i === current));
      const slug = sheets[current].dataset.sheet;
      const label = sheets[current].dataset.label || '';
      tabs.forEach((t) => {
        t.setAttribute('aria-current', t.dataset.tab === slug ? 'true' : 'false');
      });
      if (counter) {
        const num = String(current + 1).padStart(2, '0');
        const total = String(sheets.length).padStart(2, '0');
        counter.textContent = `p. ${num} de ${total} · ${label}`;
      }
      if (scrollInto) {
        const flipbook = $('[data-flipbook]');
        flipbook?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      }
    };

    tabs.forEach((t) => {
      t.addEventListener('click', (e) => {
        e.preventDefault();
        const idx = sheets.findIndex((s) => s.dataset.sheet === t.dataset.tab);
        if (idx !== -1) {
          show(idx, true);
          sound.play('flip');
        }
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        show(current - 1);
        sound.play('flip');
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        show(current + 1);
        sound.play('flip');
      });
    }
    show(0);
  }

  /* ---------- 7. Ato 4: Elenco com pulo, flash e modal da galeria ---------- */
  function initCastAndGallery() {
    const cast = $('[data-cast]');
    const figures = $$('.cast__line li');
    if (cast && figures.length) {
      figures.forEach((li) => {
        const btn = $('.figure', li);
        if (!btn) return;
        btn.addEventListener('click', () => {
          figures.forEach((o) => o.classList.remove('is-on'));
          li.classList.add('is-on');

          const castRect = cast.getBoundingClientRect();
          const btnRect = btn.getBoundingClientRect();
          cast.style.setProperty('--flash-x', `${btnRect.left + btnRect.width / 2 - castRect.left}px`);
          cast.style.setProperty('--flash-y', `${btnRect.top + btnRect.height / 2 - castRect.top}px`);
          cast.classList.remove('is-flash');
          void cast.offsetWidth;
          cast.classList.add('is-flash');
          sound.play('pop');
          setTimeout(() => li.classList.remove('is-on'), 1800);
        });
      });
    }

    const modal = $('[data-photo-modal]');
    const modalImg = $('[data-modal-img]');
    const modalCap = $('[data-modal-cap]');
    const modalClose = $('[data-modal-close]');
    if (!modal || !modalImg || !modalCap) return;

    $$('[data-photo].cast-more__btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        modalImg.src = btn.dataset.photo || '';
        modalImg.alt = btn.dataset.cap || '';
        modalCap.textContent = btn.dataset.cap || '';
        modal.showModal();
        sound.play('click');
      });
    });

    if (modalClose) modalClose.addEventListener('click', () => modal.close());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.close();
    });
  }

  /* ---------- 8. Ato 5: Comparador com lápis ---------- */
  function initCompare() {
    const root = $('[data-compare]');
    if (!root) return;
    const frame = $('[data-compare-frame]', root);
    const renderImg = $('[data-compare-render]', root);
    const doodleImg = $('[data-compare-doodle]', root);
    const range = $('[data-compare-range]', root);
    const btns = $$('.compare__maps button', root);
    if (!frame || !renderImg || !doodleImg || !range) return;

    let pos = 50;
    let dragging = false;

    const setPos = (nextPos, prevPos = pos) => {
      pos = Math.max(4, Math.min(96, nextPos));
      const lean = Math.max(-10, Math.min(10, (pos - prevPos) * 1.4));
      frame.style.setProperty('--pos', `${pos}%`);
      frame.style.setProperty('--lean', `${lean}deg`);
      range.value = String(Math.round(pos));
    };

    const updateFromClientX = (clientX) => {
      const r = frame.getBoundingClientRect();
      const pct = ((clientX - r.left) / r.width) * 100;
      setPos(pct, pos);
    };

    frame.addEventListener('pointerdown', (e) => {
      dragging = true;
      frame.setPointerCapture(e.pointerId);
      updateFromClientX(e.clientX);
    });
    frame.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      updateFromClientX(e.clientX);
    });
    const stopDrag = () => {
      dragging = false;
      frame.style.setProperty('--lean', '0deg');
    };
    frame.addEventListener('pointerup', stopDrag);
    frame.addEventListener('pointercancel', stopDrag);

    range.addEventListener('input', () => setPos(Number(range.value), pos));

    btns.forEach((btn) => {
      btn.addEventListener('click', () => {
        btns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        const photo = btn.dataset.photo;
        const alt = btn.dataset.alt || '';
        if (photo) {
          renderImg.src = photo;
          renderImg.alt = alt;
          doodleImg.src = photo;
        }
        sound.play('flip');
      });
    });
  }

  /* ---------- 9. Ato 6: Aviões de papel entre as duas escolas ---------- */
  function initPaperPlanes() {
    const canvas = $('[data-margins-canvas]');
    const toast = $('[data-plane-toast]');
    const toastTitle = $('[data-plane-title]');
    const toastBody = $('[data-plane-body]');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const notes = [
      { title: 'Ensino Médio 2027', body: 'Autorizado! Nova parceria com o GGE Sistema de Ensino no Colégio São Domingos.' },
      { title: '40 Anos de História', body: 'Desde 1986 transformando vidas em Arcoverde-PE com mais de 1.000 alunos.' },
      { title: 'Programa Bilíngue Macmillan', body: 'Imersão na língua inglesa desde a Educação Infantil em ambas as escolas.' },
      { title: '6.601 livros lidos!', body: 'Meta superada pelos nossos alunos na plataforma Árvore de Livros no 1º semestre.' },
      { title: '1º Lugar no IFPE', body: 'Nossos estudantes brilhando nos processos seletivos e vestibulares!' },
      { title: 'Nota 4,8★ no Google', body: 'Reconhecimento real das famílias de Arcoverde e região.' }
    ];

    let width = 0;
    let height = 0;
    const planes = [];
    let dragStart = null;
    let toastTimer = null;

    const showToast = (note) => {
      if (!toast || !toastTitle || !toastBody) return;
      toastTitle.textContent = note.title;
      toastBody.textContent = note.body;
      toast.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toast.hidden = true; }, 4500);
      sound.play('pop');
    };

    const spawnPlane = (fromLeft = Math.random() > 0.5, customStart = null, customVel = null) => {
      const note = notes[Math.floor(Math.random() * notes.length)];
      const x = customStart ? customStart.x : (fromLeft ? 80 : width - 80);
      const y = customStart ? customStart.y : (height * (0.25 + Math.random() * 0.45));
      const vx = customVel ? customVel.vx : (fromLeft ? 95 + Math.random() * 65 : -(95 + Math.random() * 65));
      const vy = customVel ? customVel.vy : (-30 + Math.random() * 20);
      planes.push({ x, y, vx, vy, note, phase: Math.random() * Math.PI * 2 });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    addEventListener('resize', resize);

    for (let i = 0; i < 4; i++) {
      spawnPlane(i % 2 === 0, { x: width * (0.2 + i * 0.2), y: height * (0.35 + (i % 2) * 0.15) });
    }

    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;

      // Clicar em um avião existente abre seu bilhete
      const hit = planes.find((p) => Math.hypot(p.x - px, p.y - py) < 34);
      if (hit) {
        showToast(hit.note);
        return;
      }
      dragStart = { x: px, y: py };
    });

    canvas.addEventListener('pointerup', (e) => {
      if (!dragStart) return;
      const r = canvas.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      const dx = px - dragStart.x;
      const dy = py - dragStart.y;
      if (Math.hypot(dx, dy) > 18) {
        spawnPlane(dx >= 0, dragStart, {
          vx: Math.max(-240, Math.min(240, dx * 1.4)),
          vy: Math.max(-140, Math.min(80, dy * 1.1))
        });
        sound.play('flip');
      }
      dragStart = null;
    });

    let last = performance.now();
    function loop(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, width, height);

      for (let i = planes.length - 1; i >= 0; i--) {
        const p = planes[i];
        if (!isPaused()) {
          p.phase += dt * 3.5;
          p.x += p.vx * dt;
          p.y += (p.vy + Math.sin(p.phase) * 26) * dt;
          if (p.x < -60 || p.x > width + 60 || p.y < -60 || p.y > height + 60) {
            planes.splice(i, 1);
            spawnPlane(Math.random() > 0.5);
            continue;
          }
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        const angle = Math.atan2(p.vy + Math.sin(p.phase) * 20, p.vx);
        ctx.rotate(angle);
        ctx.fillStyle = '#fffdf7';
        ctx.strokeStyle = '#1018ad';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-16, -12);
        ctx.lineTo(-10, 0);
        ctx.lineTo(-16, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-10, 0);
        ctx.stroke();
        ctx.restore();
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  /* ---------- 10. Lema "40 ANOS" e formulário WhatsApp ---------- */
  function initMottoAndForm() {
    const note = $('[data-apenas-pense]');
    let noteTimer = null;
    $$('[data-infinity]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!note) return;
        note.hidden = false;
        sound.play('pop');
        clearTimeout(noteTimer);
        noteTimer = setTimeout(() => { note.hidden = true; }, 3700);
      });
    });

    const form = $('[data-visit-form]');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const resp = String(fd.get('responsavel') || '').trim();
        const phoneTarget = String(fd.get('unidade') || '5587991622884');
        const serie = String(fd.get('serie') || '');
        const tel = String(fd.get('telefone') || '').trim();
        const schoolName = phoneTarget === '5587991622884' ? 'Colégio São Domingos' : 'Escola Harmonia';
        const msg = `Olá! Meu nome é ${resp} (${tel}). Gostaria de agendar uma visita / saber mais sobre matrículas para ${serie} no ${schoolName}.`;
        window.open(`https://wa.me/${phoneTarget}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
      });
    }
  }

  /* ---------- Inicialização ---------- */
  initChrome();
  initReveal();
  initHeroAndDoodles();
  initAutoStage();
  initFlipbook();
  initCastAndGallery();
  initCompare();
  initPaperPlanes();
  initMottoAndForm();
})();
