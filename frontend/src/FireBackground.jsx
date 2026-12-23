import React, { useEffect, useRef, useState } from 'react';

/*
 * Fondo de fuego para todo el sitio público:
 *  1. un lecho de carbón encendido al pie de la pantalla, que late despacio;
 *  2. chispas de lava que suben y se apagan;
 *  3. ceniza gris que flota hacia arriba, más lenta y más grande.
 * Los colores salen de los tokens (tokens.css). Se detiene con el botón,
 * con la pestaña oculta y con "reducir movimiento" (allí queda un cuadro quieto).
 */

const PAUSE_KEY = 'festin-fuego-pausado';

function readTokens() {
  const css = getComputedStyle(document.documentElement);
  const get = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
  return {
    lava: get('--color-accent-2', 'orange'),
    blood: get('--color-accent', 'darkred'),
    ember: get('--color-ember-core', 'gold'),
    ash: get('--color-muted', 'gray'),
    coal: get('--color-field', 'black'),
  };
}

// Ruido suave y barato: suma de senos con fases propias
const wave = (t, a, b) => (Math.sin(t * a + b) + Math.sin(t * a * 1.7 + b * 2.3)) / 2;

export default function FireBackground() {
  const canvasRef = useRef(null);
  const [paused, setPaused] = useState(() => {
    try { return localStorage.getItem(PAUSE_KEY) === '1'; } catch { return false; }
  });
  const pausedRef = useRef(paused);
  const resumeRef = useRef(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const color = readTokens();
    let w = 0, h = 0, dpr = 1, sparks = [], ashes = [];
    let frame = 0, running = false, last = 0;

    const rand = (a, b) => a + Math.random() * (b - a);

    function makeSpark(initial) {
      return {
        x: rand(0, w), y: initial ? rand(h * 0.2, h) : h - rand(0, h * 0.12),
        r: rand(0.7, 2.1), vy: rand(0.6, 1.7), drift: rand(-0.35, 0.35), phase: rand(0, 6.28),
        life: initial ? rand(0.2, 1) : 1, decay: rand(0.0018, 0.0042),
        hot: Math.random() < 0.35,
      };
    }
    function makeAsh(initial) {
      return {
        x: rand(0, w), y: initial ? rand(0, h) : h + rand(0, 40),
        r: rand(1.2, 3.4), vy: rand(0.18, 0.55), drift: rand(-0.25, 0.25), phase: rand(0, 6.28),
        spin: rand(0.004, 0.012), alpha: rand(0.12, 0.32),
      };
    }

    const off = (cw, ch) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(cw * dpr)); c.height = Math.max(1, Math.round(ch * dpr)); const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, x]; };
    let bedBase = null, bedHot = [], bedH = 0, spriteLava = null, spriteCore = null;

    // Un trozo de carbón: polígono irregular
    function lumpPath(x2, c) {
      x2.beginPath();
      c.pts.forEach(([px, py], i) => (i ? x2.lineTo(px, py) : x2.moveTo(px, py)));
      x2.closePath();
    }

    function buildSprites() {
      const make = (inner) => {
        const [c, x2] = off(24, 24);
        const g = x2.createRadialGradient(12, 12, 0, 12, 12, 12);
        g.addColorStop(0, inner); g.addColorStop(0.25, color.lava); g.addColorStop(0.6, color.blood); g.addColorStop(1, 'transparent');
        x2.fillStyle = g; x2.fillRect(0, 0, 24, 24);
        return c;
      };
      spriteCore = make(color.ember);
      spriteLava = make(color.lava);
    }

    // El lecho se dibuja una vez: cuerpos oscuros, y en dos capas el calor de las grietas
    function buildBed() {
      const small = w < 640;
      bedH = small ? 56 : 78;
      const size = small ? 20 : 26;
      const lumps = [];
      for (let row = 0; row < 3; row++) {
        const count = Math.ceil(w / (size * 1.35)) + 2;
        for (let i = 0; i < count; i++) {
          const cx = i * size * 1.35 + rand(-8, 8) + (row % 2) * size * 0.6 - size;
          const cy = bedH - row * size * 0.55 - rand(0, 10) + 6;
          const r = rand(size * 0.7, size * 1.15);
          const pts = Array.from({ length: 9 }, (_, k) => {
            const a = (k / 9) * Math.PI * 2;
            const rr = r * rand(0.72, 1.08);
            return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.62];
          });
          lumps.push({ cx, cy, r, pts, group: Math.floor(rand(0, 3)), heat: rand(0.5, 1), row });
        }
      }
      lumps.sort((a, b) => b.row - a.row);

      const [base, bx] = off(w, bedH);
      for (const c of lumps) {
        bx.fillStyle = color.coal; lumpPath(bx, c); bx.fill();
        // Brasa que asoma por debajo, siempre algo encendida
        bx.save(); lumpPath(bx, c); bx.clip();
        const ember = bx.createRadialGradient(c.cx, c.cy + c.r * 0.5, 0, c.cx, c.cy + c.r * 0.5, c.r * 1.1);
        ember.addColorStop(0, color.blood); ember.addColorStop(1, 'transparent');
        bx.globalAlpha = 0.55; bx.fillStyle = ember; bx.fillRect(c.cx - c.r, c.cy - c.r, c.r * 2, c.r * 2);
        bx.restore(); bx.globalAlpha = 1;
      }
      bedBase = base;

      bedHot = [0, 1, 2].map((group) => {
        const [hot, hx] = off(w, bedH);
        hx.globalCompositeOperation = 'lighter';
        for (const c of lumps.filter((l) => l.group === group)) {
          hx.save(); lumpPath(hx, c); hx.clip();
          const core = hx.createRadialGradient(c.cx, c.cy, 0, c.cx, c.cy, c.r);
          core.addColorStop(0, color.ember); core.addColorStop(0.35, color.lava); core.addColorStop(0.8, color.blood); core.addColorStop(1, 'transparent');
          hx.globalAlpha = 0.55 * c.heat; hx.fillStyle = core; hx.fillRect(c.cx - c.r, c.cy - c.r, c.r * 2, c.r * 2);
          // Grietas: líneas finas al rojo vivo
          hx.globalAlpha = 0.6 * c.heat; hx.strokeStyle = color.lava; hx.lineWidth = 0.8; hx.lineJoin = 'round';
          for (let k = 0; k < (c.heat > 0.75 ? 1 : 0); k++) {
            hx.beginPath();
            let px = c.cx + rand(-c.r * 0.5, c.r * 0.5), py = c.cy + rand(-c.r * 0.3, c.r * 0.3);
            hx.moveTo(px, py);
            for (let j = 0; j < 2; j++) { px += rand(-c.r * 0.4, c.r * 0.4); py += rand(-c.r * 0.12, c.r * 0.12); hx.lineTo(px, py); }
            hx.stroke();
          }
          hx.restore();
        }
        return hot;
      });
    }

    function layout() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const small = w < 640;
      buildSprites();
      buildBed();
      sparks = Array.from({ length: small ? 34 : 70 }, () => makeSpark(true));
      ashes = Array.from({ length: small ? 18 : 36 }, () => makeAsh(true));
    }

    function drawCoalBed(t) {
      // Resplandor que sube desde el carbón
      const breath = 0.75 + 0.25 * wave(t, 0.011, 0.4);
      const glowH = Math.min(h * 0.4, 360);
      const g = ctx.createLinearGradient(0, h, 0, h - glowH);
      ctx.globalAlpha = 0.3 * breath;
      g.addColorStop(0, color.lava);
      g.addColorStop(0.3, color.blood);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(0, h - glowH, w, glowH);

      ctx.globalAlpha = 1;
      ctx.drawImage(bedBase, 0, h - bedH, w, bedH);
      ctx.globalCompositeOperation = 'lighter';
      bedHot.forEach((layer, i) => {
        ctx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * wave(t, 0.018 + i * 0.006, i * 2.1));
        ctx.drawImage(layer, 0, h - bedH, w, bedH);
      });
      ctx.globalCompositeOperation = 'source-over';
    }

    function drawSparks(t, move) {
      ctx.globalCompositeOperation = 'lighter';
      for (const s of sparks) {
        if (move) {
          s.y -= s.vy;
          s.x += s.drift + Math.sin(t * 0.03 + s.phase) * 0.45;
          s.life -= s.decay;
          if (s.life <= 0 || s.y < -10) Object.assign(s, makeSpark(false));
        }
        const flicker = 0.7 + 0.3 * Math.sin(t * 0.25 + s.phase);
        ctx.globalAlpha = Math.max(0, s.life) * flicker;
        const size = s.r * 6;
        ctx.drawImage(s.hot ? spriteCore : spriteLava, s.x - size / 2, s.y - size / 2, size, size);
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    function drawAsh(t, move) {
      ctx.fillStyle = color.ash;
      for (const a of ashes) {
        if (move) {
          a.y -= a.vy;
          a.x += a.drift + Math.sin(t * 0.012 + a.phase) * 0.35;
          if (a.y < -20) Object.assign(a, makeAsh(false));
        }
        // Fade al acercarse arriba, como ceniza que se enfría y se pierde
        const fade = Math.min(1, a.y / (h * 0.5));
        ctx.globalAlpha = a.alpha * Math.max(0, fade);
        ctx.beginPath();
        ctx.ellipse(a.x, a.y, a.r, a.r * 0.55, t * a.spin + a.phase, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function draw(move) {
      ctx.clearRect(0, 0, w, h);
      drawAsh(frame, move);
      drawCoalBed(frame);
      drawSparks(frame, move);
      ctx.globalAlpha = 1;
    }

    function tick(now) {
      if (!running) return;
      // Ritmo estable de ~60 cuadros aunque la pantalla vaya a 120 Hz
      if (now - last >= 15) { last = now; frame++; draw(true); }
      requestAnimationFrame(tick);
    }

    function sync() {
      const shouldRun = !pausedRef.current && !reduce.matches && !document.hidden;
      if (shouldRun && !running) { running = true; requestAnimationFrame(tick); }
      if (!shouldRun) { running = false; draw(false); }
    }
    resumeRef.current = sync;

    layout();
    draw(false);
    sync();
    const onResize = () => { layout(); draw(false); };
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', sync);
    reduce.addEventListener?.('change', sync);
    return () => {
      running = false;
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', sync);
      reduce.removeEventListener?.('change', sync);
    };
  }, []);

  const toggle = () => {
    const next = !paused;
    setPaused(next);
    pausedRef.current = next;
    try { localStorage.setItem(PAUSE_KEY, next ? '1' : '0'); } catch {}
    resumeRef.current();
  };

  return <>
    <canvas ref={canvasRef} aria-hidden="true" className="fire-canvas" />
    <button type="button" className="btn-quiet fire-toggle" aria-pressed={paused} onClick={toggle}>
      {paused ? 'Avivar el fuego' : 'Pausar el fuego'}
    </button>
  </>;
}
