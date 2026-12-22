"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const {
  PROJECT_DETAILS,
  FOCUS_KEYS,
  HOVER_TOOLTIP_DELAY_MS,
  TOOLTIP_HIDE_DELAY_MS,
  getProjectDetail,
  getProjectFocusKeys,
  wrapProjectIndex,
  isAnimatedSrc,
  selectCardMedia,
  computeTooltipPosition,
} = require(path.join(ROOT, "project-showcase.js"));
const {
  evaluateCircuit,
  SWITCH_NAMES,
  WINNING_STATE,
  parsePuzzleQuery,
  verticalCols,
  buildLeftSvg,
  buildBridgeSvg,
  buildRightSvg,
} = require(path.join(ROOT, "margin-game.js"));
const { GRID, OFFSET, MAX_TRACES, FRAME_MS, snapToGrid, gridToDoc, buildPcbPath } = require(path.join(ROOT, "bg-circuit.js"));
const {
  ASSET_VER,
  STAGE_FREQS,
  CURSOR_SCALE_RATES,
  CURSOR_MIN_INTERVAL_MS,
  TRACKS,
  SFX_FILES,
  MUSIC_SRC,
  DEFAULT_VOL,
  MAX_RESUME_DELAY_MS,
  clampVolume,
  wrapTrackIndex,
  isPlaybackFresh,
  cursorMinIntervalMs,
} = require(path.join(ROOT, "audio-fx.js"));

function stateFromBits(bits) {
  const s = {};
  SWITCH_NAMES.forEach((name, i) => {
    s[name] = bits[i] ? 1 : 0;
  });
  return s;
}

describe("margin-game.js circuit logic", () => {
  it("exports 12 switch names in stage order", () => {
    assert.deepEqual(SWITCH_NAMES, [
      "a0", "a1", "b0", "b1", "c0", "c1", "d0", "d1", "e0", "e1", "f0", "f1",
    ]);
  });

  it("outputs all zeros when all switches are off", () => {
    const res = evaluateCircuit(stateFromBits(new Array(12).fill(0)));
    assert.deepEqual(res.nodes, [0, 0, 0, 0, 0, 0]);
  });

  it("makes stage 1 an AND gate with only [1,1] unlocking stage 2", () => {
    const passing = [];
    for (const a0 of [0, 1]) {
      for (const a1 of [0, 1]) {
        const res = evaluateCircuit({ a0, a1 });
        if (res.N1 === 1) passing.push([a0, a1]);
      }
    }
    assert.deepEqual(passing, [[1, 1]]);
  });

  it("characterizes all 6 stages over the full 4,096-state truth table with zero auto-passes", () => {
    const expectedCounts = [1, 1, 11, 15, 22, 8];

    for (let stage = 1; stage <= 6; stage++) {
      const validPrefixes = new Set();
      let autoPasses = 0;

      for (let mask = 0; mask < 4096; mask++) {
        const bits = Array.from({ length: 12 }, (_, i) => (mask >> i) & 1);
        const res = evaluateCircuit(stateFromBits(bits));
        const prevOk = stage === 1 ? true : res.nodes[stage - 2] === 1;
        const curOk = res.nodes[stage - 1] === 1;

        if (prevOk && curOk) {
          validPrefixes.add(bits.slice(0, stage * 2).join(""));
        }
        if (
          prevOk &&
          bits[(stage - 1) * 2] === 0 &&
          bits[(stage - 1) * 2 + 1] === 0 &&
          curOk
        ) {
          autoPasses++;
        }
      }

      assert.equal(autoPasses, 0, `stage ${stage} should not auto-pass at 00`);
      assert.equal(
        validPrefixes.size,
        expectedCounts[stage - 1],
        `stage ${stage} valid prefix count mismatch`
      );
    }
  });

  it("supports the forward walkthrough and backtracking win path", () => {
    const steps = [
      [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]],
      [[1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]],
      [[1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0], [1, 1, 0, 0, 0, 0]],
      [[1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0], [1, 1, 1, 0, 0, 0]],
      [[1, 1, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0], [1, 1, 1, 1, 0, 0]],
      [[1, 1, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0], [1, 1, 1, 1, 1, 0]],
      [[1, 1, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1], [1, 1, 1, 1, 1, 0]],
      [[0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1], [0, 1, 1, 1, 1, 1]],
    ];

    for (const [bits, expected] of steps) {
      assert.deepEqual(evaluateCircuit(stateFromBits(bits)).nodes, expected);
    }
  });

  it("keeps vertical rail columns strictly ordered without overlap across widths", () => {
    for (const W of [136, 146, 172, 220, 400, 600]) {
      const c = verticalCols(W);
      assert.ok(c.busSideX + 3 < c.gxL - 12, `bus/left overlap at W=${W}`);
      assert.ok(c.gxL + 12 < c.gxM - 12, `left/mid overlap at W=${W}`);
      assert.ok(c.gxM + 12 < c.gxR - 12, `mid/right overlap at W=${W}`);
      assert.ok(c.gxR + 14 <= W, `right edge overflow at W=${W}`);
    }
  });

  it("hides premature wires until their destination stage is unlocked", () => {
    const v = evaluateCircuit(stateFromBits(new Array(12).fill(0)));
    const W = 180;
    const H = 1400;
    const { busSideX } = verticalCols(W);

    const left1 = buildLeftSvg(v, 1, W, H);
    assert.ok(!left1.includes('data-stage="2"'), "stage 1 must not render stage 2 elements");
    assert.ok(!left1.includes('data-stage="3"'), "stage 1 must not render stage 3 elements");
    assert.ok(!left1.includes(`H ${busSideX} `), "stage 1 must not render a0 bus wire");

    const left2 = buildLeftSvg(v, 2, W, H);
    assert.ok(left2.includes('data-stage="2"'), "stage 2 should render stage 2 elements");
    assert.ok(!left2.includes('data-stage="3"'), "stage 2 must not render stage 3 elements");
    assert.ok(!left2.includes(`H ${busSideX} `), "stage 2 must not render premature a0->stage3 bus wire");

    const left3 = buildLeftSvg(v, 3, W, H);
    assert.ok(left3.includes(`H ${busSideX} `), "stage 3 should render continuous a0 bus wire");
    assert.ok(left3.includes('data-stage="3" data-role="feed"'), "stage 3 should tag feed wires");
    assert.ok(!left3.includes(`V ${H}`), "stage 3 must not drop wires to bottom bridge yet");

    const left4 = buildLeftSvg(v, 4, W, H);
    const bridge4 = buildBridgeSvg(v, 4, 1400, 90, 176, 1310, 1234);
    assert.ok(left4.includes('data-stage="4" data-role="feed" data-leg="1"'));
    assert.ok(bridge4.includes('data-stage="4" data-role="feed" data-leg="2"'));
    assert.ok(!bridge4.includes('data-stage="5"'), "stage 4 bridge must not render stage 5 wires");

    const bridge5 = buildBridgeSvg(v, 5, 1400, 90, 176, 1310, 1234);
    const right5 = buildRightSvg(v, 5, W, H);
    assert.ok(bridge5.includes('data-stage="5" data-role="feed" data-leg="1"'));
    assert.ok(right5.includes('data-stage="5" data-role="feed" data-leg="2"'));
    assert.ok(!right5.includes('data-stage="6"'), "stage 5 must not render stage 6 elements");

    const right6 = buildRightSvg(v, 6, W, H);
    assert.ok(right6.includes('data-stage="6" data-role="feed"'));
    assert.ok(right6.includes('data-secret="1"'));
  });

  it("renders flowing electricity overlays only on lit puzzle wires", () => {
    const off = evaluateCircuit(stateFromBits(new Array(12).fill(0)));
    const svgOff = buildLeftSvg(off, 1, 180, 1400);
    assert.ok(!svgOff.includes("mg-wire-flow"), "unlit wires must not emit electricity overlay");

    const on = evaluateCircuit({ a0: 1, a1: 1 });
    const svgOn = buildLeftSvg(on, 2, 180, 1400);
    const flowCount = (svgOn.match(/class="mg-wire-flow"/g) || []).length;
    assert.ok(flowCount >= 4, `expected >= 4 flowing lit wires, got ${flowCount}`);
  });

  it("shows padlock badge while locked, beacon when unlocked, and fixes YouTube embed referrer", () => {
    const lockedV = evaluateCircuit(stateFromBits(new Array(12).fill(0)));
    const lockedSvg = buildRightSvg(lockedV, 6, 180, 1400);
    assert.ok(lockedSvg.includes("is-locked"), "locked secret node needs .is-locked");
    assert.ok(lockedSvg.includes("mg-lock-badge"), "locked secret node needs padlock badge");
    assert.ok(!lockedSvg.includes("mg-beacon"), "locked secret node must not beacon");

    const wonV = evaluateCircuit(stateFromBits([0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1]));
    const wonSvg = buildRightSvg(wonV, 6, 180, 1400);
    assert.ok(wonSvg.includes("unlocked"), "solved secret node needs .unlocked");
    assert.ok(wonSvg.includes("mg-beacon"), "solved secret node needs .mg-beacon");
    assert.ok(!wonSvg.includes("mg-lock-badge"), "solved secret node must hide padlock badge");

    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const mgSrc = fs.readFileSync(path.join(ROOT, "margin-game.js"), "utf8");
    assert.ok(html.includes('<meta name="referrer" content="strict-origin-when-cross-origin">'));
    assert.ok(mgSrc.includes('referrerpolicy="strict-origin-when-cross-origin"'));
    assert.ok(mgSrc.includes("https://www.youtube.com/embed/"));
    assert.ok(mgSrc.includes('SECRET_VIDEO_ID = "F0kcAPXiIhw"'), "secret video must use F0kcAPXiIhw");
    assert.ok(!mgSrc.includes("dQw4w9WgXcQ"), "old Rickroll ID must be removed");
    assert.ok(!mgSrc.includes("mg-modal-foot"), "secret video modal footer must be removed");
    assert.ok(!mgSrc.includes("Signal reached the output."), "secret video modal footer copy must be removed");
    assert.ok(mgSrc.includes("leg1Dur = 1500") && mgSrc.includes("feedTotal = 1850") && mgSrc.includes("easeInOutQuad"), "stage reveal animation must stay slow and smooth");
    assert.ok(html.includes('src="margin-game.js?v=14"'), "index.html must load margin-game.js?v=14");
  });

  it("supports ?puzzle=solve query string pointing to the winning state", () => {
    assert.equal(parsePuzzleQuery("?puzzle=solve").solve, true);
    assert.equal(parsePuzzleQuery("?foo=1&puzzle=solved").solve, true);
    assert.equal(parsePuzzleQuery("?puzzle=SOLVE").solve, true);
    assert.equal(parsePuzzleQuery("").solve, false);
    assert.equal(parsePuzzleQuery("?puzzle=reset").solve, false);
    assert.equal(evaluateCircuit(WINNING_STATE).N6, 1);
  });

  it("has zero wire-to-pad, wire-to-gate, pad-to-pad, or close parallel wire collisions across all rails and widths", () => {
    function parsePathSegments(d) {
      const tokens = d.match(/[MVH]|-?\d+(?:\.\d+)?/g) || [];
      const segs = [];
      let i = 0; let x = 0; let y = 0; let cmd = "";
      while (i < tokens.length) {
        if (/^[MVH]$/.test(tokens[i])) cmd = tokens[i++];
        if (cmd === "M") {
          x = parseFloat(tokens[i++]);
          y = parseFloat(tokens[i++]);
        } else if (cmd === "V") {
          const ny = parseFloat(tokens[i++]);
          if (ny !== y) segs.push({ x1: x, y1: y, x2: x, y2: ny });
          y = ny;
        } else if (cmd === "H") {
          const nx = parseFloat(tokens[i++]);
          if (nx !== x) segs.push({ x1: x, y1: y, x2: nx, y2: y });
          x = nx;
        }
      }
      return { segs, start: segs.length ? { x: segs[0].x1, y: segs[0].y1 } : null, end: segs.length ? { x: segs[segs.length - 1].x2, y: segs[segs.length - 1].y2 } : null };
    }

    function ptInBox(pt, b, pad = 0.5) {
      return pt && pt.x >= b.x1 - pad && pt.x <= b.x2 + pad && pt.y >= b.y1 - pad && pt.y <= b.y2 + pad;
    }

    function segIntersectsBox(s, b, inset = 0) {
      const bx1 = b.x1 + inset, by1 = b.y1 + inset, bx2 = b.x2 - inset, by2 = b.y2 - inset;
      const sx1 = Math.min(s.x1, s.x2), sx2 = Math.max(s.x1, s.x2);
      const sy1 = Math.min(s.y1, s.y2), sy2 = Math.max(s.y1, s.y2);
      return sx2 > bx1 && sx1 < bx2 && sy2 > by1 && sy1 < by2;
    }

    function boxesOverlap(a, b, tol = 0) {
      return a.x2 - tol > b.x1 && a.x1 + tol < b.x2 && a.y2 - tol > b.y1 && a.y1 + tol < b.y2;
    }

    function auditSvg(svg, label) {
      const pads = [];
      for (const m of svg.matchAll(/<g class="mg-sw[^"]*" data-sw="([^"]+)" transform="translate\((-?[\d.]+),(-?[\d.]+)\)"/g)) {
        const x = parseFloat(m[2]), y = parseFloat(m[3]);
        pads.push({ name: m[1], x1: x, y1: y, x2: x + 22, y2: y + 22 });
      }
      const gates = [];
      for (const m of svg.matchAll(/<g class="mg-gate[^"]*" transform="translate\((-?[\d.]+),(-?[\d.]+)\) rotate\((-?\d+)\)"/g)) {
        const cx = parseFloat(m[1]), cy = parseFloat(m[2]), rot = parseInt(m[3], 10);
        const hw = Math.abs(rot) === 90 ? 12 : 14;
        const hh = Math.abs(rot) === 90 ? 14 : 12;
        gates.push({ cx, cy, x1: cx - hw, y1: cy - hh, x2: cx + hw, y2: cy + hh });
      }
      const wires = [];
      for (const m of svg.matchAll(/<path class="mg-wire(?:\s+hi)?" d="([^"]+)"/g)) {
        const parsed = parsePathSegments(m[1]);
        if (parsed.segs.length) wires.push({ d: m[1], ...parsed });
      }

      // Pad-pad, gate-gate, pad-gate overlaps
      for (let i = 0; i < pads.length; i++) {
        for (let j = i + 1; j < pads.length; j++) {
          assert.ok(!boxesOverlap(pads[i], pads[j], 0), `${label}: pad overlap ${pads[i].name} vs ${pads[j].name}`);
        }
        for (const g of gates) {
          assert.ok(!boxesOverlap(pads[i], g, 0), `${label}: pad ${pads[i].name} overlaps gate (${g.cx},${g.cy})`);
        }
      }
      for (let i = 0; i < gates.length; i++) {
        for (let j = i + 1; j < gates.length; j++) {
          assert.ok(!boxesOverlap(gates[i], gates[j], 0), `${label}: gate overlap (${gates[i].cx},${gates[i].cy}) vs (${gates[j].cx},${gates[j].cy})`);
        }
      }

      // Wire-through-pad (exempting wires whose start or end touches that pad)
      for (const w of wires) {
        for (const pad of pads) {
          const isOwner = ptInBox(w.start, pad, 1) || ptInBox(w.end, pad, 1);
          if (isOwner) continue;
          for (const seg of w.segs) {
            assert.ok(
              !segIntersectsBox(seg, pad, 1),
              `${label}: wire "${w.d}" cuts through pad "${pad.name}"`
            );
          }
        }
        // Wire-through-gate interior (exempting wire start/end at pins)
        for (const g of gates) {
          const touches = ptInBox(w.start, g, 4) || ptInBox(w.end, g, 4);
          if (touches) continue;
          for (const seg of w.segs) {
            assert.ok(
              !segIntersectsBox(seg, g, 2),
              `${label}: wire "${w.d}" cuts through gate (${g.cx},${g.cy})`
            );
          }
        }
      }

      // Parallel/collinear distinct wire spacing check (ignore identical shared bus segments)
      const allSegs = [];
      wires.forEach((w, wi) => w.segs.forEach((s) => allSegs.push({ ...s, wi })));
      for (let i = 0; i < allSegs.length; i++) {
        for (let j = i + 1; j < allSegs.length; j++) {
          const a = allSegs[i], b = allSegs[j];
          if (a.wi === b.wi) continue;
          const aHoriz = a.y1 === a.y2, bHoriz = b.y1 === b.y2;
          if (aHoriz && bHoriz) {
            const dy = Math.abs(a.y1 - b.y1);
            const ov = Math.min(Math.max(a.x1, a.x2), Math.max(b.x1, b.x2)) - Math.max(Math.min(a.x1, a.x2), Math.min(b.x1, b.x2));
            if (ov >= 6 && dy > 0 && dy < 5) {
              assert.fail(`${label}: horizontal wires too close (dy=${dy}px, overlap=${ov}px): y=${a.y1} vs y=${b.y1}`);
            }
          }
          const aVert = a.x1 === a.x2, bVert = b.x1 === b.x2;
          if (aVert && bVert) {
            const dx = Math.abs(a.x1 - b.x1);
            const ov = Math.min(Math.max(a.y1, a.y2), Math.max(b.y1, b.y2)) - Math.max(Math.min(a.y1, a.y2), Math.min(b.y1, b.y2));
            if (ov >= 6 && dx > 0 && dx < 5) {
              assert.fail(`${label}: vertical wires too close (dx=${dx}px, overlap=${ov}px): x=${a.x1} vs x=${b.x1}`);
            }
          }
        }
      }
    }

    const v = evaluateCircuit(WINNING_STATE);
    for (const W of [136, 146, 172, 220, 400, 600]) {
      for (const H of [900, 1400, 2000]) {
        auditSvg(buildLeftSvg(v, 6, W, H), `Left W=${W} H=${H}`);
        auditSvg(buildRightSvg(v, 6, W, H), `Right W=${W} H=${H}`);
      }
    }
    for (const BW of [1260, 1440, 1920]) {
      const rw = Math.round((BW - 1040) / 2 - 20);
      const lc = verticalCols(rw);
      auditSvg(buildBridgeSvg(v, 6, BW, 10 + lc.gxM, 10 + rw - 4, BW - 10 - rw + lc.gxM, BW - 10 - rw + lc.busSideX), `Bridge BW=${BW}`);
    }
  });
});

describe("bg-circuit.js grid and routing helpers", () => {
  it("matches the 24x24px dot-grid center offset", () => {
    assert.equal(GRID, 24);
    assert.equal(OFFSET, 12);
  });

  it("round-trips snapToGrid and gridToDoc across origin, positive, and negative cells", () => {
    const samples = [
      [0, 0],
      [1, 1],
      [3, 5],
      [-2, 4],
      [-5, -3],
    ];
    for (const [gx, gy] of samples) {
      const doc = gridToDoc(gx, gy);
      assert.deepEqual(doc, { x: gx * 24 + 12, y: gy * 24 + 12 });
      assert.deepEqual(snapToGrid(doc.x, doc.y), { gx, gy });
      // Math.round(-5 / 24) returns -0 in JS; normalize -0 -> 0 for strict deepEqual
      const near = snapToGrid(doc.x + 5, doc.y - 5);
      assert.equal(near.gx + 0, gx);
      assert.equal(near.gy + 0, gy);
    }
  });

  it("builds strictly cardinal or 45-degree PCB paths and handles zero-distance", () => {
    assert.deepEqual(buildPcbPath(2, 3, 2, 3), [{ gx: 2, gy: 3 }]);

    const pairs = [
      [0, 0, 3, 0],
      [0, 0, 0, 4],
      [0, 0, 2, 2],
      [0, 0, 3, 1],
      [2, 5, -1, 1],
      [1, 1, 4, 3],
    ];
    for (const [ax, ay, bx, by] of pairs) {
      const pts = buildPcbPath(ax, ay, bx, by);
      assert.deepEqual(pts[0], { gx: ax, gy: ay });
      assert.deepEqual(pts[pts.length - 1], { gx: bx, gy: by });
      for (let i = 1; i < pts.length; i++) {
        const dx = Math.abs(pts[i].gx - pts[i - 1].gx);
        const dy = Math.abs(pts[i].gy - pts[i - 1].gy);
        assert.ok(dx === 0 || dy === 0 || dx === dy, `invalid angle (${dx}, ${dy})`);
      }
    }
  });
});

describe("portfolio data and index.html wiring", () => {
  it("loads 12 valid project entries with existing thumbnail files", () => {
    const code = fs.readFileSync(path.join(ROOT, "projects.js"), "utf8");
    const projects = vm.runInNewContext(`${code}\nPROJECTS;`);

    assert.equal(projects.length, 12);
    for (const p of projects) {
      assert.equal(typeof p.name, "string");
      assert.ok(p.name.length > 0);
      assert.equal(typeof p.description, "string");
      assert.ok(p.description.length > 0);
      assert.ok(p.repo || p.link, `project ${p.name} needs repo or link`);
      if (p.image) {
        const imgPath = path.join(ROOT, p.image);
        assert.ok(fs.existsSync(imgPath), `missing image ${p.image}`);
      }
    }
  });

  it("wires scripts, mount elements, corner player, and header links in index.html", () => {
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    for (const token of [
      'id="bgCircuit"',
      'id="projects"',
      'id="mgLeft"',
      'id="mgBottom"',
      'id="mgRight"',
      'id="musicPlayer"',
      'id="audioTrackName"',
      'id="audioPrev"',
      'id="audioToggle"',
      'id="audioNext"',
      'src="projects.js',
      'src="project-showcase.js',
      'renderFlashyProjects(projectsEl)',
      'src="audio-fx.js',
      'src="margin-game.js',
      'src="bg-circuit.js',
      'href="Rodean_Azari_Resume.pdf"',
      "https://github.com/RodeanAzari",
      "https://www.linkedin.com/in/rodean-azari-1a262927a/",
      "mailto:rodeanazari@gmail.com",
      "tel:",
    ]) {
      assert.ok(html.includes(token), `index.html missing ${token}`);
    }

    const socialMatch = html.match(/<div class="social-row">([\s\S]*?)<\/div>/);
    assert.ok(socialMatch, "index.html missing .social-row");
    assert.ok(
      !socialMatch[1].includes('id="audioToggle"'),
      "audioToggle must live in the corner player, not .social-row"
    );
  });
});

describe("audio-fx.js helpers and assets", () => {
  it("exports ascending stage frequencies and valid default volume", () => {
    assert.equal(STAGE_FREQS.length, 6);
    for (let i = 1; i < STAGE_FREQS.length; i++) {
      assert.ok(STAGE_FREQS[i] > STAGE_FREQS[i - 1], "stage freqs must ascend");
    }
    assert.ok(DEFAULT_VOL > 0 && DEFAULT_VOL <= 1);
  });

  it("clamps volume strictly to [0, 1] and handles invalid values", () => {
    assert.equal(clampVolume(-0.5), 0);
    assert.equal(clampVolume(0), 0);
    assert.equal(clampVolume(0.22), 0.22);
    assert.equal(clampVolume(1.7), 1);
    assert.equal(clampVolume(NaN), 0);
    assert.equal(clampVolume(Infinity), 0);
  });

  it("wraps playlist indices cleanly in both directions", () => {
    assert.equal(wrapTrackIndex(0, 1, 4), 1);
    assert.equal(wrapTrackIndex(0, -1, 4), 3);
    assert.equal(wrapTrackIndex(3, 1, 4), 0);
    assert.equal(wrapTrackIndex(1, 5, 4), 2);
    assert.equal(wrapTrackIndex(1, -5, 4), 0);
    assert.equal(wrapTrackIndex(2, 1, 0), 0);
  });

  it("ships 4 Opus WebM tracks, 10 Tron SFX files, cursor scale, and attribution", () => {
    assert.deepEqual(
      TRACKS.map((t) => t.title),
      ["Cyber Intrusion", "Data Phantom", "Ghost in Cache", "Neon Intrusion"]
    );
    assert.equal(MUSIC_SRC, TRACKS[0].src);
    for (const track of TRACKS) {
      assert.equal(typeof track.title, "string");
      assert.ok(track.title.length > 0);
      assert.ok(track.src.endsWith(".webm"), `expected .webm track: ${track.src}`);
      const trackPath = path.join(ROOT, track.src);
      assert.ok(fs.existsSync(trackPath), `missing track ${track.src}`);
      assert.ok(fs.statSync(trackPath).size > 100000, `track unexpectedly small: ${track.src}`);
    }

    assert.ok(CURSOR_MIN_INTERVAL_MS <= 25);
    assert.ok(cursorMinIntervalMs(0) > cursorMinIntervalMs(0.5));
    assert.ok(cursorMinIntervalMs(0.5) > cursorMinIntervalMs(1));
    assert.equal(cursorMinIntervalMs(1), CURSOR_MIN_INTERVAL_MS);
    const audioFxSrc = fs.readFileSync(path.join(ROOT, "audio-fx.js"), "utf8");
    assert.ok(audioFxSrc.includes("const baseVol = 0.14 + speed * 0.08;"), "cursor trace volume should stay subtle");
    assert.ok(audioFxSrc.includes("src.start(startAt);"), "playSample must schedule staggered delaySec");
    assert.ok(audioFxSrc.includes(".pm-backdrop.is-visible, .mg-modal-bg.open"), "audio-fx must mute cursor plinks when a modal is open");
    const bgSrc = fs.readFileSync(path.join(ROOT, "bg-circuit.js"), "utf8");
    assert.ok(bgSrc.includes("playCursorTrace(speedNorm, dist)"), "bg-circuit must pass speedNorm and dist");
    assert.ok(bgSrc.includes(".pm-backdrop.is-visible, .mg-modal-bg.open"), "bg-circuit must pause lines/sparks when a modal is open");
    assert.ok(CURSOR_SCALE_RATES.length >= 4);
    for (let i = 0; i < CURSOR_SCALE_RATES.length; i++) {
      assert.ok(CURSOR_SCALE_RATES[i] > 0);
      if (i > 0) assert.ok(CURSOR_SCALE_RATES[i] > CURSOR_SCALE_RATES[i - 1], "cursor rates must ascend");
    }

    const sfxKeys = [
      "heroPop", "heroDock", "sectionIn", "scanline",
      "switchOn", "switchOff", "stageUnlock", "win", "spark",
      "cursorTrace",
    ];
    assert.deepEqual(Object.keys(SFX_FILES).sort(), sfxKeys.sort());
    for (const key of sfxKeys) {
      const sfxPath = path.join(ROOT, SFX_FILES[key]);
      assert.ok(fs.existsSync(sfxPath), `missing sfx ${SFX_FILES[key]}`);
      assert.ok(fs.statSync(sfxPath).size > 500, `sfx unexpectedly small: ${SFX_FILES[key]}`);
    }

    const attrPath = path.join(ROOT, "audio", "ATTRIBUTION.txt");
    assert.ok(fs.existsSync(attrPath), "missing audio/ATTRIBUTION.txt");
    const attrText = fs.readFileSync(attrPath, "utf8");
    assert.ok(attrText.includes("Cyber Intrusion"), "ATTRIBUTION.txt missing Cyber Intrusion");
    assert.ok(attrText.includes("Tron"), "ATTRIBUTION.txt missing Tron SFX note");
  });

  it("prevents stale queued intro SFX on blocked autoplay and bumps cache-bust versions", () => {
    assert.equal(ASSET_VER, "4");
    assert.ok(MAX_RESUME_DELAY_MS > 0 && MAX_RESUME_DELAY_MS <= 300);

    assert.equal(isPlaybackFresh(1000, 1000), true);
    assert.equal(isPlaybackFresh(1000, 1250), true);
    assert.equal(isPlaybackFresh(1000, 1251), false);
    assert.equal(isPlaybackFresh(1000, 5000), false);
    assert.equal(isPlaybackFresh(1000, 999), false);
    assert.equal(isPlaybackFresh(NaN, 1000), false);
    assert.equal(isPlaybackFresh(1000, 1050, 40), false);

    const audioSrc = fs.readFileSync(path.join(ROOT, "audio-fx.js"), "utf8");
    const popBlock = audioSrc.match(/function playHeroPop\([\s\S]*?\n  \}/);
    const dockBlock = audioSrc.match(/function playHeroDock\([\s\S]*?\n  \}/);
    const secBlock = audioSrc.match(/function playSectionReveal\([\s\S]*?\n  \}/);
    const scanBlock = audioSrc.match(/function playScanline\([\s\S]*?\n  \}/);
    assert.ok(popBlock && popBlock[0].includes("allowResume: false"), "playHeroPop must disable resume queueing");
    assert.ok(dockBlock && dockBlock[0].includes("allowResume"), "playHeroDock must support allowResume");
    assert.ok(secBlock && secBlock[0].includes("allowResume: false"), "playSectionReveal must disable resume queueing");
    assert.ok(scanBlock && scanBlock[0].includes("allowResume: false"), "playScanline must disable resume queueing");
    assert.ok(audioSrc.includes("isPlaybackFresh(requestedAt, performance.now(), maxDelay)"), "resume().then must guard freshness");
    assert.ok(!/\.volume\s*=\s*0\s*;[\s\S]{0,120}\.play\(/.test(audioSrc), "must never start audio.play() at volume 0");

    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    assert.ok(html.includes('src="audio-fx.js?v=14"'), "index.html must load audio-fx.js?v=14");
    assert.ok(html.includes('src="bg-circuit.js?v=10"'), "index.html must load bg-circuit.js?v=10");
    const introBlock = html.match(/\(function runIntro\(\)[\s\S]*?\}\)\(\);/);
    assert.ok(introBlock && introBlock[0].includes("playHeroDock({ allowResume: false })"), "runIntro must pass allowResume: false to playHeroDock");
  });
});

describe("site icon assets and index.html wiring", () => {
  it("ships favicon.svg, favicon-32x32.png, apple-touch-icon.png, and favicon.ico linked in index.html", () => {
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const icons = [
      ["favicon.svg", 'href="favicon.svg'],
      ["favicon-32x32.png", 'href="favicon-32x32.png'],
      ["apple-touch-icon.png", 'href="apple-touch-icon.png'],
      ["favicon.ico", 'href="favicon.ico'],
    ];
    for (const [file, linkToken] of icons) {
      const fp = path.join(ROOT, file);
      assert.ok(fs.existsSync(fp), `missing icon ${file}`);
      assert.ok(fs.statSync(fp).size > 200, `icon unexpectedly small: ${file}`);
      assert.ok(html.includes(linkToken), `index.html missing ${linkToken}`);
    }
    assert.ok(html.includes('<meta name="theme-color" content="#0b0f14">'));
    assert.ok(html.includes('href="favicon.svg?v=2"'));
    const svg = fs.readFileSync(path.join(ROOT, "favicon.svg"), "utf8");
    const rectCount = (svg.match(/<rect\b/g) || []).length;
    assert.equal(rectCount, 1, "favicon.svg must only have background rect (no IC pins/chip frame)");
  });
});

describe("project-showcase.js clean cards, large hover tooltip, and click-only modal", () => {
  it("exports positive tooltip show and hide delays", () => {
    assert.ok(HOVER_TOOLTIP_DELAY_MS > 0);
    assert.ok(TOOLTIP_HIDE_DELAY_MS > 0);
  });

  it("positions tooltip above when space exists, flips below near top, and clamps horizontally", () => {
    const tip = { width: 460, height: 220 };
    const vp = { width: 1440, height: 960 };

    // Mid-page card: prefers above
    const mid = computeTooltipPosition({ left: 500, top: 400, width: 300, height: 220, bottom: 620 }, tip, vp);
    assert.equal(mid.place, "top");
    assert.equal(mid.top, 400 - 12 - 220);
    assert.equal(mid.left, 420);
    assert.equal(mid.arrowX, 230);

    // Near top of viewport: flips below
    const topCard = computeTooltipPosition({ left: 500, top: 60, width: 300, height: 220, bottom: 280 }, tip, vp);
    assert.equal(topCard.place, "bottom");
    assert.equal(topCard.top, 280 + 12);

    // Far left edge: clamps left to margin and keeps arrow inside bounds
    const leftEdge = computeTooltipPosition({ left: 10, top: 400, width: 120, height: 220, bottom: 620 }, tip, vp);
    assert.equal(leftEdge.left, 12);
    assert.ok(leftEdge.arrowX >= 22 && leftEdge.arrowX <= tip.width - 22);

    // Far right edge: clamps right to margin and keeps arrow inside bounds
    const rightEdge = computeTooltipPosition({ left: 1320, top: 400, width: 110, height: 220, bottom: 620 }, tip, vp);
    assert.equal(rightEdge.left, vp.width - tip.width - 12);
    assert.ok(rightEdge.arrowX >= 22 && rightEdge.arrowX <= tip.width - 22);
  });

  it("keeps hover strictly bound to the tooltip and modal strictly click-only", () => {
    const src = fs.readFileSync(path.join(ROOT, "project-showcase.js"), "utf8");
    const enterBlock = src.match(/addEventListener\("pointerenter",[\s\S]*?\}\);/);
    assert.ok(enterBlock, "missing pointerenter listener");
    assert.ok(enterBlock[0].includes('e.pointerType === "touch"'), "pointerenter must skip touch taps");
    assert.ok(!enterBlock[0].includes("openProjectModal"), "pointerenter must not open modal");
    assert.ok(enterBlock[0].includes("showProjectTooltip"), "pointerenter must show tooltip");

    const clickBlock = src.match(/addEventListener\("click", \(\) => \{[\s\S]*?openProjectModal\(idx\);/);
    assert.ok(clickBlock, "click must open modal");
    assert.ok(clickBlock[0].includes("hideProjectTooltip(true)"), "click must hide tooltip");
  });

  it("provides clean titles without MOD codes and full metadata for all 12 projects", () => {
    const code = fs.readFileSync(path.join(ROOT, "projects.js"), "utf8");
    const projects = vm.runInNewContext(`${code}\nPROJECTS;`);
    assert.equal(Object.keys(PROJECT_DETAILS).length, 12);
    for (const p of projects) {
      const d = getProjectDetail(p);
      assert.equal(d.code, undefined, `must not include MOD code for ${p.name}`);
      assert.ok(d.displayTitle && d.displayTitle.length > 0 && !d.displayTitle.includes("//"), `bad title for ${p.name}`);
      assert.ok(d.category && d.category.length > 0);
      assert.ok(Array.isArray(d.tags) && d.tags.length >= 2, `need >=2 tags for ${p.name}`);
      assert.ok(Array.isArray(d.metrics) && d.metrics.length >= 2, `need >=2 metrics for ${p.name}`);
      assert.ok(Array.isArray(d.highlights) && d.highlights.length >= 2, `need >=2 highlights for ${p.name}`);
    }
  });

  it("maps all 11 header focus keys across all 12 projects and wires click-to-copy on heroName", () => {
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    assert.ok(html.includes('id="focusLine"'));
    assert.ok(html.includes("heroCopySquish"));
    assert.ok(html.includes("Copied to clipboard"));
    assert.ok(html.includes('role="button"') && html.includes('id="heroName"'));
    for (const k of FOCUS_KEYS) {
      assert.ok(html.includes(`data-focus="${k}"`), `missing focus tag ${k}`);
    }

    const code = fs.readFileSync(path.join(ROOT, "projects.js"), "utf8");
    const projects = vm.runInNewContext(`${code}\nPROJECTS;`);
    const covered = new Set();
    const valid = new Set(FOCUS_KEYS);
    for (const p of projects) {
      const keys = getProjectFocusKeys(p);
      assert.ok(Array.isArray(keys) && keys.length >= 1, `every project must highlight >=1 header tag: ${p.name}`);
      for (const k of keys) {
        assert.ok(valid.has(k), `invalid focus key "${k}" on ${p.name}`);
        covered.add(k);
      }
    }
    assert.equal(covered.size, FOCUS_KEYS.length, "all 11 focus keys must be covered by at least one project");

    const byRepo = (repo) => projects.find((p) => p.repo === repo || p.name === repo);
    assert.deepEqual(getProjectFocusKeys(byRepo("riscv-rv32i-tmr-core")), ["fpga", "rtl", "aerospace", "embedded", "ai-ml", "verification"]);
    assert.deepEqual(getProjectFocusKeys(byRepo("ccsds-meteor-lrpt-receiver")), ["fpga", "rtl", "rf-dsp", "aerospace", "embedded"]);
    assert.deepEqual(getProjectFocusKeys(byRepo("linux-latency-suite")), ["embedded", "linux", "robotics"]);
    assert.deepEqual(getProjectFocusKeys(byRepo("Northstake")), ["software"]);
    assert.deepEqual(getProjectFocusKeys(byRepo("locationtransform")), ["software"]);
  });

  it("wires the cookie-style vibe-coded projects gotcha banner without dismiss controls", () => {
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    assert.ok(html.includes('id="vibeBanner"'));
    assert.ok(html.includes('id="vibeHideBtn"'));
    assert.ok(!html.includes('id="vbClose"'), "dismiss × button must be removed");
    assert.ok(!html.includes('id="vbDismissBtn"'), "Dismiss button must be removed");
    assert.ok(html.includes("Click here to hide all vibe-coded projects."));
    assert.ok(html.includes("None of these projects are vibe-coded."));
  });

  it("uses animated GIFs as main card media with a static PiP overlay for animated repos", () => {
    assert.equal(isAnimatedSrc("https://example.com/demo.gif"), true);
    assert.equal(isAnimatedSrc("https://example.com/demo.GIF?v=2"), true);
    assert.equal(isAnimatedSrc("images/foo.webp"), false);

    const code = fs.readFileSync(path.join(ROOT, "projects.js"), "utf8");
    const projects = vm.runInNewContext(`${code}\nPROJECTS;`);
    const byRepo = (repo) => projects.find((p) => p.repo === repo || p.name === repo);

    const animatedRepos = [
      "ccsds-meteor-lrpt-receiver",
      "fpga-itch-orderbook",
      "DMA-Engine",
      "linux-latency-suite",
      "polytopia-engine",
    ];
    for (const repo of animatedRepos) {
      const sel = selectCardMedia(getProjectDetail(byRepo(repo)).gallery);
      assert.equal(sel.mode, "pip", `${repo} should use pip mode`);
      assert.ok(isAnimatedSrc(sel.main.src), `${repo} main must be animated .gif`);
      assert.ok(sel.pip && !isAnimatedSrc(sel.pip.src), `${repo} pip must be static image`);
    }

    const locDetail = getProjectDetail(byRepo("locationtransform"));
    const locSel = selectCardMedia(locDetail.gallery, { noPip: locDetail.noCardPip });
    assert.equal(locDetail.noCardPip, true, "locationtransform must hide redundant PiP inset");
    assert.equal(locSel.mode, "single", "locationtransform should render full-bleed single animated GIF");
    assert.ok(isAnimatedSrc(locSel.primary.src), "locationtransform primary must be animated .gif");

    assert.equal(selectCardMedia(getProjectDetail(byRepo("riscv-rv32i-tmr-core")).gallery).mode, "dual");
    const serdesSel = selectCardMedia(getProjectDetail(byRepo("serdes-lab")).gallery);
    assert.equal(serdesSel.mode, "dual");
    assert.ok(!serdesSel.primary.fit && !serdesSel.secondary.fit, "serdes-lab dual card split must fill edge-to-edge without contain letterbox");
    assert.equal(selectCardMedia(getProjectDetail(byRepo("Northstake")).gallery).mode, "single");
    assert.equal(selectCardMedia(getProjectDetail(byRepo("fpga-rs-core")).gallery).mode, "schematic");
  });

  it("wraps modal gallery indices, expands photo galleries, uses contain fit, and sets descriptive cardTitles", () => {
    assert.equal(wrapProjectIndex(0, -1, 12), 11);
    assert.equal(wrapProjectIndex(11, 1, 12), 0);
    assert.equal(wrapProjectIndex(1, -1, 12), 0);
    assert.equal(wrapProjectIndex(1, 1, 12), 2);
    assert.equal(wrapProjectIndex(3, 1, 0), 0);

    const code = fs.readFileSync(path.join(ROOT, "projects.js"), "utf8");
    const projects = vm.runInNewContext(`${code}\nPROJECTS;`);
    const expandedRepos = [
      "riscv-rv32i-tmr-core",
      "ccsds-meteor-lrpt-receiver",
      "fpga-itch-orderbook",
      "locationtransform",
      "DMA-Engine",
      "linux-latency-suite",
      "polytopia-engine",
      "serdes-lab",
    ];
    for (const p of projects) {
      const d = getProjectDetail(p);
      assert.ok(d.cardTitle && d.cardTitle.length >= 24, `cardTitle too short for ${p.name}: ${d.cardTitle}`);
      assert.ok(!/[()]/.test(d.cardTitle), `cardTitle must not contain parentheses for ${p.name}: ${d.cardTitle}`);
      assert.ok(!/fault-tolerant/i.test(d.cardTitle), `no filler adjective Fault-Tolerant: ${d.cardTitle}`);
      assert.ok(!/^live\s/i.test(d.cardTitle), `no filler adjective Live: ${d.cardTitle}`);
      assert.ok(!/weather/i.test(d.cardTitle), `no filler word Weather: ${d.cardTitle}`);
      assert.notEqual(d.cardTitle, "Northstake");
      assert.notEqual(d.cardTitle, "Location Transform");
      assert.notEqual(d.cardTitle, "tb-common");
      if (p.repo && expandedRepos.includes(p.repo)) {
        assert.ok(d.gallery.length >= 4, `expected >=4 gallery items for ${p.repo}, got ${d.gallery.length}`);
      }
    }
    const byRepo = (repo) => projects.find((p) => p.repo === repo || p.name === repo);
    assert.ok(getProjectDetail(byRepo("riscv-rv32i-tmr-core")).cardTitle.includes("DOOM"));
    assert.equal(getProjectDetail(byRepo("ccsds-meteor-lrpt-receiver")).cardTitle, "Real-Time Satellite RF Receiver");
    assert.equal(getProjectDetail(byRepo("fpga-itch-orderbook")).cardTitle, "Ultra-Low-Latency HFT Market Order Book");
    const showcaseSrc = fs.readFileSync(path.join(ROOT, "project-showcase.js"), "utf8");
    assert.ok(!showcaseSrc.includes('"card-cat'), "cards must not render bottom .card-cat tags");

    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const viewerImgBlock = html.match(/\.pm-viewer img\s*\{[\s\S]*?\}/);
    assert.ok(viewerImgBlock, "missing .pm-viewer img rule");
    assert.ok(viewerImgBlock[0].includes("object-fit: contain"), ".pm-viewer img must use object-fit: contain");
    assert.ok(!viewerImgBlock[0].includes("object-fit: cover"), ".pm-viewer img must not crop with cover");
    assert.ok(html.includes(".pm-stage") && html.includes(".pm-nav"));
  });

  it("keeps header horizontal padding, 2-col nowrap modal metrics, and >=40px mobile music buttons", () => {
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const hdrDesktop = html.match(/header\.site-header\s*\{[\s\S]*?\}/);
    assert.ok(hdrDesktop && hdrDesktop[0].includes("padding: 58px 24px 40px"), "header desktop padding must keep 24px horizontal");

    const metricsBlock = html.match(/\.pm-metrics\s*\{[\s\S]*?\}/);
    assert.ok(metricsBlock && metricsBlock[0].includes("repeat(2, minmax(0, 1fr))"), ".pm-metrics must be 2 columns");
    const lblBlock = html.match(/\.pm-m-lbl\s*\{[\s\S]*?\}/);
    const valBlock = html.match(/\.pm-m-val\s*\{[\s\S]*?\}/);
    assert.ok(lblBlock && lblBlock[0].includes("white-space: nowrap"), ".pm-m-lbl must stay single-line");
    assert.ok(valBlock && valBlock[0].includes("white-space: nowrap"), ".pm-m-val must stay single-line");

    const mobIdx = html.indexOf("@media (max-width: 760px)");
    assert.ok(mobIdx > 0, "missing mobile @media block");
    const mobBlock = html.slice(mobIdx, html.indexOf("</style>", mobIdx));
    assert.ok(mobBlock.includes("padding: 28px 18px 24px"), "mobile header must keep 18px horizontal padding");
    const btnMatch = mobBlock.match(/\.mp-btn\s*\{\s*width:\s*(\d+)px;\s*height:\s*(\d+)px;/);
    assert.ok(btnMatch && parseInt(btnMatch[1], 10) >= 40 && parseInt(btnMatch[2], 10) >= 40, "mobile music buttons must be >=40px");
  });

  it("hides scrollbars cross-browser and renders sharp cyberpunk double-chevron modal arrows", () => {
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const htmlBodyBlock = html.match(/html,\s*body\s*\{[\s\S]*?\}/);
    assert.ok(htmlBodyBlock && htmlBodyBlock[0].includes("scrollbar-width: none"), "html, body must set scrollbar-width: none");
    assert.ok(html.includes("html::-webkit-scrollbar") && html.includes("body::-webkit-scrollbar"), "must hide webkit page scrollbar");
    assert.ok(html.includes(".pm-body::-webkit-scrollbar") && html.includes(".pm-thumbs::-webkit-scrollbar"), "must hide webkit modal scrollbars");
    assert.ok(html.includes('src="project-showcase.js?v=10"'), "index.html must load project-showcase.js?v=10");

    const pmNavBlock = html.match(/\.pm-nav\s*\{[\s\S]*?\}/);
    assert.ok(pmNavBlock && !pmNavBlock[0].includes("border-radius: 50%"), ".pm-nav must not be a soft rounded circle");
    assert.ok(html.includes(".pm-chev-lead") && html.includes(".pm-chev-trail"), "index.html must style double-chevron polygons");

    const showcaseSrc = fs.readFileSync(path.join(ROOT, "project-showcase.js"), "utf8");
    const prevBtn = showcaseSrc.match(/id="pmPrev"[\s\S]*?<\/button>/);
    const nextBtn = showcaseSrc.match(/id="pmNext"[\s\S]*?<\/button>/);
    assert.ok(prevBtn && prevBtn[0].includes('<polygon class="pm-chev-lead"') && prevBtn[0].includes('<polygon class="pm-chev-trail"'), "#pmPrev must render double-chevron polygons");
    assert.ok(nextBtn && nextBtn[0].includes('<polygon class="pm-chev-lead"') && nextBtn[0].includes('<polygon class="pm-chev-trail"'), "#pmNext must render double-chevron polygons");
    assert.ok(!prevBtn[0].includes('stroke-linecap="round"') && !nextBtn[0].includes('stroke-linecap="round"'), "modal chevrons must not use rounded linecap");
  });
});

describe("README.md redesign showcase", () => {
  it("attributes the redesign to Kian Bahasadri and links existing showcase images and videos", () => {
    const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
    assert.ok(readme.includes("Kian Bahasadri"), "README must credit Kian Bahasadri");
    assert.ok(readme.includes("https://kianbahasadri.github.io/rodeanazari.dev/"), "README must link live site");

    const refs = new Set();
    for (const m of readme.matchAll(/docs\/showcase\/[A-Za-z0-9_./-]+\.(?:png|mp4)/g)) {
      refs.add(m[0]);
    }
    assert.ok(refs.size >= 15, `expected >=15 showcase asset refs, got ${refs.size}`);
    for (const rel of refs) {
      const fp = path.join(ROOT, rel);
      assert.ok(fs.existsSync(fp), `missing showcase asset: ${rel}`);
      assert.ok(fs.statSync(fp).size > 1000, `showcase asset unexpectedly small: ${rel}`);
    }
  });
});

describe("GPU performance invariants", () => {
  it("removes backdrop-filter blur passes, caps canvas DPR/FPS, and drops heavy SVG filters", () => {
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const mg = fs.readFileSync(path.join(ROOT, "margin-game.js"), "utf8");
    const bg = fs.readFileSync(path.join(ROOT, "bg-circuit.js"), "utf8");

    assert.ok(!/backdrop-filter\s*:/i.test(html), "index.html must not use expensive backdrop-filter blurs");
    assert.ok(!/backdrop-filter\s*:/i.test(mg), "margin-game.js must not use expensive backdrop-filter blurs");
    assert.ok(html.includes("contain: strict;"), ".bg-circuit must isolate paint/layout via contain: strict");
    assert.ok(html.includes("content-visibility: auto;"), ".card must use content-visibility: auto");
    assert.ok(!/chromeSheen\s+[\d.]+s\s+ease-in-out\s+infinite/.test(html), "chromeSheen must not run infinitely while idle");
    assert.ok(html.includes("animation-play-state: paused !important;"), "ambient animations must pause when modal open or tab hidden");

    assert.ok(MAX_TRACES <= 32, `MAX_TRACES should be <= 32, got ${MAX_TRACES}`);
    assert.ok(FRAME_MS >= 30, `FRAME_MS should be >= 30ms (~30fps cap), got ${FRAME_MS}`);
    assert.ok(bg.includes("dpr = 1;"), "bg-circuit must cap canvas at 1x DPR");
    assert.ok(bg.includes("headSprite") && !bg.includes("ctx.createRadialGradient("), "bg-circuit must reuse pre-rendered headSprite");
    assert.ok(bg.includes("visibilitychange"), "bg-circuit must sleep on hidden tab");

    const wireHiBlock = mg.match(/\.mg-wire\.hi\s*\{[\s\S]*?\}/);
    const wireFlowBlock = mg.match(/\.mg-wire-flow\s*\{[\s\S]*?\}/);
    assert.ok(wireHiBlock && !wireHiBlock[0].includes("drop-shadow"), ".mg-wire.hi must not apply per-wire SVG drop-shadow");
    assert.ok(wireFlowBlock && !wireFlowBlock[0].includes("drop-shadow"), ".mg-wire-flow must not apply per-wire SVG drop-shadow");
  });
});
