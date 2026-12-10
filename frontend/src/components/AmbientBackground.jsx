import React, { useEffect, useRef } from 'react';

// Latar belakang animasi abstrak yang hidup (60fps Canvas 2D + lapisan aurora CSS):
//  - Gelombang aurora cair (emerald, sage/jade, champagne gold)
//  - Jaringan node & rute geometris bergerak pelan (tema Graph SampahKu) dengan pulsa emas mengalir
//  - Cincin orbit tipis & respons halus terhadap gerakan kursor
// Otomatis diam di satu frame rapi bila user mengaktifkan prefers-reduced-motion.
export default function AmbientBackground({ theme = 'light' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark = theme === 'dark';
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = mq.matches;
    const onMq = (e) => { reduced = e.matches; };
    mq.addEventListener?.('change', onMq);

    let w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999 };

    // Node jaringan abstrak + pulsa berjalan di atas edge + bentuk geometris melayang
    const nodes = [];
    const pulses = [];
    const shapes = [
      { rx: 0.08, ry: 0.42, size: 22, sides: 6, speed: 0.00032, drift: 18, gold: true },
      { rx: 0.92, ry: 0.30, size: 26, sides: 6, speed: -0.00026, drift: 22, gold: false },
      { rx: 0.14, ry: 0.82, size: 18, sides: 4, speed: 0.00036, drift: 16, gold: false },
      { rx: 0.88, ry: 0.84, size: 20, sides: 6, speed: -0.0003, drift: 20, gold: true },
      { rx: 0.48, ry: 0.90, size: 16, sides: 3, speed: 0.00028, drift: 14, gold: true },
    ];
    const rings = [
      { rx: 0.14, ry: 0.24, r: 200, speed: 0.0002, dash: [8, 12], gold: false },
      { rx: 0.86, ry: 0.68, r: 250, speed: -0.00016, dash: [14, 16], gold: true },
      { rx: 0.54, ry: 0.12, r: 145, speed: 0.00024, dash: [5, 10], gold: true },
      { rx: 0.30, ry: 0.78, r: 165, speed: -0.00019, dash: [6, 12], gold: false },
    ];

    function seedNodes() {
      nodes.length = 0;
      const count = Math.min(58, Math.max(30, Math.floor((w * h) / 26000)));
      for (let i = 0; i < count; i++) {
        const isGold = i % 3 === 0;
        nodes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.42,
          vy: (Math.random() - 0.5) * 0.42,
          r: isGold ? 2.2 + Math.random() * 1.8 : 1.7 + Math.random() * 1.6,
          gold: isGold,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedNodes();
    }

    const onMove = (e) => { mouse.tx = e.clientX; mouse.ty = e.clientY; };
    const onLeave = () => { mouse.tx = -9999; mouse.ty = -9999; };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);

    let rafId = 0;
    let lastPulseSpawn = 0;

    function draw(now) {
      ctx.clearRect(0, 0, w, h);

      // Smooth cursor tracking
      if (mouse.tx > -5000) {
        if (mouse.x < -5000) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
        mouse.x += (mouse.tx - mouse.x) * 0.08;
        mouse.y += (mouse.ty - mouse.y) * 0.08;
      } else {
        mouse.x = -9999; mouse.y = -9999;
      }

      // 1. Gelombang abstrak berlayer (flowing topological ribbons)
      const waveConfigs = [
        { amp: 46, freq: 0.0022, yBase: h * 0.22, speed: 0.00048, color: isDark ? 'rgba(52,211,153,0.18)' : 'rgba(11,61,46,0.13)', width: 1.6 },
        { amp: 60, freq: 0.0017, yBase: h * 0.50, speed: -0.0004, color: isDark ? 'rgba(217,188,116,0.19)' : 'rgba(184,142,56,0.19)', width: 1.5 },
        { amp: 40, freq: 0.0028, yBase: h * 0.76, speed: 0.00054, color: isDark ? 'rgba(16,185,129,0.16)' : 'rgba(21,128,61,0.12)', width: 1.3 },
        { amp: 34, freq: 0.0020, yBase: h * 0.36, speed: 0.00034, color: isDark ? 'rgba(230,201,122,0.12)' : 'rgba(184,142,56,0.12)', width: 1.1 },
      ];
      for (const wc of waveConfigs) {
        ctx.beginPath();
        for (let x = -40; x <= w + 40; x += 28) {
          const y = wc.yBase
            + Math.sin(x * wc.freq + now * wc.speed) * wc.amp
            + Math.cos(x * wc.freq * 0.55 - now * wc.speed * 0.7) * (wc.amp * 0.45);
          if (x === -40) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = wc.color;
        ctx.lineWidth = wc.width;
        ctx.stroke();
      }

      // 2. Cincin geometris berputar pelan (sirkular)
      for (const rg of rings) {
        const cx = w * rg.rx;
        const cy = h * rg.ry;
        const rot = reduced ? 0 : now * rg.speed;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.setLineDash(rg.dash);
        ctx.beginPath();
        ctx.arc(0, 0, rg.r, 0, Math.PI * 2);
        ctx.strokeStyle = rg.gold
          ? (isDark ? 'rgba(217,188,116,0.18)' : 'rgba(184,142,56,0.19)')
          : (isDark ? 'rgba(52,211,153,0.16)' : 'rgba(11,61,46,0.12)');
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }

      // 2b. Poligon geometris melayang pelan di pinggir layar
      ctx.setLineDash([]);
      for (let sIdx = 0; sIdx < shapes.length; sIdx++) {
        const sh = shapes[sIdx];
        const sx = w * sh.rx + (reduced ? 0 : Math.cos(now * 0.0004 + sIdx) * sh.drift);
        const sy = h * sh.ry + (reduced ? 0 : Math.sin(now * 0.0005 + sIdx * 1.4) * sh.drift);
        const rot = reduced ? 0 : now * sh.speed;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.beginPath();
        for (let k = 0; k < sh.sides; k++) {
          const ang = (k / sh.sides) * Math.PI * 2;
          const px = Math.cos(ang) * sh.size;
          const py = Math.sin(ang) * sh.size;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = sh.gold
          ? (isDark ? 'rgba(230,201,122,0.22)' : 'rgba(184,142,56,0.24)')
          : (isDark ? 'rgba(52,211,153,0.20)' : 'rgba(11,61,46,0.16)');
        ctx.fillStyle = sh.gold
          ? (isDark ? 'rgba(230,201,122,0.04)' : 'rgba(201,169,97,0.06)')
          : (isDark ? 'rgba(16,185,129,0.05)' : 'rgba(21,128,61,0.045)');
        ctx.lineWidth = 1.2;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 3. Update posisi node & gambar edge graf hidup
      const linkDist = Math.min(185, Math.max(130, w * 0.13));
      const activeEdges = [];

      for (const n of nodes) {
        if (!reduced) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < -30) n.x = w + 30;
          if (n.x > w + 30) n.x = -30;
          if (n.y < -30) n.y = h + 30;
          if (n.y > h + 30) n.y = -30;
        }
      }

      ctx.setLineDash([]);
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x, dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < linkDist) {
            const alpha = (1 - dist / linkDist) * (isDark ? 0.27 : 0.19);
            const isGoldEdge = a.gold && b.gold;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = isGoldEdge
              ? (isDark ? `rgba(230,201,122,${alpha * 1.25})` : `rgba(184,142,56,${alpha * 1.3})`)
              : (isDark ? `rgba(52,211,153,${alpha})` : `rgba(11,61,46,${alpha})`);
            ctx.lineWidth = isGoldEdge ? 1.2 : 0.9;
            ctx.stroke();
            if (activeEdges.length < 36) activeEdges.push([a, b]);
          }
        }
        // Garis interaksi lembut ke kursor
        if (mouse.x > -5000) {
          const md = Math.hypot(a.x - mouse.x, a.y - mouse.y);
          if (md < 175) {
            const ma = (1 - md / 175) * (isDark ? 0.36 : 0.24);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.strokeStyle = isDark ? `rgba(230,201,122,${ma})` : `rgba(21,128,61,${ma})`;
            ctx.lineWidth = 1.1;
            ctx.stroke();
          }
        }
      }

      // 4. Pulsa cahaya emas berjalan sepanjang edge graf (idle life)
      if (!reduced && now - lastPulseSpawn > 650 && activeEdges.length > 0 && pulses.length < 10) {
        const [from, to] = activeEdges[Math.floor(Math.random() * activeEdges.length)];
        pulses.push({ from, to, t: 0, speed: 0.008 + Math.random() * 0.008 });
        lastPulseSpawn = now;
      }
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.t += p.speed;
        if (p.t >= 1) { pulses.splice(i, 1); continue; }
        const px = p.from.x + (p.to.x - p.from.x) * p.t;
        const py = p.from.y + (p.to.y - p.from.y) * p.t;
        const glow = ctx.createRadialGradient(px, py, 0, px, py, 9);
        glow.addColorStop(0, isDark ? 'rgba(245,232,195,0.92)' : 'rgba(184,142,56,0.82)');
        glow.addColorStop(1, 'rgba(201,169,97,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Titik node berkilau pelan
      for (const n of nodes) {
        const pulse = reduced ? 1 : 0.72 + Math.sin(now * 0.0022 + n.phase) * 0.28;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = n.gold
          ? (isDark ? `rgba(230,201,122,${0.66 * pulse})` : `rgba(184,142,56,${0.60 * pulse})`)
          : (isDark ? `rgba(52,211,153,${0.56 * pulse})` : `rgba(11,61,46,${0.40 * pulse})`);
        ctx.fill();
      }

      // 6. Aura kursor halus
      if (mouse.x > -5000) {
        const mg = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 140);
        mg.addColorStop(0, isDark ? 'rgba(52,211,153,0.11)' : 'rgba(201,169,97,0.11)');
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 140, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduced) rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      mq.removeEventListener?.('change', onMq);
    };
  }, [theme]);

  return (
    <div className="ambient-bg" aria-hidden="true">
      <div className="amb-blob b1" />
      <div className="amb-blob b2" />
      <div className="amb-blob b3" />
      <div className="amb-blob b4" />
      <canvas ref={canvasRef} className="amb-canvas" />
    </div>
  );
}
