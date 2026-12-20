// 3-Template Interactive Particle Engine
// - light: Soft sky-blue/violet motes + starlight connections
// - frozen: Crimson Eclipse ice crystals + burgundy/gold embers + crystalline rays
// - sand: Drifting golden desert sand grains + gentle swirl vortex near cursor
export function initParticleEngine() {
  const canvas = document.getElementById('ambientCanvas');
  if (!canvas) return { setReduced: () => {} };
  const ctx = canvas.getContext('2d');

  let width = 0;
  let height = 0;
  let particles = [];
  let reducedMotion =
    localStorage.getItem('lyn_reduced_motion') === 'true' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const mouse = { x: -9999, y: -9999, active: false };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = document.documentElement.clientWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildParticles();
  }

  function buildParticles() {
    const count = Math.min(110, Math.max(55, Math.floor((width * height) / 15000)));
    particles = Array.from({ length: count }, (_, i) => {
      const hx = Math.random() * width;
      const hy = Math.random() * height;
      const kind = i % 7 === 0 ? 'accent' : i % 3 === 0 ? 'crystal' : 'soft';
      return {
        hx,
        hy,
        x: hx,
        y: hy,
        r: kind === 'accent' ? 1.8 + Math.random() * 1.2 : kind === 'crystal' ? 1.3 + Math.random() * 1.0 : 0.8 + Math.random() * 0.8,
        alpha: 0.24 + Math.random() * 0.50,
        phase: Math.random() * Math.PI * 2,
        speed: 0.004 + Math.random() * 0.006,
        kind
      };
    });
  }

  function drawFrame() {
    ctx.clearRect(0, 0, width, height);
    if (reducedMotion) return;

    const theme = document.documentElement.getAttribute('data-theme') || 'frozen';
    const connectDist = theme === 'sand' ? 132 : 142;
    const maxPull = theme === 'sand' ? 18 : 15;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.phase += p.speed;

      // Sand drifts slightly more horizontally like desert wind
      const driftX = p.hx + Math.cos(p.phase) * (theme === 'sand' ? 7 : 4);
      const driftY = p.hy + Math.sin(p.phase * 0.85) * (theme === 'sand' ? 2.5 : 4);

      let targetX = driftX;
      let targetY = driftY;

      if (mouse.active) {
        const dx = mouse.x - p.hx;
        const dy = mouse.y - p.hy;
        const dist = Math.hypot(dx, dy);
        if (dist < connectDist && dist > 1) {
          const factor = 1 - dist / connectDist;
          if (theme === 'sand') {
            // Subtle tangential sand-swirl around cursor
            const nx = dx / dist;
            const ny = dy / dist;
            targetX = driftX + (nx * 0.6 - ny * 0.8) * factor * maxPull;
            targetY = driftY + (ny * 0.6 + nx * 0.8) * factor * maxPull;
          } else {
            targetX = driftX + (dx / dist) * factor * maxPull;
            targetY = driftY + (dy / dist) * factor * maxPull;
          }

          const lineAlpha = factor * (theme === 'light' ? 0.24 : 0.28);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouse.x, mouse.y);
          if (theme === 'light') {
            ctx.strokeStyle = `rgba(99, 102, 241, ${lineAlpha.toFixed(3)})`;
          } else if (theme === 'sand') {
            ctx.strokeStyle = `rgba(243, 196, 118, ${(lineAlpha * 0.72).toFixed(3)})`;
          } else {
            ctx.strokeStyle =
              p.kind === 'accent'
                ? `rgba(205, 52, 92, ${lineAlpha.toFixed(3)})`
                : `rgba(124, 232, 255, ${(lineAlpha * 0.88).toFixed(3)})`;
          }
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }

      p.x += (targetX - p.x) * 0.03;
      p.y += (targetY - p.y) * 0.03;

      const twinkle = 0.72 + 0.28 * Math.sin(p.phase * 2.1);
      const a = (p.alpha * twinkle).toFixed(3);

      ctx.beginPath();
      if (theme === 'light') {
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.kind === 'accent' ? `rgba(139, 92, 246, ${(a * 0.65).toFixed(3)})` : `rgba(59, 130, 246, ${(a * 0.58).toFixed(3)})`;
      } else if (theme === 'sand') {
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.kind === 'accent' ? `rgba(217, 119, 54, ${(a * 0.85).toFixed(3)})` : `rgba(243, 196, 118, ${(a * 0.8).toFixed(3)})`;
      } else if (p.kind === 'crystal') {
        ctx.moveTo(p.x, p.y - p.r * 1.45);
        ctx.lineTo(p.x + p.r, p.y);
        ctx.lineTo(p.x, p.y + p.r * 1.45);
        ctx.lineTo(p.x - p.r, p.y);
        ctx.closePath();
        ctx.fillStyle = `rgba(168, 238, 255, ${a})`;
      } else if (p.kind === 'accent') {
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = i % 14 === 0 ? `rgba(223, 190, 120, ${(a * 0.85).toFixed(3)})` : `rgba(195, 38, 78, ${(a * 0.85).toFixed(3)})`;
      } else {
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(230, 220, 235, ${(a * 0.7).toFixed(3)})`;
      }
      ctx.fill();
    }

    requestAnimationFrame(drawFrame);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
  }, { passive: true });
  window.addEventListener('mouseleave', () => {
    mouse.active = false;
  });

  resize();
  if (!reducedMotion) drawFrame();

  return {
    isReduced: () => reducedMotion,
    setReduced(val) {
      reducedMotion = !!val;
      localStorage.setItem('lyn_reduced_motion', String(reducedMotion));
      if (reducedMotion) {
        ctx.clearRect(0, 0, width, height);
      } else {
        drawFrame();
      }
    }
  };
}
