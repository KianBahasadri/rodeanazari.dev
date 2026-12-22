// Seamless floating U-shaped margin logic-gate puzzle inspired by Circuit Scramble.
// - Gates point in the direction of signal flow: DOWN (left rail), RIGHT (bottom bridge),
//   UP (right rail).
// - Zero text/numbers/labels inside gates or switches (pure IEEE symbols + tactile pads).
// - Zero dead-end nodes: every stage's output junction feeds directly into the next stage.
// - Zero boxes, zero backgrounds, zero section copy — fills the empty desktop margins.
//
// Exports pure circuit evaluator + geometry helper when loaded in Node.

(function () {
  "use strict";

  const SECRET_VIDEO_ID = "dQw4w9WgXcQ";
  const SECRET_WATCH_URL = `https://www.youtube.com/watch?v=${SECRET_VIDEO_ID}`;
  const SECRET_EMBED_URL = `https://www.youtube.com/embed/${SECRET_VIDEO_ID}?autoplay=1&rel=0&playsinline=1`;

  const SWITCH_NAMES = [
    "a0", "a1",
    "b0", "b1",
    "c0", "c1",
    "d0", "d1",
    "e0", "e1",
    "f0", "f1",
  ];

  const WINNING_STATE = {
    a0: 0, a1: 1,
    b0: 1, b1: 1,
    c0: 0, c1: 1,
    d0: 1, d1: 1,
    e0: 0, e1: 1,
    f0: 0, f1: 1,
  };

  function parsePuzzleQuery(search) {
    const p = new URLSearchParams(search || "").get("puzzle");
    const norm = (p || "").trim().toLowerCase();
    return { solve: norm === "solve" || norm === "solved" };
  }

  // Pure-chain 6-stage coupled circuit (12 switches, all start at 0):
  //   - S1 starts with a downward AND gate (a0 & a1 -> N1)
  //   - 0 auto-passes on every newly unlocked stage
  //   - Every stage's output node N_k feeds directly into Stage k+1
  //   - S6 requires backtracking all the way to S1 (a0=0, b0=1) if player rode a0=1
  function evaluateCircuit(s) {
    const a0 = s.a0 ? 1 : 0;
    const a1 = s.a1 ? 1 : 0;
    const b0 = s.b0 ? 1 : 0;
    const b1 = s.b1 ? 1 : 0;
    const c0 = s.c0 ? 1 : 0;
    const c1 = s.c1 ? 1 : 0;
    const d0 = s.d0 ? 1 : 0;
    const d1 = s.d1 ? 1 : 0;
    const e0 = s.e0 ? 1 : 0;
    const e1 = s.e1 ? 1 : 0;
    const f0 = s.f0 ? 1 : 0;
    const f1 = s.f1 ? 1 : 0;

    // Stage 1 (Top-Left, ↓): AND(a0, a1) -> N1; bus out (N1, a0)
    const N1 = a0 & a1;

    // Stage 2 (Mid-Left, ↓): bus in (N1, a0) + (b0, b1) -> N2; bus out (N2, a0)
    const g2a = N1 ^ b0;
    const g2b = b0 | b1;
    const N2 = g2a & g2b;

    // Stage 3 (Lower-Left, ↓): bus in (N2, a0) + (c0, c1) -> N3; bus out (N3, c0)
    const g3a = (a0 & c1) ^ 1;
    const g3b = c0 ^ c1;
    const N3 = g3a & N2 & g3b;

    // Stage 4 (Bottom Bridge, →): bus in (N3, c0) + (d0, d1) -> N4; bus out (N4, d0)
    const g4a = c0 ^ d0;
    const g4b = d0 | d1;
    const N4 = g4a & N3 & g4b;

    // Stage 5 (Lower-Right, ↑): bus in (N4, d0) + (e0, e1) -> N5; bus out (N5, d0)
    const g5a = (d0 & e0) ^ 1;
    const g5b = e0 ^ e1;
    const N5 = g5a & N4 & g5b;

    // Stage 6 (Upper-Right Finale, ↑): bus in (N5, d0) + (f0, f1) -> N6
    const g6a = d0 & f1;
    const g6b = f0 ^ f1;
    const N6 = g6a & N5 & g6b;

    return {
      a0, a1, b0, b1, c0, c1, d0, d1, e0, e1, f0, f1,
      g2a, g2b,
      g3a, g3b,
      g4a, g4b,
      g5a, g5b,
      g6a, g6b,
      N1, N2, N3, N4, N5, N6,
      nodes: [N1, N2, N3, N4, N5, N6],
    };
  }

  // Responsive column centers inside a vertical rail of width W (zero overlap down to W = 136px).
  function verticalCols(W) {
    const busSideX = Math.max(10, Math.round(W * 0.08));
    const leftEdge = busSideX + 18;
    const rightEdge = W - 24;
    const inner = Math.max(84, rightEdge - leftEdge);
    const gxL = Math.round(leftEdge + inner * 0.14);
    const gxM = Math.round(leftEdge + inner * 0.50);
    const gxR = Math.round(leftEdge + inner * 0.86);
    return { W, busSideX, gxL, gxM, gxR };
  }

  function clampSw(x, W) {
    return Math.max(14, Math.min(W - 14, Math.round(x)));
  }

  const BRIDGE_H = 148;

  function wire(d, val, attrs) {
    const extra = attrs ? ` ${attrs}` : "";
    const base = `<path class="mg-wire ${val ? "hi" : ""}" d="${d}"${extra}/>`;
    if (!val) return base;
    const stageMatch = attrs && attrs.match(/data-stage="\d+"/);
    const flowAttrs = stageMatch ? ` ${stageMatch[0]} data-role="flow"` : "";
    return `${base}<path class="mg-wire-flow" d="${d}"${flowAttrs}/>`;
  }

  function junction(x, y, val, r, attrs) {
    const extra = attrs ? ` ${attrs}` : "";
    return `<circle cx="${x}" cy="${y}" r="${r || 2.8}" fill="${val ? "#3ddc97" : "#34475e"}"${extra}/>`;
  }

  // Inline pass-through node connecting one stage's output directly into the next stage.
  function passNode(cx, cy, val, attrs) {
    const stroke = val ? "#3ddc97" : "#364b63";
    const fill = val ? "#3ddc97" : "#0b0f14";
    const glow = val ? "drop-shadow(0 0 6px rgba(61,220,151,0.75))" : "none";
    const extra = attrs ? ` ${attrs}` : "";
    return `<circle cx="${cx}" cy="${cy}" r="5" fill="${fill}" stroke="${stroke}" stroke-width="1.8" style="filter:${glow}"${extra}/>`;
  }

  // Canonical right-pointing IEEE symbols centered at (0,0), rotated in the direction of flow.
  // ZERO text inside, ZERO spoiler tooltips.
  // Local inputs: x = -14 (back), y = -6 / +6 (or -7, 0, +7 for 3-input AND)
  // Local output: x = +14 (AND/OR/XOR) or +19.5 (NAND incl. bubble)
  function gateSymbol(type, cx, cy, dir, val, attrs) {
    const rot = dir === "down" ? 90 : dir === "up" ? -90 : 0;
    const cls = val ? "mg-gate hi" : "mg-gate";
    const isOr = type === "OR" || type === "XOR";
    const isXor = type === "XOR";
    const isNand = type === "NAND";
    const extra = attrs ? ` ${attrs}` : "";

    const body = isOr
      ? `<path class="mg-gate-body" d="M -14 -12 Q -8 0 -14 12 Q 2 12 14 0 Q 2 -12 -14 -12 Z"/>`
      : `<path class="mg-gate-body" d="M -14 -12 L 2 -12 A 12 12 0 0 1 2 12 L -14 12 Z"/>`;
    const xorArc = isXor
      ? `<path class="mg-wire ${val ? "hi" : ""}" style="stroke-width:1.6" d="M -18.5 -10.5 Q -12.5 0 -18.5 10.5"/>`
      : "";
    const bubble = isNand
      ? `<circle cx="16.8" cy="0" r="2.8" fill="#0b0f14" stroke="${val ? "#3ddc97" : "#364b63"}" stroke-width="1.7"/>`
      : "";

    return `<g class="${cls}" transform="translate(${cx},${cy}) rotate(${rot})"${extra}>${xorArc}${body}${bubble}</g>`;
  }

  // Tactile hardware toggle pad — NO 0/1 text inside.
  function swPad(name, cx, cy, val, attrs) {
    const extra = attrs ? ` ${attrs}` : "";
    return (
      `<g class="mg-sw ${val ? "hi" : ""}" data-sw="${name}" transform="translate(${cx - 11},${cy - 11})"${extra}>` +
        `<rect class="outer" width="22" height="22" rx="5"/>` +
        `<rect class="core" x="6" y="6" width="10" height="10" rx="2.5"/>` +
      `</g>`
    );
  }

  function buildLeftSvg(v, unlocked, W, H) {
    const { busSideX, gxL, gxM, gxR } = verticalCols(W);
    const out = [];

    // Vertical stage centers (all gates point ↓)
    const s1GateY = 104;
    const s1SwY = 48;
    const s1NodeY = 148;

    const s2SwY = Math.max(206, Math.round(H * 0.34));
    const s2GateTopY = s2SwY + 56;
    const s2AndY = s2GateTopY + 56;
    const s2NodeY = s2AndY + 38;

    const s3SwY = Math.max(s2NodeY + 62, Math.round(H * 0.69));
    const s3GateTopY = s3SwY + 56;
    const s3AndY = s3GateTopY + 56;
    const s3NodeY = s3AndY + 38;

    // --- Stage 1 (Top-Left, ↓): AND(a0, a1) -> N1 ---
    out.push(wire(`M ${gxM - 16} ${s1SwY} V ${s1GateY - 26} H ${gxM - 6} V ${s1GateY - 14}`, v.a0));
    out.push(wire(`M ${gxM + 16} ${s1SwY} V ${s1GateY - 26} H ${gxM + 6} V ${s1GateY - 14}`, v.a1));
    out.push(wire(`M ${gxM} ${s1GateY + 14} V ${s1NodeY}`, v.N1));

    // When unlocked, Stage 1's inline node N1 feeds straight downward into Stage 2.
    // Note: the a0 carry bus wire is NOT shown until Stage 3 actually unlocks.
    if (unlocked >= 2) {
      const s2Feed = `data-stage="2" data-role="feed" data-primary="1"`;
      const s2Inner1 = `data-stage="2" data-role="inner-wire" data-step="1"`;
      const s2Inner2 = `data-stage="2" data-role="inner-wire" data-step="2"`;
      const s2Node1 = `data-stage="2" data-role="node" data-step="1"`;
      const s2Node2 = `data-stage="2" data-role="node" data-step="2"`;

      // N1 drops straight down and routes to Stage 2's left XOR gate ABOVE s2SwY (clear of b0/b1 pads)
      out.push(wire(`M ${gxM} ${s1NodeY} V ${s2SwY - 24} H ${gxL - 6} V ${s2GateTopY - 15.5}`, v.N1, s2Feed));

      // Switches b0, b1 for Stage 2 (kept clear of gxM feed column, matching Stages 3/5/6)
      const b1X = clampSw(gxR + 12, W);
      const b0X = Math.min(b1X - 26, gxR - 14);

      // b0 -> XOR (gxL) & OR (gxR) along upper lane (s2GateTopY - 26)
      out.push(wire(`M ${b0X} ${s2SwY} V ${s2GateTopY - 26} H ${gxL + 6} V ${s2GateTopY - 15.5}`, v.b0, s2Inner1));
      out.push(wire(`M ${b0X} ${s2GateTopY - 26} H ${gxR - 6} V ${s2GateTopY - 11.5}`, v.b0, s2Inner1));
      out.push(junction(b0X, s2GateTopY - 26, v.b0, 2.8, s2Node1));

      // b1 -> OR (gxR) along lower lane (s2GateTopY - 19) so wires never butt end-to-end
      out.push(wire(`M ${b1X} ${s2SwY} V ${s2GateTopY - 19} H ${gxR + 6} V ${s2GateTopY - 11.5}`, v.b1, s2Inner1));

      // g2a (XOR) & g2b (OR) -> AND (gxM) -> N2
      out.push(wire(`M ${gxL} ${s2GateTopY + 14} V ${s2AndY - 22} H ${gxM - 6} V ${s2AndY - 14}`, v.g2a, s2Inner2));
      out.push(wire(`M ${gxR} ${s2GateTopY + 14} V ${s2AndY - 22} H ${gxM + 6} V ${s2AndY - 14}`, v.g2b, s2Inner2));
      out.push(wire(`M ${gxM} ${s2AndY + 14} V ${s2NodeY}`, v.N2, s2Inner2));

      // Stage 3 unlocked: continuous a0 carry bus from Stage 1 AND N2 drop straight into Stage 3
      if (unlocked >= 3) {
        const s3FeedP = `data-stage="3" data-role="feed" data-primary="1"`;
        const s3FeedS = `data-stage="3" data-role="feed"`;
        const s3Src = `data-stage="3" data-role="node" data-step="0"`;
        const s3Inner1 = `data-stage="3" data-role="inner-wire" data-step="1"`;
        const s3Inner2 = `data-stage="3" data-role="inner-wire" data-step="2"`;
        const s3Node1 = `data-stage="3" data-role="node" data-step="1"`;
        const s3Node2 = `data-stage="3" data-role="node" data-step="2"`;

        // Continuous a0 carry bus along outer-left bus lane down to Stage 3 NAND (gxL)
        out.push(wire(`M ${gxM - 16} ${s1SwY + 14} H ${busSideX} V ${s3GateTopY - 26} H ${gxL - 6} V ${s3GateTopY - 14}`, v.a0, s3FeedS));
        out.push(junction(gxM - 16, s1SwY + 14, v.a0, 2.8, s3Src));

        // Carry N2 straight down into Stage 3 center AND (gxM middle pin)
        out.push(wire(`M ${gxM} ${s2NodeY} V ${s3AndY - 14}`, v.N2, s3FeedP));

        // Stage 3 switches: c1 inner-left, c0 outer-right (zero wire crossing through pads!)
        const c0X = clampSw(gxR + 12, W);
        const c1X = Math.min(c0X - 26, gxR - 14);

        // c1 -> NAND (gxL right pin) & XOR (gxR left pin)
        out.push(wire(`M ${c1X} ${s3SwY} V ${s3GateTopY - 32} H ${gxL + 6} V ${s3GateTopY - 14}`, v.c1, s3Inner1));
        out.push(wire(`M ${c1X} ${s3GateTopY - 32} V ${s3GateTopY - 22} H ${gxR - 6} V ${s3GateTopY - 15.5}`, v.c1, s3Inner1));
        out.push(junction(c1X, s3GateTopY - 32, v.c1, 2.8, s3Node1));

        // c0 -> XOR (gxR right pin)
        out.push(wire(`M ${c0X} ${s3SwY} V ${s3GateTopY - 22} H ${gxR + 6} V ${s3GateTopY - 15.5}`, v.c0, s3Inner1));

        // g3a (NAND) & g3b (XOR) -> 3-input AND (gxM) -> N3
        out.push(wire(`M ${gxL} ${s3GateTopY + 19.5} V ${s3AndY - 22} H ${gxM - 7} V ${s3AndY - 14}`, v.g3a, s3Inner2));
        out.push(wire(`M ${gxR} ${s3GateTopY + 14} V ${s3AndY - 22} H ${gxM + 7} V ${s3AndY - 14}`, v.g3b, s3Inner2));
        out.push(wire(`M ${gxM} ${s3AndY + 14} V ${s3NodeY}`, v.N3, s3Inner2));

        // When Stage 4 unlocks, N3 and c0 drop straight out bottom of Left Rail to Bottom Bridge
        if (unlocked >= 4) {
          out.push(wire(`M ${gxM} ${s3NodeY} V ${H}`, v.N3, `data-stage="4" data-role="feed" data-leg="1" data-primary="1"`));
          // c0 taps cleanly out right edge of c0 pad (never crosses c1!) straight down to bridge
          out.push(wire(`M ${c0X + 11} ${s3SwY} H ${W - 4} V ${H}`, v.c0, `data-stage="4" data-role="feed" data-leg="1"`));
        }

        // Foreground Stage 3 nodes
        out.push(swPad("c1", c1X, s3SwY, v.c1, s3Node1));
        out.push(swPad("c0", c0X, s3SwY, v.c0, s3Node1));
        out.push(gateSymbol("NAND", gxL, s3GateTopY, "down", v.g3a, s3Node1));
        out.push(gateSymbol("XOR", gxR, s3GateTopY, "down", v.g3b, s3Node1));
        out.push(gateSymbol("AND", gxM, s3AndY, "down", v.N3, s3Node2));
        out.push(passNode(gxM, s3NodeY, v.N3, s3Node2));
      }

      // Foreground Stage 2 nodes
      out.push(swPad("b0", b0X, s2SwY, v.b0, s2Node1));
      out.push(swPad("b1", b1X, s2SwY, v.b1, s2Node1));
      out.push(gateSymbol("XOR", gxL, s2GateTopY, "down", v.g2a, s2Node1));
      out.push(gateSymbol("OR", gxR, s2GateTopY, "down", v.g2b, s2Node1));
      out.push(gateSymbol("AND", gxM, s2AndY, "down", v.N2, s2Node2));
      out.push(passNode(gxM, s2NodeY, v.N2, s2Node2));
    }

    // Foreground Stage 1 nodes (top-left AND gate pointing ↓)
    out.push(swPad("a0", gxM - 16, s1SwY, v.a0));
    out.push(swPad("a1", gxM + 16, s1SwY, v.a1));
    out.push(gateSymbol("AND", gxM, s1GateY, "down", v.N1));
    out.push(passNode(gxM, s1NodeY, v.N1));

    return `<svg class="mg-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMin meet">${out.join("")}</svg>`;
  }

  function buildBridgeSvg(v, unlocked, BW, leftN3X, leftC0X, rightN4X, rightD0X) {
    const H = BRIDGE_H;
    const cx = Math.round(BW / 2);
    const out = [];

    // Stage 4 (Bottom Bridge, pointing →): bus in (N3, c0) + (d0, d1) -> N4; bus out (N4, d0)
    const dX = cx - 124;
    const d0Y = 48;
    const d1Y = 98;
    const gX = cx - 32;
    const g4aY = 34; // XOR(c0, d0)
    const g4bY = 104; // OR(d0, d1)
    const andX = cx + 62;
    const andY = 69;
    const n4X = cx + 114;

    const s4FeedP = `data-stage="4" data-role="feed" data-leg="2" data-primary="1"`;
    const s4FeedS = `data-stage="4" data-role="feed" data-leg="2"`;
    const s4Inner1 = `data-stage="4" data-role="inner-wire" data-step="1"`;
    const s4Inner2 = `data-stage="4" data-role="inner-wire" data-step="2"`;
    const s4Node1 = `data-stage="4" data-role="node" data-step="1"`;
    const s4Node2 = `data-stage="4" data-role="node" data-step="2"`;

    // Incoming N3 from Left Rail -> center input of 3-input AND (andX - 14, andY)
    out.push(wire(`M ${leftN3X} 0 V ${andY} H ${andX - 14}`, v.N3, s4FeedP));

    // Incoming c0 from Left Rail -> top input of g4a XOR (gX - 15.5, g4aY - 6)
    out.push(wire(`M ${leftC0X} 0 V ${g4aY - 6} H ${gX - 15.5}`, v.c0, s4FeedS));

    // d0 -> g4a bottom input (XOR -15.5) & g4b top input (OR -11.5)
    out.push(wire(`M ${dX + 11} ${d0Y} H ${gX - 28} V ${g4aY + 6} H ${gX - 15.5}`, v.d0, s4Inner1));
    out.push(wire(`M ${gX - 28} ${d0Y} V ${g4bY - 6} H ${gX - 11.5}`, v.d0, s4Inner1));
    out.push(junction(gX - 28, d0Y, v.d0, 2.8, s4Node1));

    // d1 -> g4b bottom input (OR -11.5)
    out.push(wire(`M ${dX + 11} ${d1Y} H ${gX - 20} V ${g4bY + 6} H ${gX - 11.5}`, v.d1, s4Inner1));

    // g4a (XOR) & g4b (OR) -> 3-input AND -> N4
    out.push(wire(`M ${gX + 14} ${g4aY} H ${andX - 24} V ${andY - 7} H ${andX - 14}`, v.g4a, s4Inner2));
    out.push(wire(`M ${gX + 14} ${g4bY} H ${andX - 24} V ${andY + 7} H ${andX - 14}`, v.g4b, s4Inner2));
    out.push(wire(`M ${andX + 14} ${andY} H ${n4X}`, v.N4, s4Inner2));

    // When Stage 5 unlocks, N4 and d0 run straight right and turn UP into Right Rail
    if (unlocked >= 5) {
      out.push(wire(`M ${n4X} ${andY} H ${rightN4X} V 0`, v.N4, `data-stage="5" data-role="feed" data-leg="1" data-primary="1"`));
      out.push(wire(`M ${gX - 28} ${g4bY - 6} V 132 H ${rightD0X} V 0`, v.d0, `data-stage="5" data-role="feed" data-leg="1"`));
      out.push(junction(gX - 28, g4bY - 6, v.d0, 2.8, `data-stage="5" data-role="node" data-step="0"`));
    }

    // Foreground Stage 4 nodes (all gates point →)
    out.push(swPad("d0", dX, d0Y, v.d0, s4Node1));
    out.push(swPad("d1", dX, d1Y, v.d1, s4Node1));
    out.push(gateSymbol("XOR", gX, g4aY, "right", v.g4a, s4Node1));
    out.push(gateSymbol("OR", gX, g4bY, "right", v.g4b, s4Node1));
    out.push(gateSymbol("AND", andX, andY, "right", v.N4, s4Node2));
    out.push(passNode(n4X, andY, v.N4, s4Node2));

    return `<svg class="mg-svg" viewBox="0 0 ${BW} ${H}" preserveAspectRatio="xMinYMin meet">${out.join("")}</svg>`;
  }

  function buildRightSvg(v, unlocked, W, H) {
    const { busSideX, gxL, gxM, gxR } = verticalCols(W);
    const out = [];

    // Right rail flows UPWARD (all gates point ↑)
    const s5SwY = Math.max(440, Math.round(H * 0.87));
    const s5GateBotY = s5SwY - 56;
    const s5AndY = s5GateBotY - 56;
    const s5NodeY = s5AndY - 38;

    const s6SwY = Math.max(210, Math.round(H * 0.36));
    const s6GateBotY = s6SwY - 56;
    const s6AndY = s6GateBotY - 56;
    const s6NodeY = s6AndY - 36;
    const secretY = Math.max(28, s6NodeY - 40);

    // --- Stage 5 (Lower-Right, ↑): bus in (N4, d0) + (e0, e1) -> N5 ---
    if (unlocked >= 5) {
      const s5FeedP = `data-stage="5" data-role="feed" data-leg="2" data-primary="1"`;
      const s5FeedS = `data-stage="5" data-role="feed" data-leg="2"`;
      const s5Inner1 = `data-stage="5" data-role="inner-wire" data-step="1"`;
      const s5Inner2 = `data-stage="5" data-role="inner-wire" data-step="2"`;
      const s5Node1 = `data-stage="5" data-role="node" data-step="1"`;
      const s5Node2 = `data-stage="5" data-role="node" data-step="2"`;

      const e1X = clampSw(gxR + 12, W);
      const e0X = Math.min(e1X - 26, gxR - 14);

      // Incoming d0 (busSideX) -> g5a NAND (gxL left pin)
      out.push(wire(`M ${busSideX} ${H} V ${s5GateBotY + 26} H ${gxL - 6} V ${s5GateBotY + 14}`, v.d0, s5FeedS));

      // Incoming N4 (gxM) -> center pin of 3-input AND
      out.push(wire(`M ${gxM} ${H} V ${s5AndY + 14}`, v.N4, s5FeedP));

      // e0 -> g5a (NAND right pin) & g5b (XOR left pin)
      out.push(wire(`M ${e0X} ${s5SwY} V ${s5GateBotY + 34} H ${gxL + 6} V ${s5GateBotY + 14}`, v.e0, s5Inner1));
      out.push(wire(`M ${e0X} ${s5GateBotY + 34} V ${s5GateBotY + 22} H ${gxR - 6} V ${s5GateBotY + 15.5}`, v.e0, s5Inner1));
      out.push(junction(e0X, s5GateBotY + 34, v.e0, 2.8, s5Node1));

      // e1 -> g5b (XOR right pin)
      out.push(wire(`M ${e1X} ${s5SwY} V ${s5GateBotY + 22} H ${gxR + 6} V ${s5GateBotY + 15.5}`, v.e1, s5Inner1));

      // g5a (NAND) & g5b (XOR) -> 3-input AND -> N5
      out.push(wire(`M ${gxL} ${s5GateBotY - 19.5} V ${s5AndY + 22} H ${gxM - 7} V ${s5AndY + 14}`, v.g5a, s5Inner2));
      out.push(wire(`M ${gxR} ${s5GateBotY - 14} V ${s5AndY + 22} H ${gxM + 7} V ${s5AndY + 14}`, v.g5b, s5Inner2));
      out.push(wire(`M ${gxM} ${s5AndY - 14} V ${s5NodeY}`, v.N5, s5Inner2));

      // --- Stage 6 (Top-Right Finale, ↑): bus in (N5, d0) + (f0, f1) -> N6 -> ▶ ---
      if (unlocked >= 6) {
        const s6FeedP = `data-stage="6" data-role="feed" data-primary="1"`;
        const s6FeedS = `data-stage="6" data-role="feed"`;
        const s6Src = `data-stage="6" data-role="node" data-step="0"`;
        const s6Inner1 = `data-stage="6" data-role="inner-wire" data-step="1"`;
        const s6Inner2 = `data-stage="6" data-role="inner-wire" data-step="2"`;
        const s6Node1 = `data-stage="6" data-role="node" data-step="1"`;
        const s6Node2 = `data-stage="6" data-role="node" data-step="2"`;

        const f1X = clampSw(gxR + 12, W);
        const f0X = Math.min(f1X - 26, gxR - 14);

        // Carry d0 upward along outer-left bus lane to g6a AND (gxL left pin)
        out.push(wire(`M ${busSideX} ${s5GateBotY + 26} V ${s6GateBotY + 26} H ${gxL - 6} V ${s6GateBotY + 14}`, v.d0, s6FeedS));
        out.push(junction(busSideX, s5GateBotY + 26, v.d0, 2.8, s6Src));

        // Carry N5 straight up into Stage 6 center 3-input AND
        out.push(wire(`M ${gxM} ${s5NodeY} V ${s6AndY + 14}`, v.N5, s6FeedP));

        // f1 -> g6a (AND right pin) & g6b (XOR right pin)
        out.push(wire(`M ${f1X} ${s6SwY} V ${s6GateBotY + 34} H ${gxL + 6} V ${s6GateBotY + 14}`, v.f1, s6Inner1));
        out.push(wire(`M ${f1X} ${s6GateBotY + 34} V ${s6GateBotY + 22} H ${gxR + 6} V ${s6GateBotY + 15.5}`, v.f1, s6Inner1));
        out.push(junction(f1X, s6GateBotY + 34, v.f1, 2.8, s6Node1));

        // f0 -> g6b (XOR left pin)
        out.push(wire(`M ${f0X} ${s6SwY} V ${s6GateBotY + 22} H ${gxR - 6} V ${s6GateBotY + 15.5}`, v.f0, s6Inner1));

        // g6a (AND) & g6b (XOR) -> 3-input AND -> N6 -> ▶
        out.push(wire(`M ${gxL} ${s6GateBotY - 14} V ${s6AndY + 22} H ${gxM - 7} V ${s6AndY + 14}`, v.g6a, s6Inner2));
        out.push(wire(`M ${gxR} ${s6GateBotY - 14} V ${s6AndY + 22} H ${gxM + 7} V ${s6AndY + 14}`, v.g6b, s6Inner2));
        out.push(wire(`M ${gxM} ${s6AndY - 14} V ${s6NodeY}`, v.N6, s6Inner2));
        out.push(wire(`M ${gxM} ${s6NodeY} V ${secretY + 16}`, v.N6, s6Inner2));

        // Foreground Stage 6 nodes
        out.push(swPad("f0", f0X, s6SwY, v.f0, s6Node1));
        out.push(swPad("f1", f1X, s6SwY, v.f1, s6Node1));
        out.push(gateSymbol("AND", gxL, s6GateBotY, "up", v.g6a, s6Node1));
        out.push(gateSymbol("XOR", gxR, s6GateBotY, "up", v.g6b, s6Node1));
        out.push(gateSymbol("AND", gxM, s6AndY, "up", v.N6, s6Node2));
        out.push(passNode(gxM, s6NodeY, v.N6, s6Node2));

        // Floating circular secret play output node (+ padlock badge while locked, beacon when unlocked)
        const secretBadge = v.N6
          ? `<circle class="mg-beacon" r="16"/>`
          : (
            `<g class="mg-lock-badge" transform="translate(15,-12)" aria-hidden="true">` +
              `<circle class="lock-bg" r="9"/>` +
              `<path class="lock-shackle" d="M -3 -1 V -3.6 A 3 3 0 0 1 3 -3.6 V -1"/>` +
              `<rect class="lock-body" x="-4.5" y="-1" width="9" height="6.8" rx="1.6"/>` +
              `<circle class="lock-hole" cx="0" cy="2.4" r="1.1"/>` +
            `</g>`
          );
        const beacon = v.N6 ? secretBadge : "";
        const lockBadge = v.N6 ? "" : secretBadge;
        out.push(
          `<g class="mg-secret-node ${v.N6 ? "unlocked" : "is-locked"}" data-secret="1" transform="translate(${gxM},${secretY})" ${s6Node2}>` +
            `<g class="mg-secret-inner">` +
              beacon +
              `<circle class="ring" r="16"/>` +
              `<polygon points="-4,-6 7,0 -4,6"/>` +
              lockBadge +
            `</g>` +
          `</g>`
        );
      }

      // Foreground Stage 5 nodes
      out.push(swPad("e0", e0X, s5SwY, v.e0, s5Node1));
      out.push(swPad("e1", e1X, s5SwY, v.e1, s5Node1));
      out.push(gateSymbol("NAND", gxL, s5GateBotY, "up", v.g5a, s5Node1));
      out.push(gateSymbol("XOR", gxR, s5GateBotY, "up", v.g5b, s5Node1));
      out.push(gateSymbol("AND", gxM, s5AndY, "up", v.N5, s5Node2));
      out.push(passNode(gxM, s5NodeY, v.N5, s5Node2));
    }

    return `<svg class="mg-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMin meet">${out.join("")}</svg>`;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      evaluateCircuit,
      SWITCH_NAMES,
      WINNING_STATE,
      parsePuzzleQuery,
      verticalCols,
      buildLeftSvg,
      buildBridgeSvg,
      buildRightSvg,
    };
  }
  if (typeof document === "undefined") {
    return;
  }

  function injectStyles() {
    if (document.getElementById("mg-styles")) return;
    const style = document.createElement("style");
    style.id = "mg-styles";
    style.textContent = `
      .mg-rail, .mg-bottom { display: none; }

      @media (min-width: 1260px) {
        .mg-rail {
          display: block;
          position: absolute;
          top: 20px;
          bottom: 20px;
          width: calc((100% - var(--wrap-w, 1040px)) / 2 - 20px);
          z-index: 3;
          pointer-events: none;
          background: transparent;
          border: 0;
        }
        .mg-left { left: 10px; }
        .mg-right { right: 10px; }
        .mg-rail.has-bridge { bottom: ${BRIDGE_H}px; }

        .mg-bottom {
          display: none;
          position: relative;
          z-index: 3;
          width: 100%;
          height: ${BRIDGE_H}px;
          background: transparent;
          border: 0;
          pointer-events: none;
        }
        .mg-bottom.visible {
          display: block;
        }
      }

      .mg-svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
        background: transparent;
      }

      .mg-wire {
        fill: none;
        stroke: #2a3b4f;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
        transition: stroke .18s ease, filter .18s ease;
      }
      .mg-wire.hi {
        stroke: #3ddc97;
        filter: drop-shadow(0 0 3.5px rgba(61, 220, 151, 0.6));
      }
      .mg-wire-flow {
        fill: none;
        stroke: #c8ffea;
        stroke-width: 2.1;
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-dasharray: 9 23;
        filter: drop-shadow(0 0 4px rgba(170, 255, 224, 0.9));
        pointer-events: none;
        animation: mgFlowCurrent 1.15s linear infinite;
      }
      @keyframes mgFlowCurrent {
        from { stroke-dashoffset: 32; }
        to   { stroke-dashoffset: 0; }
      }

      .mg-gate-body {
        fill: #0b0f14;
        stroke: #364b63;
        stroke-width: 1.7;
        transition: stroke .18s ease, fill .18s ease, filter .18s ease;
      }
      .mg-gate.hi .mg-gate-body {
        stroke: #3ddc97;
        fill: rgba(61, 220, 151, 0.13);
        filter: drop-shadow(0 0 4.5px rgba(61, 220, 151, 0.28));
      }

      .mg-sw { cursor: pointer; pointer-events: auto; }
      .mg-sw rect.outer {
        fill: #0e141c;
        stroke: #364b63;
        stroke-width: 1.6;
        transition: stroke .15s ease, fill .15s ease;
      }
      .mg-sw:hover rect.outer { stroke: #3ddc97; }
      .mg-sw.hi rect.outer {
        stroke: #3ddc97;
        fill: rgba(61, 220, 151, 0.14);
      }
      .mg-sw rect.core {
        fill: #1b2634;
        transition: fill .15s ease, filter .15s ease;
      }
      .mg-sw.hi rect.core {
        fill: #3ddc97;
        filter: drop-shadow(0 0 5px rgba(61, 220, 151, 0.8));
      }

      .mg-secret-node { cursor: pointer; pointer-events: auto; }
      .mg-secret-node.is-locked { cursor: not-allowed; }
      .mg-secret-node circle.ring {
        fill: #0b0f14;
        stroke: #364b63;
        stroke-width: 1.8;
        transition: all .2s ease;
      }
      .mg-secret-node.is-locked:hover circle.ring {
        stroke: #f5b951;
        filter: drop-shadow(0 0 8px rgba(245, 185, 81, 0.42));
      }
      .mg-secret-node.is-locked:hover polygon { fill: #f5b951; }
      .mg-secret-node.is-locked:hover .mg-lock-badge {
        animation: mgLockHover 0.45s ease-in-out;
      }
      .mg-secret-node.is-denied .mg-secret-inner {
        animation: mgLockShake 0.42s ease;
      }
      .mg-secret-node.is-denied circle.ring {
        stroke: #ff6b6b !important;
        filter: drop-shadow(0 0 12px rgba(255, 107, 107, 0.65)) !important;
      }
      .mg-secret-node.is-denied .lock-bg { stroke: #ff6b6b; }
      .mg-secret-node.is-denied .lock-body { fill: #ff6b6b; }
      .mg-secret-node.is-denied .lock-shackle { stroke: #ff6b6b; }

      .mg-lock-badge { transform-box: fill-box; transform-origin: center; }
      .mg-lock-badge .lock-bg {
        fill: #14110b;
        stroke: #f5b951;
        stroke-width: 1.4;
      }
      .mg-lock-badge .lock-shackle {
        fill: none;
        stroke: #f5b951;
        stroke-width: 1.5;
        stroke-linecap: round;
      }
      .mg-lock-badge .lock-body { fill: #f5b951; }
      .mg-lock-badge .lock-hole { fill: #14110b; }

      .mg-beacon {
        fill: none;
        stroke: #3ddc97;
        stroke-width: 2;
        transform-box: fill-box;
        transform-origin: center;
        animation: mgBeaconPulse 1.6s ease-out infinite;
        pointer-events: none;
      }
      @keyframes mgBeaconPulse {
        0%   { transform: scale(1); opacity: 0.85; }
        100% { transform: scale(2.05); opacity: 0; }
      }
      @keyframes mgLockHover {
        0%, 100% { transform: translate(15px, -12px) rotate(0deg); }
        25%      { transform: translate(15px, -12px) rotate(-14deg); }
        60%      { transform: translate(15px, -12px) rotate(12deg); }
        85%      { transform: translate(15px, -12px) rotate(-6deg); }
      }
      @keyframes mgLockShake {
        0%, 100% { transform: translateX(0); }
        18%      { transform: translateX(-5px); }
        36%      { transform: translateX(5px); }
        54%      { transform: translateX(-4px); }
        72%      { transform: translateX(4px); }
        88%      { transform: translateX(-2px); }
      }

      .mg-secret-node.unlocked circle.ring {
        fill: #3ddc97;
        stroke: #3ddc97;
        filter: drop-shadow(0 0 12px rgba(61, 220, 151, 0.85));
      }
      .mg-secret-node polygon {
        fill: #8597ab;
        transition: fill .2s ease;
      }
      .mg-secret-node.unlocked polygon { fill: #07130e; }

      /* Big pointer callout aiming at the unlocked play button */
      .mg-callout {
        position: fixed;
        z-index: 850;
        display: none;
        align-items: center;
        gap: 14px;
        width: min(320px, calc(100vw - 88px));
        padding: 16px 18px;
        border-radius: 14px;
        background: rgba(9, 17, 24, 0.94);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        border: 1.5px solid #3ddc97;
        box-shadow: 0 22px 60px rgba(0, 0, 0, 0.72), 0 0 32px rgba(61, 220, 151, 0.28);
        color: #e6f4ee;
        opacity: 0;
        transform: translateY(8px) scale(0.96);
        transition: opacity .24s ease, transform .24s cubic-bezier(0.16, 1, 0.3, 1);
      }
      .mg-callout.is-visible { display: flex; }
      .mg-callout.is-open { opacity: 1; transform: translateY(0) scale(1); }
      .mg-callout-copy { display: flex; flex-direction: column; gap: 5px; flex: 1; min-width: 0; }
      .mg-callout-kicker {
        font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
        font-size: .64rem;
        font-weight: 700;
        letter-spacing: .09em;
        color: #3ddc97;
      }
      .mg-callout-title {
        margin: 0;
        font-family: "Chakra Petch", system-ui, sans-serif;
        font-size: 1.38rem;
        font-weight: 700;
        line-height: 1.1;
        color: #fff;
      }
      .mg-callout-sub {
        margin: 0;
        font-size: .82rem;
        line-height: 1.35;
        color: #b7c8d6;
      }
      .mg-callout-arrow {
        font-size: 1.75rem;
        font-weight: 800;
        color: #3ddc97;
        line-height: 1;
        text-shadow: 0 0 14px rgba(61, 220, 151, 0.85);
        animation: mgArrowNudge 0.85s ease-in-out infinite alternate;
      }
      @keyframes mgArrowNudge {
        from { transform: translateX(-3px); }
        to   { transform: translateX(6px); }
      }
      .mg-callout-close {
        position: absolute;
        top: 8px;
        right: 9px;
        background: transparent;
        border: 0;
        color: #8597ab;
        font-size: 1rem;
        line-height: 1;
        cursor: pointer;
        padding: 2px 4px;
      }
      .mg-callout-close:hover { color: #fff; }

      .mg-flow-tip {
        fill: #dcfff2;
        filter: drop-shadow(0 0 6px #3ddc97) drop-shadow(0 0 12px rgba(61, 220, 151, 0.9));
        pointer-events: none;
      }

      /* Secret Video Modal */
      .mg-modal-bg {
        position: fixed;
        inset: 0;
        z-index: 999;
        background: rgba(5, 8, 12, 0.86);
        backdrop-filter: blur(5px);
        display: none;
        place-items: center;
        padding: 20px;
      }
      .mg-modal-bg.open { display: grid; }
      .mg-modal {
        width: min(760px, 94vw);
        background: #0d1219;
        border: 1px solid #3ddc97;
        border-radius: 12px;
        overflow: hidden;
        box-shadow: 0 24px 80px rgba(0, 0, 0, 0.7), 0 0 36px rgba(61, 220, 151, 0.14);
      }
      .mg-modal-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 16px;
        background: #0b0f14;
        border-bottom: 1px solid #233040;
        font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
        font-size: .82rem;
        color: #3ddc97;
      }
      .mg-modal-close {
        background: #121821;
        border: 1px solid #233040;
        color: #d7e0ea;
        width: 30px;
        height: 30px;
        border-radius: 6px;
        font-size: 1.1rem;
        cursor: pointer;
      }
      .mg-modal-close:hover { border-color: #3ddc97; color: #3ddc97; }
      .mg-modal-video {
        position: relative;
        aspect-ratio: 16 / 9;
        background: #000;
      }
      .mg-modal-video iframe {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        border: 0;
      }
      .mg-modal-foot {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 12px 16px;
        background: #0b0f14;
        border-top: 1px solid #233040;
        font-size: .82rem;
        color: #8597ab;
      }
      .mg-modal-foot a {
        color: #08120e;
        background: #3ddc97;
        text-decoration: none;
        padding: 6px 12px;
        border-radius: 6px;
        font-weight: 700;
        font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
        font-size: .76rem;
      }
      .mg-modal-foot a:hover { filter: brightness(1.08); }
    `;
    document.head.appendChild(style);
  }

  function createModal() {
    const bg = document.createElement("div");
    bg.className = "mg-modal-bg";
    bg.id = "mgModalBg";
    bg.innerHTML =
      `<div class="mg-modal" role="dialog" aria-modal="true" aria-label="Secret unlocked video">` +
        `<div class="mg-modal-head">` +
          `<span>&gt; circuit_solved // secret unlocked</span>` +
          `<button type="button" class="mg-modal-close" id="mgModalClose" aria-label="Close">×</button>` +
        `</div>` +
        `<div class="mg-modal-video" id="mgModalVideo"></div>` +
        `<div class="mg-modal-foot">` +
          `<span>Signal reached the output.</span>` +
          `<a href="${SECRET_WATCH_URL}" target="_blank" rel="noopener">Watch on YouTube ↗</a>` +
        `</div>` +
      `</div>`;
    document.body.appendChild(bg);

    function close() {
      bg.classList.remove("open");
      document.getElementById("mgModalVideo").innerHTML = "";
      window.PortfolioAudio?.resumeAfterModal();
    }
    bg.querySelector("#mgModalClose").addEventListener("click", close);
    bg.addEventListener("click", (e) => {
      if (e.target === bg) close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && bg.classList.contains("open")) close();
    });

    return {
      open() {
        window.PortfolioAudio?.pauseForModal();
        document.getElementById("mgModalVideo").innerHTML =
          `<iframe src="${SECRET_EMBED_URL}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen title="Secret video"></iframe>`;
        bg.classList.add("open");
      },
    };
  }

  function createUnlockCallout() {
    const el = document.createElement("div");
    el.className = "mg-callout";
    el.id = "mgUnlockCallout";
    el.setAttribute("role", "status");
    el.innerHTML =
      `<button type="button" class="mg-callout-close" aria-label="Dismiss callout">×</button>` +
      `<div class="mg-callout-copy">` +
        `<span class="mg-callout-kicker">CIRCUIT SOLVED // UNLOCKED</span>` +
        `<h4 class="mg-callout-title">Secret Unlocked!</h4>` +
        `<p class="mg-callout-sub">Click the glowing ▶ button to play the secret video.</p>` +
      `</div>` +
      `<span class="mg-callout-arrow" aria-hidden="true">→</span>`;
    document.body.appendChild(el);

    let activeTarget = null;
    let hideTimer = null;

    function position() {
      if (!activeTarget || !el.classList.contains("is-visible")) return;
      const tr = activeTarget.getBoundingClientRect();
      const cw = el.offsetWidth || 300;
      const ch = el.offsetHeight || 110;
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const vh = document.documentElement.clientHeight || window.innerHeight;
      const left = Math.max(12, Math.min(vw - cw - 12, Math.round(tr.left - cw - 18)));
      const top = Math.max(14, Math.min(vh - ch - 14, Math.round(tr.top + tr.height / 2 - ch / 2)));
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
    }

    function hide() {
      activeTarget = null;
      el.classList.remove("is-open");
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        el.classList.remove("is-visible");
        hideTimer = null;
      }, 240);
    }

    function show(targetEl) {
      if (hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
      activeTarget = targetEl;
      if (typeof window.scrollTo === "function") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      el.classList.add("is-visible");
      position();
      requestAnimationFrame(() => {
        position();
        el.classList.add("is-open");
      });
      // Re-position after smooth scroll settles
      setTimeout(position, 280);
      setTimeout(position, 620);
    }

    el.querySelector(".mg-callout-close").addEventListener("click", hide);
    window.addEventListener("scroll", position, { passive: true });
    window.addEventListener("resize", position);
    return { show, hide, updateTarget: (t) => { activeTarget = t; position(); } };
  }

  function init() {
    const left = document.getElementById("mgLeft");
    const bottom = document.getElementById("mgBottom");
    const right = document.getElementById("mgRight");
    if (!left || !bottom || !right) return;

    injectStyles();
    const modal = createModal();
    const callout = createUnlockCallout();

    const state = {};
    for (const k of SWITCH_NAMES) state[k] = 0;
    let unlockedStage = 1;
    let hasCelebrated = false;
    const puzzleQuery = parsePuzzleQuery(typeof window !== "undefined" ? window.location.search : "");
    if (puzzleQuery.solve) {
      for (const k of SWITCH_NAMES) state[k] = WINNING_STATE[k] ? 1 : 0;
      unlockedStage = 6;
      hasCelebrated = true;
    }
    let activeAnimRaf = null;
    let activeAnimStage = 0;

    function clearStageAnim() {
      if (activeAnimRaf) {
        cancelAnimationFrame(activeAnimRaf);
        activeAnimRaf = null;
      }
      for (const tip of document.querySelectorAll(".mg-flow-tip")) {
        tip.remove();
      }
      if (activeAnimStage) {
        const els = document.querySelectorAll(`[data-stage="${activeAnimStage}"]`);
        for (const el of els) {
          el.style.strokeDasharray = "";
          el.style.strokeDashoffset = "";
          el.style.opacity = "";
          el.style.filter = "";
        }
        activeAnimStage = 0;
      }
    }

    function easeOutCubic(x) {
      const t = Math.max(0, Math.min(1, x));
      return 1 - Math.pow(1 - t, 3);
    }

    function animateStageUnlock(stage) {
      clearStageAnim();
      const stageEls = [];
      for (const c of [left, bottom, right]) {
        for (const el of c.querySelectorAll(`[data-stage="${stage}"]`)) {
          stageEls.push(el);
        }
      }
      if (!stageEls.length) return;
      activeAnimStage = stage;

      const leg1Feeds = [];
      const leg2Feeds = [];
      const innerWires1 = [];
      const innerWires2 = [];
      const nodes1 = [];
      const nodes2 = [];
      const flows = [];

      const prepWire = (el) => {
        let len = 0;
        try { len = el.getTotalLength(); } catch { len = 100; }
        el.style.strokeDasharray = `${len}`;
        el.style.strokeDashoffset = `${len}`;
        el.style.opacity = "1";
        return { el, len, tip: null };
      };

      const makeTip = (pathEl) => {
        const svg = pathEl.ownerSVGElement;
        if (!svg) return null;
        const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        c.setAttribute("class", "mg-flow-tip");
        c.setAttribute("r", "3.8");
        c.style.opacity = "0";
        svg.appendChild(c);
        return c;
      };

      for (const el of stageEls) {
        const role = el.getAttribute("data-role");
        const step = el.getAttribute("data-step");
        const leg = el.getAttribute("data-leg");
        if (role === "feed") {
          const item = prepWire(el);
          item.tip = makeTip(el);
          if (leg === "2") leg2Feeds.push(item);
          else leg1Feeds.push(item);
        } else if (role === "inner-wire") {
          const item = prepWire(el);
          if (step === "2") innerWires2.push(item);
          else innerWires1.push(item);
        } else if (role === "flow") {
          el.style.opacity = "0";
          flows.push(el);
        } else if (role === "node") {
          if (step === "1") {
            el.style.opacity = "0";
            nodes1.push(el);
          } else if (step === "2") {
            el.style.opacity = "0";
            nodes2.push(el);
          }
          // step="0" stays at opacity 1 so feeds emerge cleanly from existing junctions
        }
      }

      const maxLen = (arr) => arr.reduce((m, it) => Math.max(m, it.len), 0);
      const hasLeg2 = leg2Feeds.length > 0;
      let leg1Dur = 780;
      let leg2Dur = 0;
      let feedTotal = 780;
      if (hasLeg2) {
        const l1 = maxLen(leg1Feeds);
        const l2 = maxLen(leg2Feeds);
        const totalL = Math.max(1, l1 + l2);
        feedTotal = 940;
        leg1Dur = Math.max(280, Math.min(460, Math.round(feedTotal * (l1 / totalL))));
        leg2Dur = feedTotal - leg1Dur;
      }

      const tHit = feedTotal - 80;
      const totalDur = tHit + 820;

      const updateFeedGroup = (group, p, active) => {
        const ep = easeOutCubic(p);
        for (const item of group) {
          const drawn = item.len * ep;
          item.el.style.strokeDashoffset = `${(item.len - drawn).toFixed(2)}`;
          if (item.tip) {
            if (active && p > 0 && p < 1) {
              try {
                const pt = item.el.getPointAtLength(drawn);
                item.tip.setAttribute("cx", pt.x.toFixed(1));
                item.tip.setAttribute("cy", pt.y.toFixed(1));
                const fade = p < 0.08 ? p / 0.08 : p > 0.88 ? (1 - p) / 0.12 : 1;
                item.tip.style.opacity = fade.toFixed(3);
              } catch {
                item.tip.style.opacity = "0";
              }
            } else {
              item.tip.style.opacity = "0";
            }
          }
        }
      };

      const startTs = performance.now();
      const tick = () => {
        const t = Math.max(0, performance.now() - startTs);

        // Feed Phase: Leg 1
        const p1 = Math.min(1, t / Math.max(1, leg1Dur));
        updateFeedGroup(leg1Feeds, p1, t <= leg1Dur);

        // Feed Phase: Leg 2 (cross-container seam handoff for S4 / S5)
        if (hasLeg2) {
          const p2 = t <= leg1Dur ? 0 : Math.min(1, (t - leg1Dur) / Math.max(1, leg2Dur));
          updateFeedGroup(leg2Feeds, p2, t > leg1Dur && t <= feedTotal);
        }

        // Circuit Impact & Cascade Phase (slower, smoother Tron reveal)
        const n1p = Math.max(0, Math.min(1, (t - tHit) / 360));
        for (const el of nodes1) {
          el.style.opacity = n1p.toFixed(3);
          if (n1p > 0 && n1p < 0.75) {
            el.style.filter = `drop-shadow(0 0 ${(6 * (1 - n1p)).toFixed(1)}px rgba(61, 220, 151, 0.75))`;
          } else {
            el.style.filter = "";
          }
        }

        const w1p = easeOutCubic((t - (tHit + 80)) / 420);
        for (const item of innerWires1) {
          item.el.style.strokeDashoffset = `${(item.len * (1 - w1p)).toFixed(2)}`;
        }

        const w2p = easeOutCubic((t - (tHit + 320)) / 420);
        for (const item of innerWires2) {
          item.el.style.strokeDashoffset = `${(item.len * (1 - w2p)).toFixed(2)}`;
        }

        const n2p = Math.max(0, Math.min(1, (t - (tHit + 420)) / 360));
        for (const el of nodes2) {
          el.style.opacity = n2p.toFixed(3);
          if (n2p > 0 && n2p < 0.75) {
            el.style.filter = `drop-shadow(0 0 ${(6 * (1 - n2p)).toFixed(1)}px rgba(61, 220, 151, 0.75))`;
          } else {
            el.style.filter = "";
          }
        }

        for (const el of flows) {
          el.style.opacity = n2p.toFixed(3);
        }

        if (t < totalDur) {
          activeAnimRaf = requestAnimationFrame(tick);
        } else {
          clearStageAnim();
        }
      };

      activeAnimRaf = requestAnimationFrame(tick);
    }

    function render(animateStage) {
      clearStageAnim();
      const hasBridge = unlockedStage >= 4;
      left.classList.toggle("has-bridge", hasBridge);
      right.classList.toggle("has-bridge", hasBridge);
      bottom.classList.toggle("visible", hasBridge);

      const leftRect = left.getBoundingClientRect();
      const rightRect = right.getBoundingClientRect();
      const W = Math.round(leftRect.width);
      const H = Math.round(leftRect.height);
      if (W < 80 || H < 200) return;

      const RW = Math.round(rightRect.width) || W;
      const RH = Math.round(rightRect.height) || H;

      const v = evaluateCircuit(state);
      left.innerHTML = buildLeftSvg(v, unlockedStage, W, H);
      right.innerHTML = buildRightSvg(v, unlockedStage, RW, RH);

      if (hasBridge) {
        const bRect = bottom.getBoundingClientRect();
        const BW = Math.round(bRect.width);
        const lc = verticalCols(W);
        const rc = verticalCols(RW);
        const leftN3X = Math.round(leftRect.left - bRect.left + lc.gxM);
        const leftC0X = Math.round(leftRect.left - bRect.left + W - 4);
        const rightN4X = Math.round(rightRect.left - bRect.left + rc.gxM);
        const rightD0X = Math.round(rightRect.left - bRect.left + rc.busSideX);
        bottom.innerHTML = buildBridgeSvg(v, unlockedStage, BW, leftN3X, leftC0X, rightN4X, rightD0X);
      } else {
        bottom.innerHTML = "";
      }

      if (animateStage && animateStage >= 2) {
        animateStageUnlock(animateStage);
      }
      const sr = (document.getElementById("pageShell") || document.body).getBoundingClientRect();
      lastShellW = Math.round(sr.width);
      lastShellH = Math.round(sr.height);
    }

    function handleClick(e) {
      const secretEl = e.target.closest("[data-secret]");
      if (secretEl) {
        if (evaluateCircuit(state).N6 === 1) {
          callout.hide();
          modal.open();
        } else {
          // Emphasize locked state with shake + amber/red flash
          secretEl.classList.remove("is-denied");
          void secretEl.getBoundingClientRect();
          secretEl.classList.add("is-denied");
          setTimeout(() => secretEl.classList.remove("is-denied"), 460);
          window.PortfolioAudio?.playSwitch(false);
        }
        return;
      }

      const sw = e.target.closest("[data-sw]");
      if (!sw) return;
      const name = sw.dataset.sw;
      state[name] = state[name] ? 0 : 1;
      window.PortfolioAudio?.playSwitch(state[name] === 1);

      const v = evaluateCircuit(state);
      // Advance whenever the current frontier stage's output node fires HIGH
      if (unlockedStage < 6 && v.nodes[unlockedStage - 1] === 1) {
        unlockedStage++;
        window.PortfolioAudio?.playStageUnlock(unlockedStage);
        render(unlockedStage);
        return;
      } else if (unlockedStage === 6 && v.N6 === 1 && !hasCelebrated) {
        hasCelebrated = true;
        window.PortfolioAudio?.playWin();
        render(0);
        setTimeout(() => {
          const target = right.querySelector('[data-secret="1"]');
          if (target) callout.show(target);
        }, 180);
        return;
      }
      render(0);
    }

    left.addEventListener("click", handleClick);
    bottom.addEventListener("click", handleClick);
    right.addEventListener("click", handleClick);

    let rafId = null;
    let lastShellW = 0;
    let lastShellH = 0;
    const shellEl = document.getElementById("pageShell") || document.body;
    const recordShellSize = () => {
      const r = shellEl.getBoundingClientRect();
      lastShellW = Math.round(r.width);
      lastShellH = Math.round(r.height);
    };
    const scheduleRender = () => {
      const r = shellEl.getBoundingClientRect();
      const w = Math.round(r.width);
      const h = Math.round(r.height);
      // Never cancel an active pipe-flow unlock animation due to DOM height/content changes
      if (activeAnimRaf && Math.abs(w - lastShellW) < 2) {
        lastShellW = w;
        lastShellH = h;
        return;
      }
      if (w === lastShellW && h === lastShellH) return;
      lastShellW = w;
      lastShellH = h;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => render(0));
    };
    window.addEventListener("resize", () => {
      lastShellW = 0;
      scheduleRender();
    });
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(scheduleRender);
      ro.observe(shellEl);
    }
    render(0);
    recordShellSize();

    if (puzzleQuery.solve) {
      let attempts = 0;
      const showSolvedCallout = () => {
        attempts++;
        if (document.documentElement.classList.contains("intro-active") && attempts < 34) {
          setTimeout(showSolvedCallout, 180);
          return;
        }
        const target = right.querySelector('[data-secret="1"]');
        if (target && target.getBoundingClientRect().width > 0) {
          callout.show(target);
        }
      };
      setTimeout(showSolvedCallout, 200);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
