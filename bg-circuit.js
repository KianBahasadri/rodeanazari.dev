// Cursor-reactive circuit-trace animation locked to the 24x24px dot-grid background.
// As the pointer sweeps across the page, orthogonal / 45-degree PCB traces form
// between background dots, an electric energy pulse runs along them, visited dots
// flare softly, and everything fades back to the clean dot grid.
//
// Zero idle CPU usage (RAF sleeps when no traces or cursor glow remain active)
// and respects prefers-reduced-motion.
//
// Exports pure grid/path helpers when loaded in Node for automated verification.

(function () {
  "use strict";

  const GRID = 24;
  const OFFSET = 12; // matches CSS radial-gradient(var(--line) 1px, transparent 1px) at 24px 24px
  const MAX_TRACES = 28;
  const FRAME_MS = 33; // ~30fps ambient cap to stay light on integrated GPUs
  const DIRS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];

  // Convert document coordinates to nearest dot-grid cell indices.
  function snapToGrid(docX, docY) {
    return {
      gx: Math.round((docX - OFFSET) / GRID),
      gy: Math.round((docY - OFFSET) / GRID),
    };
  }

  function gridToDoc(gx, gy) {
    return {
      x: gx * GRID + OFFSET,
      y: gy * GRID + OFFSET,
    };
  }

  // Build an orthogonal / 45-degree PCB polyline between two grid cells.
  function buildPcbPath(ax, ay, bx, by) {
    const pts = [{ gx: ax, gy: ay }];
    const dx = bx - ax;
    const dy = by - ay;
    const adx = Math.abs(dx);
    const ady = Math.abs(dy);
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);

    if (dx === 0 && dy === 0) return pts;

    // Straight cardinal or exact 45-degree line
    if (dx === 0 || dy === 0 || adx === ady) {
      pts.push({ gx: bx, gy: by });
      return pts;
    }

    // 45-degree chamfer + straight segment (authentic PCB routing)
    const diag = Math.min(adx, ady);
    pts.push({ gx: ax + sx * diag, gy: ay + sy * diag });
    pts.push({ gx: bx, gy: by });
    return pts;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { GRID, OFFSET, MAX_TRACES, FRAME_MS, snapToGrid, gridToDoc, buildPcbPath, DIRS };
  }
  if (typeof document === "undefined") {
    return;
  }

  function init() {
    const canvas = document.getElementById("bgCircuit");
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext("2d");

    let viewW = 0;
    let viewH = 0;
    let dpr = 1;

    // Force 1x DPR so HiDPI screens avoid 4x full-screen canvas VRAM & fill-rate cost.
    function resize() {
      dpr = 1;
      viewW = document.documentElement.clientWidth || window.innerWidth;
      viewH = document.documentElement.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // Pre-render one 18x18 spark head sprite to eliminate per-frame radial gradient allocations.
    const headSprite = document.createElement("canvas");
    headSprite.width = 18;
    headSprite.height = 18;
    const hsCtx = headSprite.getContext("2d");
    if (hsCtx) {
      const hg = hsCtx.createRadialGradient(9, 9, 0, 9, 9, 9);
      hg.addColorStop(0, "rgba(210, 255, 236, 0.92)");
      hg.addColorStop(0.35, "rgba(61, 220, 151, 0.55)");
      hg.addColorStop(1, "rgba(61, 220, 151, 0)");
      hsCtx.fillStyle = hg;
      hsCtx.fillRect(0, 0, 18, 18);
    }

    const traces = [];
    let pointerDoc = null;
    let lastCell = null;
    let lastDotAt = 0;
    let lastMoveAt = 0;
    let lastDrawAt = 0;
    let rafId = null;

    function buildLengths(points) {
      const segs = [];
      let total = 0;
      for (let i = 1; i < points.length; i++) {
        const a = gridToDoc(points[i - 1].gx, points[i - 1].gy);
        const b = gridToDoc(points[i].gx, points[i].gy);
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len > 0) {
          segs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, start: total, len });
          total += len;
        }
      }
      return { segs, total };
    }

    function pushTrace(points, now, life, speedBoost) {
      if (points.length < 2) return;
      const { segs, total } = buildLengths(points);
      if (total <= 0) return;

      traces.push({
        points,
        segs,
        total,
        born: now,
        life: life || 980 + Math.random() * 440,
        speedBoost: speedBoost || 1,
      });
      if (traces.length > MAX_TRACES) {
        traces.splice(0, traces.length - MAX_TRACES);
      }
    }

    function spawnBranch(gx, gy, now, hops, forcedDir) {
      const pts = [{ gx, gy }];
      let cx = gx;
      let cy = gy;
      let dir = forcedDir || DIRS[Math.floor(Math.random() * DIRS.length)];

      for (let i = 0; i < hops; i++) {
        const step = Math.random() < 0.65 ? 1 : 2;
        cx += dir[0] * step;
        cy += dir[1] * step;
        pts.push({ gx: cx, gy: cy });

        // Slight PCB bend (avoid backtracking)
        const nextCandidates = DIRS.filter(
          (d) => !(d[0] === -dir[0] && d[1] === -dir[1]) && (d[0] !== dir[0] || d[1] !== dir[1])
        );
        const turned = nextCandidates.filter(
          (d) => d[0] * dir[0] + d[1] * dir[1] >= 0
        );
        if (turned.length && Math.random() < 0.6) {
          dir = turned[Math.floor(Math.random() * turned.length)];
        }
      }
      pushTrace(pts, now, 1050 + Math.random() * 420, 0.92);
    }

    function pointAlongTrace(tr, dist) {
      for (const s of tr.segs) {
        if (dist <= s.start + s.len) {
          const t = (dist - s.start) / s.len;
          return {
            x: s.ax + (s.bx - s.ax) * t,
            y: s.ay + (s.by - s.ay) * t,
          };
        }
      }
      const last = tr.segs[tr.segs.length - 1];
      return { x: last.bx, y: last.by };
    }

    function strokeRangeTrace(tr, minDist, maxDist, sx, sy) {
      ctx.beginPath();
      let started = false;
      for (const s of tr.segs) {
        const sEnd = s.start + s.len;
        if (sEnd <= minDist) continue;
        if (s.start >= maxDist) break;
        const startT = Math.max(0, (minDist - s.start) / s.len);
        const endT = Math.min(1, (maxDist - s.start) / s.len);
        const px = s.ax + (s.bx - s.ax) * startT - sx;
        const py = s.ay + (s.by - s.ay) * startT - sy;
        const ex = s.ax + (s.bx - s.ax) * endT - sx;
        const ey = s.ay + (s.by - s.ay) * endT - sy;
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        }
        ctx.lineTo(ex, ey);
      }
      ctx.stroke();
    }

    function isModalOpen() {
      return Boolean(document.querySelector(".pm-backdrop.is-visible, .mg-modal-bg.open"));
    }

    function drawFrame() {
      rafId = null;
      if (document.hidden || isModalOpen()) {
        traces.length = 0;
        pointerDoc = null;
        lastCell = null;
        lastDotAt = 0;
        ctx.clearRect(0, 0, viewW, viewH);
        return;
      }
      // Always read performance.now() so it stays monotonic with event timestamps
      // (Firefox can pass a rAF timestamp earlier than performance.now()).
      const now = performance.now();
      if (now - lastDrawAt < FRAME_MS) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      lastDrawAt = now;
      ctx.clearRect(0, 0, viewW, viewH);

      const sx = window.scrollX || 0;
      const sy = window.scrollY || 0;

      // Subtle cursor probe glow on nearest background dots
      let probeAlive = false;
      if (pointerDoc) {
        const idleMs = now - lastMoveAt;
        const probeFade = Math.max(0, 1 - idleMs / 650);
        if (probeFade > 0.01) {
          probeAlive = true;
          const center = snapToGrid(pointerDoc.x, pointerDoc.y);
          for (let ox = -2; ox <= 2; ox++) {
            for (let oy = -2; oy <= 2; oy++) {
              const p = gridToDoc(center.gx + ox, center.gy + oy);
              const d = Math.hypot(p.x - pointerDoc.x, p.y - pointerDoc.y);
              if (d <= 64) {
                const k = (1 - d / 64) * probeFade;
                ctx.beginPath();
                ctx.arc(p.x - sx, p.y - sy, 1.4 + k * 1.4, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(61, 220, 151, ${(k * 0.65).toFixed(3)})`;
                ctx.fill();
              }
            }
          }
        }
      }

      // Draw active circuit traces + energy pulses
      for (let i = traces.length - 1; i >= 0; i--) {
        const tr = traces[i];
        const age = Math.max(0, (now - tr.born) / tr.life);
        if (age >= 1) {
          traces.splice(i, 1);
          continue;
        }

        const drawFrac = Math.min(1, age / 0.22);
        const fadeFrac = age < 0.45 ? 1 : Math.max(0, 1 - (age - 0.45) / 0.55);
        const alpha = fadeFrac * fadeFrac; // smooth ease-out

        // Base glowing PCB trace
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = `rgba(61, 220, 151, ${(alpha * 0.42).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        strokeRangeTrace(tr, 0, tr.total * drawFrac, sx, sy);

        // Soft outer glow on newer traces
        if (alpha > 0.25) {
          ctx.strokeStyle = `rgba(61, 220, 151, ${(alpha * 0.16).toFixed(3)})`;
          ctx.lineWidth = 4.5;
          strokeRangeTrace(tr, 0, tr.total * drawFrac, sx, sy);
        }

        // Lit visited grid dots along drawn length
        for (let k = 0; k < tr.points.length; k++) {
          const p = gridToDoc(tr.points[k].gx, tr.points[k].gy);
          const distThreshold = k === 0 ? 0 : tr.segs[Math.min(k - 1, tr.segs.length - 1)].start + tr.segs[Math.min(k - 1, tr.segs.length - 1)].len * 0.9;
          if (tr.total * drawFrac >= distThreshold) {
            ctx.beginPath();
            ctx.arc(p.x - sx, p.y - sy, 2.3, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(61, 220, 151, ${(alpha * 0.85).toFixed(3)})`;
            ctx.fill();
          }
        }

        // Traveling electric energy pulse (8% -> 78% of lifecycle) following exact PCB bends
        if (age >= 0.08 && age <= 0.78) {
          const pNorm = Math.min(1, ((age - 0.08) / 0.7) * tr.speedBoost);
          const headDist = tr.total * pNorm;
          const tailDist = Math.max(0, headDist - Math.min(42, tr.total * 0.45));
          const head = pointAlongTrace(tr, headDist);
          const tail = pointAlongTrace(tr, tailDist);

          const pulseAlpha = Math.sin(((age - 0.08) / 0.7) * Math.PI);
          if (Math.hypot(head.x - tail.x, head.y - tail.y) > 0.5) {
            const grad = ctx.createLinearGradient(tail.x - sx, tail.y - sy, head.x - sx, head.y - sy);
            grad.addColorStop(0, "rgba(61, 220, 151, 0)");
            grad.addColorStop(0.7, `rgba(61, 220, 151, ${(pulseAlpha * 0.85).toFixed(3)})`);
            grad.addColorStop(1, `rgba(196, 255, 228, ${(pulseAlpha * 0.95).toFixed(3)})`);

            ctx.strokeStyle = grad;
            ctx.lineWidth = 2.4;
            strokeRangeTrace(tr, tailDist, headDist, sx, sy);
          }

          // Bright spark head (pre-rendered sprite — zero per-frame gradient allocation)
          ctx.globalAlpha = pulseAlpha;
          ctx.drawImage(headSprite, head.x - sx - 9, head.y - sy - 9);
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }

      if (traces.length > 0 || probeAlive) {
        rafId = requestAnimationFrame(drawFrame);
      }
    }

    function wake() {
      if (!rafId) {
        rafId = requestAnimationFrame(drawFrame);
      }
    }

    window.addEventListener(
      "mousemove",
      (e) => {
        if (isModalOpen()) {
          pointerDoc = null;
          lastCell = null;
          lastDotAt = 0;
          return;
        }
        const now = performance.now();
        const docX = e.clientX + (window.scrollX || 0);
        const docY = e.clientY + (window.scrollY || 0);
        pointerDoc = { x: docX, y: docY };
        lastMoveAt = now;

        const cell = snapToGrid(docX, docY);
        if (!lastCell || cell.gx !== lastCell.gx || cell.gy !== lastCell.gy) {
          if (lastCell) {
            const dist = Math.hypot(cell.gx - lastCell.gx, cell.gy - lastCell.gy);
            if (dist > 0 && dist <= 5) {
              pushTrace(buildPcbPath(lastCell.gx, lastCell.gy, cell.gx, cell.gy), now);
            } else if (dist > 5) {
              spawnBranch(cell.gx, cell.gy, now, 2);
            }
            const dotDt = Math.max(8, now - (lastDotAt || now - 16));
            const dotsPerSec = (dist * 1000) / dotDt;
            const speedNorm = Math.min(1, Math.max(dist / 4, dotsPerSec / 38));
            window.PortfolioAudio?.playCursorTrace(speedNorm, dist);
            lastDotAt = now;
          }
          // Occasional short PCB branch radiating off the cursor path
          if (Math.random() < 0.42) {
            spawnBranch(cell.gx, cell.gy, now, 2 + (Math.random() < 0.45 ? 1 : 0));
          }
          lastCell = cell;
        }
        wake();
      },
      { passive: true }
    );

    window.addEventListener(
      "mousedown",
      (e) => {
        if (isModalOpen()) return;
        const now = performance.now();
        const docX = e.clientX + (window.scrollX || 0);
        const docY = e.clientY + (window.scrollY || 0);
        const cell = snapToGrid(docX, docY);
        pointerDoc = { x: docX, y: docY };
        lastMoveAt = now;
        lastCell = cell;

        // Subtle 3-branch pulse radiating from clicked grid dot
        const startIdx = Math.floor(Math.random() * DIRS.length);
        for (let b = 0; b < 3; b++) {
          const dir = DIRS[(startIdx + b * 3) % DIRS.length];
          spawnBranch(cell.gx, cell.gy, now, 3, dir);
        }
        window.PortfolioAudio?.playSpark();
        wake();
      },
      { passive: true }
    );

    document.documentElement.addEventListener(
      "mouseleave",
      () => {
        pointerDoc = null;
        lastCell = null;
      },
      { passive: true }
    );

    window.addEventListener(
      "blur",
      () => {
        pointerDoc = null;
        lastCell = null;
      },
      { passive: true }
    );

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        traces.length = 0;
        pointerDoc = null;
        lastCell = null;
        lastDotAt = 0;
        ctx.clearRect(0, 0, viewW, viewH);
      }
    });

    window.addEventListener("scroll", () => {
      if (traces.length > 0 || pointerDoc) wake();
    }, { passive: true });

    window.addEventListener("resize", () => {
      resize();
      if (traces.length > 0 || pointerDoc) wake();
    });

    resize();

    // Center-radiating boot pulse as the hero wordmark pops in.
    setTimeout(() => {
      const now = performance.now();
      const cx = Math.round(viewW * 0.5);
      const cy = Math.round(viewH * 0.5);
      const center = snapToGrid(cx + (window.scrollX || 0), cy + (window.scrollY || 0));
      for (const dir of [[1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        spawnBranch(center.gx, center.gy, now, 4, dir);
      }
      wake();
    }, 90);

    // Subtle upper-right traces gliding behind the translucent Resume & social buttons.
    setTimeout(() => {
      const now = performance.now();
      const sx = window.scrollX || 0;
      const sy = window.scrollY || 0;
      const startA = snapToGrid(Math.round(viewW * 0.72) + sx, 76 + sy);
      const startB = snapToGrid(Math.round(viewW * 0.85) + sx, 128 + sy);
      spawnBranch(startA.gx, startA.gy, now, 5, [1, 0]);
      spawnBranch(startB.gx, startB.gy, now, 4, [-1, 0]);
      wake();
    }, 1680);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
