// Clean dual-image project cards (no MOD codes, no INSPECT clutter, no descriptions)
// + large floating preview tooltip on hover + wide 2-column techno modal on click only.
// Keeps upstream projects.js completely untouched.
//
// Exports pure helpers when loaded in Node for characterization tests.

(function () {
  "use strict";

  const HOVER_TOOLTIP_DELAY_MS = 160;
  const TOOLTIP_HIDE_DELAY_MS = 90;
  const FOCUS_KEYS = [
    "fpga", "rtl", "rf-dsp", "aerospace", "embedded",
    "linux", "hft", "ai-ml", "verification", "robotics", "software",
  ];

  // Verified project telemetry & dual-image galleries curated from Rodean's repos/READMEs.
  const PROJECT_DETAILS = {
    "riscv-rv32i-tmr-core": {
      displayTitle: "RISC-V CPU (Doom + AI)",
      cardTitle: "RISC-V CPU, DOOM & AI Accelerator",
      category: "FPGA · ASIC · ML",
      focus: ["fpga", "rtl", "aerospace", "embedded", "ai-ml", "verification"],
      tags: ["SystemVerilog", "RV32IM", "TMR Fault-Tol", "Sky130 GDSII"],
      metrics: [
        { label: "CLOCK (ARTY A7)", value: "100 MHz" },
        { label: "COREMARK / MHZ", value: "2.500" },
        { label: "TMR 10K FAULTS", value: "0 Fails" },
        { label: "TINY LLM", value: "53.8 tok/s" },
      ],
      highlights: [
        "5-stage RV32IM core formally verified with riscv-formal (54/54 checks) and 100% UVM coverage (238/238 bins).",
        "Runs Doom E1M1 at 100 MHz from SPI flash + 256 MB DDR3 with a 32 KiB 2-way data cache (5,065 frames bit-exact).",
        "16×16 INT8 systolic array packs 2 MACs per DSP48E1 slice (2.41× speedup on stories260K LLM) + Sky130 DRC/LVS-clean GDSII.",
      ],
      gallery: [
        { src: "images/riscv-doom-gameplay.webp", caption: "Doom E1M1 running live on the Arty A7-100T RV32IM SoC" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/riscv-rv32i-tmr-core/main/docs/img/fpgafirstlight.jpg", caption: "First light bring-up on the Digilent Arty A7-100T" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/riscv-rv32i-tmr-core/main/docs/img/asic/run1/layout.png", caption: "Full Sky130 ASIC GDSII layout in KLayout (DRC/LVS clean)" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/riscv-rv32i-tmr-core/main/docs/img/asic/run1/layout-zoom.png", caption: "Zoomed Sky130 standard-cell placement in KLayout" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/riscv-rv32i-tmr-core/main/docs/img/vivado/phase-e/device.png", caption: "Vivado device view — TMR copies A/B/C + voter" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/riscv-rv32i-tmr-core/main/docs/img/vivado/phase-f/device-dsp.png", caption: "DSP48E1 slice packing 2 INT8 MACs for the systolic array" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/riscv-rv32i-tmr-core/main/docs/img/vivado/doom/device.png", caption: "Vivado routed device view — full Doom SoC with DDR3 cache" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/riscv-rv32i-tmr-core/main/docs/img/floorplan_board_core.svg", caption: "SoC and FPGA board floorplan diagram" },
      ],
    },
    "ccsds-meteor-lrpt-receiver": {
      displayTitle: "Weather Satellite Receiver",
      cardTitle: "Real-Time Satellite RF Receiver",
      category: "FPGA · RF / DSP",
      focus: ["fpga", "rtl", "rf-dsp", "aerospace", "embedded"],
      tags: ["SystemVerilog", "72k OQPSK", "CCSDS FEC", "C++ Ground Stn"],
      metrics: [
        { label: "MODULATION", value: "72k OQPSK" },
        { label: "TARGET", value: "Arty A7-100T" },
        { label: "VERIFICATION", value: "Bit-Exact" },
      ],
      highlights: [
        "Full weather-satellite LRPT demodulator chain implemented in SystemVerilog against a Python golden model.",
        "Outdoor V-dipole + SAWbird+ NOAA + RTL-SDR capture replayed through the FPGA receiver for real imagery.",
        "Includes C++ ground station tooling comparing FPGA output directly against SatDump reference frames.",
      ],
      gallery: [
        { src: "images/ccsds-meteor-lrpt-receiver.webp", caption: "Outdoor snow capture setup: V-dipole, SAWbird+ LNA, RTL-SDR & Arty A7", pip: true },
        { src: "https://raw.githubusercontent.com/RodeanAzari/ccsds-meteor-lrpt-receiver/main/docs/media/2026-11-21_phase-e_msu-mr-board-vs-satdump.jpg", caption: "Meteor-M N2-4 MSU-MR satellite imagery: FPGA board vs. SatDump golden decode" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/ccsds-meteor-lrpt-receiver/main/docs/media/2026-11-23_phase-f_msu-mr-gs-image.jpg", caption: "Full decoded satellite pass rendered by the C++ ground station" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/ccsds-meteor-lrpt-receiver/main/docs/media/2026-11-24_phase-f_gs-view.gif", caption: "Live C++ ground station (gs-view) replaying the real pass from FPGA" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/ccsds-meteor-lrpt-receiver/main/docs/media/2026-11-23_phase-c_constellation-lock-real.gif", caption: "Real satellite pass OQPSK carrier constellation lock on FPGA" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/ccsds-meteor-lrpt-receiver/main/docs/media/2026-11-07_phase-b_arty-ethernet.webp", caption: "Digilent Arty A7-100T wired over Ethernet & USB for live I/Q streaming" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/ccsds-meteor-lrpt-receiver/main/docs/media/2026-11-08_phase-e_ber-board.png", caption: "Measured FPGA hardware BER vs. Eb/N0 before and after Viterbi + RS FEC" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/ccsds-meteor-lrpt-receiver/main/docs/media/2026-11-24_phase-e_vivado-device.png", caption: "Vivado routed device view of the full LRPT receiver on Artix-7" },
      ],
    },
    "fpga-itch-orderbook": {
      displayTitle: "FPGA Market Order Book",
      cardTitle: "Ultra-Low-Latency HFT Market Order Book",
      category: "FPGA · HFT",
      focus: ["fpga", "rtl", "hft"],
      tags: ["SystemVerilog", "NASDAQ ITCH 5.0", "Ethernet/UDP", "BRAM"],
      metrics: [
        { label: "PROTOCOL", value: "ITCH 5.0" },
        { label: "DATASET", value: "Full Day" },
        { label: "STORAGE", value: "Block RAM" },
      ],
      highlights: [
        "Hardware Ethernet-to-order-book pipeline reconstructing NASDAQ ITCH 5.0 state directly inside Artix-7 block RAM.",
        "Outputs best bid/offer (BBO) updates back to the host with deterministic hardware timestamps.",
        "Verified message-by-message against a Python golden model across a full trading day on real AAPL data.",
      ],
      gallery: [
        { src: "images/fpga-itch-orderbook.webp", caption: "Bench setup: Rigol oscilloscope on Arty Pmod pins + live order book", pip: true },
        { src: "https://raw.githubusercontent.com/RodeanAzari/fpga-itch-orderbook/main/docs/media/2026-11-23_phase-e_scope-t2-t1-cursors.webp", caption: "Rigol oscilloscope cursors measuring hardware tick-to-trade latency (T2 − T1)" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/fpga-itch-orderbook/main/docs/media/2026-11-09_phase-d_board-full-day-bbo.gif", caption: "Live FPGA order book streaming AAPL's full trading day BBO" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/fpga-itch-orderbook/main/docs/media/2026-11-09_phase-d_board-vs-model-bbo-day.png", caption: "Full-day FPGA BBO trace overlaid against Python golden model" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/fpga-itch-orderbook/main/docs/media/2026-11-11_phase-e_board-latency-t2-t1.png", caption: "Hardware T2 − T1 latency histogram on the Arty A7 (AAPL full day)" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/fpga-itch-orderbook/main/docs/media/2026-11-13_phase-e_board-t2-t0-ct-vs-sf.png", caption: "Cut-through vs. store-and-forward wire-to-output latency (T2 − T0)" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/fpga-itch-orderbook/main/docs/media/2026-11-21_phase-b_ila-frame-mii-to-decoder.png", caption: "Vivado ILA capture of Ethernet MII frame entering the ITCH decoder" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/fpga-itch-orderbook/main/docs/media/2026-11-21_phase-f_vivado-device.png", caption: "Vivado routed device view of the ITCH 5.0 order book pipeline" },
      ],
    },
    Northstake: {
      displayTitle: "Northstake",
      cardTitle: "Construction Tender Compliance SaaS",
      category: "WEB · SAAS",
      focus: ["software"],
      tags: ["Construction Tech", "Tender Analysis", "Compliance", "Web App"],
      metrics: [
        { label: "MARKET", value: "Ontario" },
        { label: "SCOPE", value: "Tenders" },
        { label: "TRACKING", value: "Act Dates" },
      ],
      highlights: [
        "Reads lengthy construction tender packages before bidding to surface key requirements and risks.",
        "Keeps contractor company records organized and ready for repeatable prequalification forms.",
        "Tracks statutory Ontario Construction Act deadlines automatically across active bids and projects.",
      ],
      gallery: [
        { src: "images/northstake.webp", caption: "Northstake platform landing page for Ontario contractors" },
      ],
    },
    locationtransform: {
      displayTitle: "Location Transform",
      cardTitle: "Real-Time Rust & WebAssembly Fourier Engine",
      category: "RUST · WASM",
      focus: ["software"],
      noCardPip: true,
      tags: ["Rust", "WebAssembly", "TypeScript", "Fourier DFT"],
      metrics: [
        { label: "ENGINE", value: "Rust/WASM" },
        { label: "TOLERANCE", value: "0.1%" },
        { label: "RENDERER", value: "Epicycles" },
      ],
      highlights: [
        "Fetches real geographic borders for any country, state, city, or town and decomposes them into Fourier epicycles.",
        "Computes DFT coefficients inside Rust/WebAssembly for crisp real-time rendering in the browser.",
        "Handles multi-island boundaries with separate epicycle sets (mainland, Sicily, Sardinia, and more).",
      ],
      gallery: [
        { src: "images/locationtransform.webp", caption: "Fourier epicycle animation converging on Italy's border" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/locationtransform/main/docs/media/hero.gif", caption: "Live animated Fourier epicycles tracing geographic borders in Rust/WASM" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/locationtransform/main/docs/media/italy-islands.png", caption: "50-term multi-island decomposition: mainland, Sicily & Sardinia" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/locationtransform/main/docs/media/paris-osm.png", caption: "OpenStreetMap boundary extraction and Fourier trace of Paris" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/locationtransform/main/docs/media/colorado-ringing.png", caption: "Gibbs ringing analysis on sharp rectangular borders (Colorado)" },
      ],
    },
    "DMA-Engine": {
      displayTitle: "Linux PCIe DMA Driver",
      cardTitle: "Linux Kernel PCIe DMA Driver & Emulator",
      category: "LINUX KERNEL",
      focus: ["embedded", "linux", "software"],
      tags: ["C", "Linux Driver", "QEMU PCIe", "MSI / BAR0"],
      metrics: [
        { label: "STACK", value: "3 Layers" },
        { label: "BUS", value: "BAR0 / MSI" },
        { label: "MODEL", value: "QEMU PCIe" },
      ],
      highlights: [
        "Descriptor-ring MMIO DMA peripheral spanning QEMU PCIe device emulation, Linux kernel driver, and userspace bench.",
        "Shares one core driver/ABI across both a bare-metal kernel-thread backend and emulated PCIe hardware.",
        "Includes full latency histograms and p50/p99 transfer-size benchmarks comparing host and guest paths.",
      ],
      gallery: [
        { src: "images/DMA-Engine.webp", caption: "dmademo live benchmark suite inside the QEMU Linux guest" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/DMA-Engine/main/docs/imgs/dmademo-guest.gif", caption: "Animated QEMU guest run exercising all three DMA submission paths" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/DMA-Engine/main/docs/imgs/latency-by-size.png", caption: "p50 and p99 DMA latency across transfer sizes (host vs. guest)", pip: true, fit: "contain" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/DMA-Engine/main/docs/imgs/latency-hist-host.png", caption: "Host-side DMA completion latency histograms" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/DMA-Engine/main/docs/imgs/latency-hist-guest-sync.png", caption: "QEMU guest synchronous DMA latency histogram" },
      ],
    },
    "linux-latency-suite": {
      displayTitle: "Linux Latency Analyzer",
      cardTitle: "Real-Time Linux Kernel Latency Profiler",
      category: "LINUX · RT",
      focus: ["embedded", "linux", "robotics"],
      tags: ["C Harness", "PREEMPT_RT", "SMI Analysis", "Kernel Tuning"],
      metrics: [
        { label: "CONFIGS", value: "9 × 3 Runs" },
        { label: "TAIL", value: "p99.99" },
        { label: "FINDING", value: "SMI Floor" },
      ],
      highlights: [
        "Automated C latency harness rebooting unattended through cumulative kernel configs under idle and loaded states.",
        "Reports tail latency up to p99.99 while separating thermally throttled runs and flagging noisy/inconclusive knobs.",
        "Isolates hardware System Management Interrupt (SMI) spikes dwarfing software scheduling jitter.",
      ],
      gallery: [
        { src: "images/linux-latency-suite-knobs.webp", caption: "Per-knob p99.9 latency deltas across idle and loaded runs", fit: "contain", pip: true },
        { src: "https://raw.githubusercontent.com/RodeanAzari/linux-latency-suite/main/docs/imgs/demo-smi.gif", caption: "hwgap catching a 2.09 ms hardware SMI stall live (56× normal jitter)", fit: "contain" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/linux-latency-suite/main/docs/imgs/demo-clock-guard.gif", caption: "clock_guard.py detecting and rejecting a thermally throttled cTDP run", fit: "contain" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/linux-latency-suite/main/docs/imgs/variance_vs_effect.png", caption: "Effect size vs. run-to-run reboot variance across kernel configs", fit: "contain" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/linux-latency-suite/main/docs/imgs/tails_idle.png", caption: "Latency tails per kernel configuration (idle)", fit: "contain" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/linux-latency-suite/main/docs/imgs/tails_loaded.png", caption: "Latency tails per kernel configuration (loaded)", fit: "contain" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/linux-latency-suite/main/docs/imgs/smi_stall_2ms.png", caption: "2.1 ms hardware SMI stall aligned with wakeup latency", fit: "contain" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/linux-latency-suite/main/docs/imgs/memlat_working_set.png", caption: "Memory hierarchy latency: 4 KiB vs. 2 MiB hugepages", fit: "contain" },
      ],
    },
    "polytopia-engine": {
      displayTitle: "Polytopia Strategy AI",
      cardTitle: "C++20 MCTS Strategy Game AI Engine",
      category: "C++ · AI / MCTS",
      focus: ["ai-ml", "software"],
      tags: ["C++20", "MCTS / PUCT", "Self-Play", "4X Simulator"],
      metrics: [
        { label: "LANGUAGE", value: "C++20" },
        { label: "SEARCH", value: "PUCT / MCTS" },
        { label: "STATUS", value: "In Progress" },
      ],
      highlights: [
        "Fast bit-exact C++20 strategy simulator verified against published Tribes paper rulesets.",
        "Action-level Monte Carlo tree search (PUCT) beating RHEA baselines with Wilson 95% confidence bounds.",
        "Designed to feed policy/value self-play neural training aimed at beating strong human players.",
      ],
      gallery: [
        { src: "images/polytopia-engine.webp", caption: "PUCT agent (Xin Xi) match replay beating RHEA baseline" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/polytopia-engine/main/docs/media/2026-11-11-hero-puct-vs-rhea.gif", caption: "Animated match replay: PUCT agent conquering RHEA baseline" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/polytopia-engine/main/docs/media/2026-11-13-p3-headline-tuned.png", caption: "Tuned PUCT win rate against each baseline (Wilson 95% CI)", fit: "contain", pip: true },
        { src: "https://raw.githubusercontent.com/RodeanAzari/polytopia-engine/main/docs/media/2026-11-10-baseline-round-robin.png", caption: "Round-robin baseline win-rate matrix", fit: "contain" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/polytopia-engine/main/docs/media/2026-11-08-sim-speed.png", caption: "Random-playout speed: C++20 simulator vs. Tribes", fit: "contain" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/polytopia-engine/main/docs/media/2026-11-08-replay-viewer.png", caption: "Interactive game-state replay viewer" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/polytopia-engine/main/docs/media/2026-11-08-replay-viewer-fog.png", caption: "Replay viewer with fog-of-war visibility overlay" },
      ],
    },
    "serdes-lab": {
      displayTitle: "200G SerDes FPGA Lab",
      cardTitle: "200G PAM4 SerDes FPGA Link Emulator",
      category: "FPGA · SERDES",
      focus: ["fpga", "rtl", "rf-dsp", "hft"],
      tags: ["SystemVerilog", "PAM4 802.3dj", "KP4 FEC", "Arty A7"],
      metrics: [
        { label: "LINE RATE", value: "200 Gb/s" },
        { label: "BAUD", value: "106.25 GBd" },
        { label: "FEC", value: "KP4 RS544" },
      ],
      highlights: [
        "Bit-true FPGA digital receiver emulator for 200 Gb/s-per-lane IEEE 802.3dj PAM4 backplane channels.",
        "Runs real channel pulse responses through equalization and KP4 RS(544,514) FEC decoding on Artix-7.",
        "Measures rare post-FEC codeword error rates near 10⁻¹² and burst distributions far faster than software sim.",
      ],
      gallery: [
        { src: "images/serdes-lab.webp", caption: "Hardware noise histogram across 7.2e12 samples on Artix-7", cardPosition: "left center" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/serdes-lab/main/docs/media/2026-11-11_phase-c_ila-ffe-eye.png", caption: "Vivado ILA capture of the equalized PAM4 FFE eye diagram", cardPosition: "right center" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/serdes-lab/main/docs/media/2026-11-11_phase-c_ber-hw-vs-model.png", caption: "Hardware FPGA BER vs. bit-exact Python model", fit: "contain" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/serdes-lab/main/docs/media/2026-11-05_phase-a_model-ber-waterfall.png", caption: "200 Gb/s PAM4 channel BER waterfall curve", fit: "contain" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/serdes-lab/main/docs/media/2026-11-05_phase-a_pulse-responses.png", caption: "Emulated IEEE 802.3dj backplane channel pulse responses", fit: "contain" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/serdes-lab/main/docs/media/2026-11-07_phase-a_kp4-errors-per-codeword.png", caption: "KP4 RS(544,514) FEC symbol-error-per-codeword distribution", fit: "contain" },
        { src: "https://raw.githubusercontent.com/RodeanAzari/serdes-lab/main/docs/media/2026-11-07_phase-a_serdespy-overlay.png", caption: "Channel model overlaid against serdespy reference", fit: "contain" },
      ],
    },
    "fpga-rs-core": {
      displayTitle: "Reed-Solomon Error Decoder",
      cardTitle: "Reed-Solomon FEC SystemVerilog IP Core",
      category: "RTL IP · FEC",
      focus: ["fpga", "rtl", "rf-dsp", "aerospace"],
      tags: ["SystemVerilog", "CCSDS RS(255,223)", "KP4 RS(544,514)", "1 sym/clk"],
      metrics: [
        { label: "CCSDS", value: "RS(255,223)" },
        { label: "IEEE KP4", value: "RS(544,514)" },
        { label: "THROUGHPUT", value: "1 sym/clk" },
      ],
      highlights: [
        "Parameterized SystemVerilog Reed-Solomon decoder supporting both GF(2⁸) CCSDS and GF(2¹⁰) 802.3 KP4 codes.",
        "Streams one symbol per clock cycle for continuous satellite and high-speed SerDes pipelines.",
        "Released at tag rs-core-v1.0 and reused across both Meteor-M and SerDes Lab.",
      ],
      schematicType: "rs",
      gallery: [
        { schematicType: "rs", caption: "Parameterized GF(2^m) Reed-Solomon syndrome → Chien → Forney pipeline" },
      ],
    },
    "fpga-eth-core": {
      displayTitle: "FPGA Ethernet & UDP Core",
      cardTitle: "FPGA Ethernet MAC & UDP Stack IP Core",
      category: "RTL IP · NET",
      focus: ["fpga", "rtl", "embedded", "hft"],
      tags: ["SystemVerilog", "10/100 MAC", "UDP Stack", "MII"],
      metrics: [
        { label: "PHY", value: "10/100 MII" },
        { label: "STACK", value: "MAC + UDP" },
        { label: "CONSUMERS", value: "3 Projects" },
      ],
      highlights: [
        "Payload-agnostic 10/100 Ethernet MAC and UDP stack for Xilinx 7-series FPGAs.",
        "Bridges MII PHY nibbles straight into clean AXI-Stream UDP payloads in your design clock domain.",
        "Shared as a versioned git submodule across ITCH Order Book, Meteor-M Receiver, and SerDes Lab.",
      ],
      schematicType: "eth",
      gallery: [
        { schematicType: "eth", caption: "MII PHY nibble interface → MAC RX/TX → UDP framing datapath" },
      ],
    },
    "tb-common": {
      displayTitle: "FPGA Verification Toolkit",
      cardTitle: "AXI-Stream cocotb FPGA Verification Suite",
      category: "VERIFICATION",
      focus: ["fpga", "rtl", "verification"],
      tags: ["Python", "cocotb", "AXI4-Stream", "Scoreboard"],
      metrics: [
        { label: "FRAMEWORK", value: "cocotb" },
        { label: "BUS", value: "AXI-Stream" },
        { label: "RELEASE", value: "v0.1" },
      ],
      highlights: [
        "Reusable cocotb verification toolkit shared across multiple FPGA hardware repositories.",
        "Includes AXI4-Stream driver, monitor, and sink with randomized backpressure injection.",
        "In-order scoreboard reports exact first-mismatch diagnostics with reproducible logged RNG seeds.",
      ],
      schematicType: "tb",
      gallery: [
        { schematicType: "tb", caption: "AXI4-Stream cocotb driver, monitor, scoreboard & seeded RNG loop" },
      ],
    },
  };

  function getProjectDetail(project) {
    const key = project && (project.repo || project.name);
    if (key && PROJECT_DETAILS[key]) return PROJECT_DETAILS[key];
    return {
      displayTitle: (project && project.name) || "Project",
      cardTitle: (project && project.name) || "Project",
      category: "HARDWARE · SW",
      focus: [],
      tags: ["Project"],
      metrics: [{ label: "TYPE", value: "Build" }],
      highlights: [project && project.description ? project.description : "Engineering project."],
      gallery: project && project.image ? [{ src: project.image, caption: project.name }] : [],
    };
  }

  function schematicSvg(type) {
    if (type === "rs") {
      return (
        `<svg class="schematic-svg" viewBox="0 0 420 220" role="img" aria-label="Reed-Solomon decoder pipeline schematic">` +
          `<defs>` +
            `<linearGradient id="sg-rs" x1="0" y1="0" x2="1" y2="1">` +
              `<stop offset="0%" stop-color="#3ddc97" stop-opacity="0.28"/>` +
              `<stop offset="100%" stop-color="#0b1815" stop-opacity="0.05"/>` +
            `</linearGradient>` +
          `</defs>` +
          `<path class="sch-wire" d="M 18 110 H 62 M 136 110 H 168 M 248 110 H 280 M 360 110 H 404"/>` +
          `<path class="sch-wire-dim" d="M 38 110 V 52 H 320 V 82 M 38 110 V 170 H 396"/>` +
          `<rect class="sch-box" x="62" y="82" width="74" height="56" rx="6" fill="url(#sg-rs)"/>` +
          `<rect class="sch-box" x="168" y="82" width="80" height="56" rx="6" fill="url(#sg-rs)"/>` +
          `<rect class="sch-box" x="280" y="82" width="80" height="56" rx="6" fill="url(#sg-rs)"/>` +
          `<text class="sch-lbl" x="99" y="106">SYND</text><text class="sch-sub" x="99" y="122">GF(2^m)</text>` +
          `<text class="sch-lbl" x="208" y="106">BM / KES</text><text class="sch-sub" x="208" y="122">t = 15/16</text>` +
          `<text class="sch-lbl" x="320" y="106">CHIEN</text><text class="sch-sub" x="320" y="122">FORNEY</text>` +
          `<circle class="sch-dot" cx="38" cy="110" r="3.5"/><circle class="sch-dot" cx="404" cy="110" r="3.5"/>` +
          `<text class="sch-cap" x="210" y="34">RS(255,223) · RS(544,514) · 1 SYM / CLK</text>` +
          `<text class="sch-cap" x="210" y="196">CCSDS 131.0-B  //  IEEE 802.3 KP4 FEC</text>` +
        `</svg>`
      );
    }
    if (type === "eth") {
      return (
        `<svg class="schematic-svg" viewBox="0 0 420 220" role="img" aria-label="Ethernet MAC and UDP stack schematic">` +
          `<defs>` +
            `<linearGradient id="sg-eth" x1="0" y1="0" x2="1" y2="1">` +
              `<stop offset="0%" stop-color="#3ddc97" stop-opacity="0.26"/>` +
              `<stop offset="100%" stop-color="#0b1815" stop-opacity="0.05"/>` +
            `</linearGradient>` +
          `</defs>` +
          `<path class="sch-wire" d="M 18 82 H 68 M 148 82 H 184 M 264 82 H 300 M 370 82 H 404"/>` +
          `<path class="sch-wire" d="M 404 142 H 370 M 300 142 H 264 M 184 142 H 148 M 68 142 H 18"/>` +
          `<rect class="sch-box" x="68" y="54" width="80" height="114" rx="6" fill="url(#sg-eth)"/>` +
          `<rect class="sch-box" x="184" y="54" width="80" height="114" rx="6" fill="url(#sg-eth)"/>` +
          `<rect class="sch-box" x="300" y="54" width="70" height="114" rx="6" fill="url(#sg-eth)"/>` +
          `<text class="sch-lbl" x="108" y="106">MII</text><text class="sch-sub" x="108" y="124">PHY 4b</text>` +
          `<text class="sch-lbl" x="224" y="106">MAC</text><text class="sch-sub" x="224" y="124">CRC32</text>` +
          `<text class="sch-lbl" x="335" y="106">UDP</text><text class="sch-sub" x="335" y="124">AXIS</text>` +
          `<circle class="sch-dot" cx="18" cy="82" r="3.2"/><circle class="sch-dot" cx="404" cy="142" r="3.2"/>` +
          `<text class="sch-cap" x="210" y="34">10/100 ETHERNET MAC + UDP CORE</text>` +
          `<text class="sch-cap" x="210" y="196">SHARED SUBMODULE · 3 FPGA SYSTEMS</text>` +
        `</svg>`
      );
    }
    return (
      `<svg class="schematic-svg" viewBox="0 0 420 220" role="img" aria-label="cocotb AXI-Stream testbench schematic">` +
        `<defs>` +
          `<linearGradient id="sg-tb" x1="0" y1="0" x2="1" y2="1">` +
            `<stop offset="0%" stop-color="#3ddc97" stop-opacity="0.26"/>` +
            `<stop offset="100%" stop-color="#0b1815" stop-opacity="0.05"/>` +
          `</linearGradient>` +
        `</defs>` +
        `<path class="sch-wire" d="M 118 82 H 164 M 256 82 H 302 M 76 110 V 162 H 164 M 344 110 V 162 H 256"/>` +
        `<rect class="sch-box" x="34" y="54" width="84" height="56" rx="6" fill="url(#sg-tb)"/>` +
        `<rect class="sch-box" x="164" y="54" width="92" height="56" rx="6" fill="url(#sg-tb)"/>` +
        `<rect class="sch-box" x="302" y="54" width="84" height="56" rx="6" fill="url(#sg-tb)"/>` +
        `<rect class="sch-box" x="164" y="138" width="92" height="44" rx="6" fill="url(#sg-tb)"/>` +
        `<text class="sch-lbl" x="76" y="79">DRIVER</text><text class="sch-sub" x="76" y="95">AXI-S</text>` +
        `<text class="sch-lbl" x="210" y="79">DUT</text><text class="sch-sub" x="210" y="95">RTL</text>` +
        `<text class="sch-lbl" x="344" y="79">SINK</text><text class="sch-sub" x="344" y="95">BP/MON</text>` +
        `<text class="sch-lbl" x="210" y="164">SCOREBOARD</text>` +
        `<circle class="sch-dot" cx="164" cy="82" r="3.2"/><circle class="sch-dot" cx="302" cy="82" r="3.2"/>` +
        `<text class="sch-cap" x="210" y="34">COCOTB · TVALID / TREADY BACKPRESSURE</text>` +
        `<text class="sch-cap" x="210" y="204">SEEDED RNG · FIRST-MISMATCH DIFF</text>` +
      `</svg>`
    );
  }

  function clampNum(v, min, max) {
    return Math.min(Math.max(v, min), max);
  }

  function computeTooltipPosition(cardRect, tipSize, viewport, gap = 12, margin = 12) {
    const cardCenterX = cardRect.left + cardRect.width / 2;
    const maxLeft = Math.max(margin, viewport.width - tipSize.width - margin);
    const left = clampNum(cardCenterX - tipSize.width / 2, margin, maxLeft);

    const spaceAbove = cardRect.top - gap - margin;
    const spaceBelow = viewport.height - cardRect.bottom - gap - margin;
    let place;
    let top;

    if (spaceAbove >= tipSize.height) {
      place = "top";
      top = cardRect.top - gap - tipSize.height;
    } else if (spaceBelow >= tipSize.height) {
      place = "bottom";
      top = cardRect.bottom + gap;
    } else if (spaceAbove >= spaceBelow) {
      place = "top";
      top = clampNum(cardRect.top - gap - tipSize.height, margin, Math.max(margin, viewport.height - tipSize.height - margin));
    } else {
      place = "bottom";
      top = clampNum(cardRect.bottom + gap, margin, Math.max(margin, viewport.height - tipSize.height - margin));
    }

    const arrowX = clampNum(cardCenterX - left, 22, Math.max(22, tipSize.width - 22));
    return {
      left: Math.round(left),
      top: Math.round(top),
      place,
      arrowX: Math.round(arrowX),
    };
  }

  function isAnimatedSrc(src) {
    return /\.gif(?:[?#]|$)/i.test(src || "");
  }

  function selectCardMedia(gallery, opts) {
    const options = opts || {};
    const imgItems = (Array.isArray(gallery) ? gallery : []).filter((g) => g && g.src);
    const animated = imgItems.find((g) => isAnimatedSrc(g.src));
    if (animated) {
      if (options.noPip) {
        return { mode: "single", primary: animated };
      }
      const pip = imgItems.find((g) => g.pip && !isAnimatedSrc(g.src))
        || imgItems.find((g) => !isAnimatedSrc(g.src))
        || null;
      return { mode: "pip", main: animated, pip };
    }
    if (imgItems.length >= 2) {
      return { mode: "dual", primary: imgItems[0], secondary: imgItems[1] };
    }
    if (imgItems.length === 1) {
      return { mode: "single", primary: imgItems[0] };
    }
    return { mode: "schematic" };
  }

  function wrapProjectIndex(index, delta, count) {
    if (count <= 0) return 0;
    return ((index + delta) % count + count) % count;
  }

  function getProjectFocusKeys(project) {
    const d = getProjectDetail(project);
    return Array.isArray(d.focus) ? d.focus : [];
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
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
    };
  }
  if (typeof document === "undefined") {
    return;
  }

  let modalEls = null;
  let tooltipEls = null;
  let closeTimer = null;
  let switchTimer = null;
  let currentModalIdx = 0;
  let tipShowTimer = null;
  let tipHideTimer = null;
  let tipFadeTimer = null;
  let lastTriggerEl = null;

  function clearTipShowTimer() {
    if (tipShowTimer) {
      clearTimeout(tipShowTimer);
      tipShowTimer = null;
    }
  }

  function clearTipHideTimer() {
    if (tipHideTimer) {
      clearTimeout(tipHideTimer);
      tipHideTimer = null;
    }
  }

  function clearTipFadeTimer() {
    if (tipFadeTimer) {
      clearTimeout(tipFadeTimer);
      tipFadeTimer = null;
    }
  }

  function ensureTooltip() {
    if (tooltipEls) return tooltipEls;

    const tip = document.createElement("div");
    tip.className = "pt-tip";
    tip.id = "projectTooltip";
    tip.setAttribute("role", "tooltip");
    tip.setAttribute("aria-hidden", "true");
    tip.setAttribute("data-place", "top");
    tip.innerHTML =
      `<div class="pt-gallery cols-1" id="ptGallery"></div>` +
      `<div class="pt-head">` +
        `<h3 class="pt-title" id="ptTitle"></h3>` +
        `<span class="pt-cat mono" id="ptCat"></span>` +
      `</div>` +
      `<p class="pt-desc" id="ptDesc"></p>` +
      `<div class="pt-meta">` +
        `<div class="pt-pills" id="ptPills"></div>` +
        `<span class="pt-hint mono">Click to open ↗</span>` +
      `</div>` +
      `<span class="pt-arrow" aria-hidden="true"></span>`;

    document.body.appendChild(tip);

    window.addEventListener("scroll", () => hideProjectTooltip(true), { passive: true });
    window.addEventListener("resize", () => hideProjectTooltip(true), { passive: true });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") hideProjectTooltip(true);
    });

    tooltipEls = {
      tip,
      gallery: tip.querySelector("#ptGallery"),
      title: tip.querySelector("#ptTitle"),
      cat: tip.querySelector("#ptCat"),
      desc: tip.querySelector("#ptDesc"),
      pills: tip.querySelector("#ptPills"),
    };
    return tooltipEls;
  }

  function showProjectTooltip(idx, cardEl) {
    if (typeof PROJECTS === "undefined" || !PROJECTS[idx] || !cardEl) return;
    if (document.documentElement.classList.contains("intro-active")) return;
    if (modalEls && modalEls.backdrop.classList.contains("is-visible")) return;

    const p = PROJECTS[idx];
    const d = getProjectDetail(p);
    const els = ensureTooltip();
    const wasOpen = els.tip.classList.contains("is-open");

    clearTipHideTimer();
    clearTipFadeTimer();

    const rawGallery = d.gallery && d.gallery.length
      ? d.gallery
      : (p.image ? [{ src: p.image, caption: p.name }] : []);
    const shots = rawGallery.slice(0, 3);

    els.gallery.className = `pt-gallery cols-${Math.max(1, Math.min(3, shots.length))}`;
    els.gallery.innerHTML = "";
    for (const item of shots) {
      const box = document.createElement("div");
      box.className = "pt-shot";
      if (item.schematicType) {
        box.innerHTML = schematicSvg(item.schematicType);
      } else if (item.src) {
        const img = document.createElement("img");
        img.src = item.src;
        img.alt = item.caption || p.name;
        img.decoding = "async";
        if (item.fit) img.style.objectFit = item.fit;
        box.appendChild(img);
      }
      els.gallery.appendChild(box);
    }
    els.gallery.style.display = shots.length ? "grid" : "none";

    els.title.textContent = d.displayTitle;
    els.cat.textContent = d.category;
    els.desc.textContent = p.description || "";

    els.pills.innerHTML = "";
    for (const m of (d.metrics || []).slice(0, 3)) {
      const pill = document.createElement("span");
      pill.className = "pt-pill mono";
      pill.textContent = `${m.label}: ${m.value}`;
      els.pills.appendChild(pill);
    }

    if (!wasOpen) {
      els.tip.classList.remove("is-open");
    }
    els.tip.classList.add("is-visible");
    els.tip.setAttribute("aria-hidden", "false");

    const cardRect = cardEl.getBoundingClientRect();
    const tipSize = {
      width: els.tip.offsetWidth || 440,
      height: els.tip.offsetHeight || 220,
    };
    const viewport = {
      width: document.documentElement.clientWidth || window.innerWidth,
      height: document.documentElement.clientHeight || window.innerHeight,
    };
    const pos = computeTooltipPosition(cardRect, tipSize, viewport);

    els.tip.style.left = `${pos.left}px`;
    els.tip.style.top = `${pos.top}px`;
    els.tip.setAttribute("data-place", pos.place);
    els.tip.style.setProperty("--pt-arrow-x", `${pos.arrowX}px`);

    if (!wasOpen) {
      void els.tip.offsetWidth;
      requestAnimationFrame(() => {
        els.tip.classList.add("is-open");
      });
    }
  }

  function highlightFocusTags(keys) {
    const line = document.getElementById("focusLine");
    if (!line) return;
    const active = new Set(Array.isArray(keys) ? keys : []);
    line.classList.toggle("has-highlight", active.size > 0);
    for (const el of line.querySelectorAll(".focus-tag[data-focus]")) {
      el.classList.toggle("is-lit", active.has(el.getAttribute("data-focus")));
    }
  }

  function hideProjectTooltip(immediate) {
    clearTipShowTimer();
    clearTipHideTimer();
    clearTipFadeTimer();
    if (immediate) highlightFocusTags([]);
    if (!tooltipEls || !tooltipEls.tip.classList.contains("is-visible")) return;

    tooltipEls.tip.classList.remove("is-open");
    tooltipEls.tip.setAttribute("aria-hidden", "true");
    if (immediate) {
      tooltipEls.tip.classList.remove("is-visible");
    } else {
      tipFadeTimer = setTimeout(() => {
        tooltipEls.tip.classList.remove("is-visible");
        tipFadeTimer = null;
      }, 170);
    }
  }

  function ensureModal() {
    if (modalEls) return modalEls;

    const backdrop = document.createElement("div");
    backdrop.className = "pm-backdrop";
    backdrop.id = "projectModalBackdrop";
    backdrop.setAttribute("aria-hidden", "true");
    backdrop.innerHTML =
      `<div class="pm-stage" id="projectModalStage">` +
        `<button type="button" class="pm-nav pm-nav-prev" id="pmPrev" aria-label="Previous project">` +
          `<svg viewBox="0 0 44 56" aria-hidden="true">` +
            `<polygon class="pm-chev-trail" points="42,6 33,6 20,28 33,50 42,50 29,28"/>` +
            `<polygon class="pm-chev-lead" points="24,6 15,6 2,28 15,50 24,50 11,28"/>` +
          `</svg>` +
        `</button>` +
        `<div class="pm-shell" id="projectModalShell" role="dialog" aria-modal="true" aria-labelledby="pmTitle">` +
          `<div class="pm-head">` +
            `<div class="pm-head-left">` +
              `<span class="pm-led" aria-hidden="true"></span>` +
              `<span class="pm-cat mono" id="pmCat">FPGA</span>` +
              `<span class="pm-counter mono" id="pmCounter">1 / 12</span>` +
            `</div>` +
            `<button type="button" class="pm-close mono" id="pmClose" aria-label="Close project popup">ESC ×</button>` +
          `</div>` +
          `<div class="pm-body" id="pmBody">` +
            `<div class="pm-col-media">` +
              `<div class="pm-viewer" id="pmViewer"></div>` +
              `<div class="pm-caption-row">` +
                `<p class="pm-caption mono" id="pmCaption"></p>` +
                `<span class="pm-photo-count mono" id="pmPhotoCount" hidden></span>` +
              `</div>` +
              `<div class="pm-thumbs" id="pmThumbs"></div>` +
            `</div>` +
            `<div class="pm-col-info">` +
              `<h2 class="pm-title" id="pmTitle"></h2>` +
              `<div class="pm-tags mono" id="pmTags"></div>` +
              `<div class="pm-metrics" id="pmMetrics"></div>` +
              `<p class="pm-desc" id="pmDesc"></p>` +
              `<ul class="pm-highlights" id="pmHighlights"></ul>` +
              `<div class="pm-foot" id="pmFoot"></div>` +
            `</div>` +
          `</div>` +
        `</div>` +
        `<button type="button" class="pm-nav pm-nav-next" id="pmNext" aria-label="Next project">` +
          `<svg viewBox="0 0 44 56" aria-hidden="true">` +
            `<polygon class="pm-chev-trail" points="2,6 11,6 24,28 11,50 2,50 15,28"/>` +
            `<polygon class="pm-chev-lead" points="20,6 29,6 42,28 29,50 20,50 33,28"/>` +
          `</svg>` +
        `</button>` +
      `</div>`;

    document.body.appendChild(backdrop);

    const stage = backdrop.querySelector("#projectModalStage");
    const shell = backdrop.querySelector("#projectModalShell");
    const body = backdrop.querySelector("#pmBody");
    const closeBtn = backdrop.querySelector("#pmClose");
    const prevBtn = backdrop.querySelector("#pmPrev");
    const nextBtn = backdrop.querySelector("#pmNext");

    prevBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      stepProjectModal(-1);
    });
    nextBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      stepProjectModal(1);
    });
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeProjectModal();
    });
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop || e.target === stage) closeProjectModal();
    });
    document.addEventListener("keydown", (e) => {
      if (!backdrop.classList.contains("is-visible")) return;
      if (e.key === "Escape") {
        closeProjectModal();
      } else if (e.key === "ArrowLeft") {
        const tag = e.target && e.target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        stepProjectModal(-1);
      } else if (e.key === "ArrowRight") {
        const tag = e.target && e.target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        stepProjectModal(1);
      }
    });

    modalEls = {
      backdrop,
      stage,
      shell,
      body,
      closeBtn,
      prevBtn,
      nextBtn,
      cat: backdrop.querySelector("#pmCat"),
      counter: backdrop.querySelector("#pmCounter"),
      title: backdrop.querySelector("#pmTitle"),
      tags: backdrop.querySelector("#pmTags"),
      viewer: backdrop.querySelector("#pmViewer"),
      caption: backdrop.querySelector("#pmCaption"),
      photoCount: backdrop.querySelector("#pmPhotoCount"),
      thumbs: backdrop.querySelector("#pmThumbs"),
      metrics: backdrop.querySelector("#pmMetrics"),
      desc: backdrop.querySelector("#pmDesc"),
      highlights: backdrop.querySelector("#pmHighlights"),
      foot: backdrop.querySelector("#pmFoot"),
    };
    return modalEls;
  }

  function renderGalleryItem(els, item, projectName, index, total) {
    els.viewer.innerHTML = "";
    if (item.schematicType) {
      els.viewer.innerHTML = schematicSvg(item.schematicType);
    } else if (item.src) {
      const img = document.createElement("img");
      img.src = item.src;
      img.alt = item.caption || projectName;
      img.decoding = "async";
      // Always contain inside modal viewer so no screenshot or chart is cropped
      els.viewer.appendChild(img);
    }
    els.caption.textContent = item.caption || "";
    els.caption.style.display = item.caption ? "" : "none";
    if (total > 1) {
      els.photoCount.textContent = `${index + 1} / ${total}`;
      els.photoCount.hidden = false;
    } else {
      els.photoCount.hidden = true;
    }
  }

  function populateProjectModal(idx) {
    if (typeof PROJECTS === "undefined" || !PROJECTS[idx]) return;
    currentModalIdx = idx;
    const p = PROJECTS[idx];
    const d = getProjectDetail(p);
    const els = ensureModal();

    const total = PROJECTS.length;
    const prevIdx = wrapProjectIndex(idx, -1, total);
    const nextIdx = wrapProjectIndex(idx, 1, total);
    const prevTitle = getProjectDetail(PROJECTS[prevIdx]).displayTitle;
    const nextTitle = getProjectDetail(PROJECTS[nextIdx]).displayTitle;

    els.cat.textContent = d.category;
    els.counter.textContent = `${idx + 1} / ${total}`;
    els.prevBtn.title = `Previous: ${prevTitle}`;
    els.prevBtn.setAttribute("aria-label", `Previous project: ${prevTitle}`);
    els.nextBtn.title = `Next: ${nextTitle}`;
    els.nextBtn.setAttribute("aria-label", `Next project: ${nextTitle}`);
    els.title.textContent = d.displayTitle;

    els.tags.innerHTML = "";
    for (const t of d.tags) {
      const chip = document.createElement("span");
      chip.className = "pm-tag";
      chip.textContent = t;
      els.tags.appendChild(chip);
    }

    const gallery = d.gallery && d.gallery.length
      ? d.gallery
      : (p.image ? [{ src: p.image, caption: p.name }] : []);

    els.thumbs.innerHTML = "";
    els.thumbs.scrollLeft = 0;
    if (gallery.length > 0) {
      renderGalleryItem(els, gallery[0], p.name, 0, gallery.length);
      if (gallery.length > 1) {
        els.thumbs.style.display = "flex";
        gallery.forEach((item, gi) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "pm-thumb" + (gi === 0 ? " is-active" : "");
          btn.setAttribute("aria-label", `View image ${gi + 1}: ${item.caption || p.name}`);
          if (item.src) {
            const im = document.createElement("img");
            im.src = item.src;
            im.alt = "";
            im.decoding = "async";
            btn.appendChild(im);
          }
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            renderGalleryItem(els, item, p.name, gi, gallery.length);
            for (const b of els.thumbs.querySelectorAll(".pm-thumb")) b.classList.remove("is-active");
            btn.classList.add("is-active");
            window.PortfolioAudio?.playSwitch(true);
          });
          els.thumbs.appendChild(btn);
        });
      } else {
        els.thumbs.style.display = "none";
      }
    }

    els.metrics.innerHTML = "";
    for (const m of d.metrics) {
      const tile = document.createElement("div");
      tile.className = "pm-metric";
      tile.innerHTML = `<span class="pm-m-lbl mono"></span><span class="pm-m-val mono"></span>`;
      tile.querySelector(".pm-m-lbl").textContent = m.label;
      tile.querySelector(".pm-m-val").textContent = m.value;
      els.metrics.appendChild(tile);
    }

    els.desc.textContent = p.description || "";
    els.highlights.innerHTML = "";
    for (const h of d.highlights) {
      const li = document.createElement("li");
      li.textContent = h;
      els.highlights.appendChild(li);
    }

    els.foot.innerHTML = "";
    const primaryUrl = p.link || `https://github.com/RodeanAzari/${p.repo}`;
    const primaryBtn = document.createElement("a");
    primaryBtn.className = "pm-cta pm-cta-primary mono";
    primaryBtn.href = primaryUrl;
    primaryBtn.target = "_blank";
    primaryBtn.rel = "noopener";
    primaryBtn.textContent = p.link ? "Visit Site ↗" : "Open GitHub Repo ↗";
    els.foot.appendChild(primaryBtn);

    if (p.website) {
      const secBtn = document.createElement("a");
      secBtn.className = "pm-cta pm-cta-secondary mono";
      secBtn.href = p.website;
      secBtn.target = "_blank";
      secBtn.rel = "noopener";
      secBtn.textContent = "Live Demo ↗";
      els.foot.appendChild(secBtn);
    }
  }

  function stepProjectModal(delta) {
    if (typeof PROJECTS === "undefined" || !PROJECTS.length) return;
    const els = ensureModal();
    if (!els.backdrop.classList.contains("is-visible")) return;

    const nextIdx = wrapProjectIndex(currentModalIdx, delta, PROJECTS.length);
    if (switchTimer) {
      clearTimeout(switchTimer);
      switchTimer = null;
    }
    window.PortfolioAudio?.playSwitch(true);
    els.body.classList.add("is-switching");
    switchTimer = setTimeout(() => {
      populateProjectModal(nextIdx);
      els.body.scrollTop = 0;
      requestAnimationFrame(() => {
        els.body.classList.remove("is-switching");
      });
      switchTimer = null;
    }, 95);
  }

  function openProjectModal(idx) {
    if (typeof PROJECTS === "undefined" || !PROJECTS[idx]) return;
    hideProjectTooltip(true);

    const els = ensureModal();
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    if (switchTimer) {
      clearTimeout(switchTimer);
      switchTimer = null;
    }

    lastTriggerEl = document.activeElement;
    els.body.classList.remove("is-switching");
    populateProjectModal(idx);

    els.backdrop.classList.remove("is-open");
    els.backdrop.classList.add("is-visible");
    els.backdrop.setAttribute("aria-hidden", "false");
    document.body.classList.add("is-modal-open");
    void els.shell.offsetWidth;

    requestAnimationFrame(() => {
      els.backdrop.classList.add("is-open");
      els.closeBtn.focus({ preventScroll: true });
    });

    window.PortfolioAudio?.playHeroDock();
  }

  function closeProjectModal() {
    hideProjectTooltip(true);
    highlightFocusTags([]);
    if (!modalEls || !modalEls.backdrop.classList.contains("is-visible")) return;
    modalEls.backdrop.classList.remove("is-open");
    modalEls.backdrop.setAttribute("aria-hidden", "true");
    window.PortfolioAudio?.playSwitch(false);
    closeTimer = setTimeout(() => {
      modalEls.backdrop.classList.remove("is-visible");
      if (!document.querySelector(".mg-modal-bg.open")) {
        document.body.classList.remove("is-modal-open");
      }
      if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
        lastTriggerEl.focus({ preventScroll: true });
      }
      closeTimer = null;
    }, 240);
  }

  function renderFlashyProjects(container) {
    if (!container || typeof PROJECTS === "undefined") return;
    container.innerHTML = "";

    PROJECTS.forEach((p, idx) => {
      const d = getProjectDetail(p);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "card";
      card.setAttribute("data-project-idx", String(idx));
      card.setAttribute("aria-label", d.cardTitle || d.displayTitle);

      const media = document.createElement("div");
      media.className = "card-media";

      const sel = selectCardMedia(d.gallery || [], { noPip: d.noCardPip });
      if (sel.mode === "pip") {
        const pipWrap = document.createElement("div");
        pipWrap.className = "card-media-pip";

        const mainImg = document.createElement("img");
        mainImg.className = "card-pip-main";
        mainImg.src = sel.main.src;
        mainImg.alt = d.displayTitle;
        mainImg.loading = "lazy";
        mainImg.decoding = "async";
        if (sel.main.fit) mainImg.style.objectFit = sel.main.fit;
        if (sel.pip) {
          mainImg.addEventListener("error", () => {
            mainImg.src = sel.pip.src;
          }, { once: true });
        }
        pipWrap.appendChild(mainImg);

        if (sel.pip) {
          const inset = document.createElement("div");
          inset.className = "card-pip-inset";
          const pipImg = document.createElement("img");
          pipImg.src = sel.pip.src;
          pipImg.alt = "";
          pipImg.loading = "lazy";
          pipImg.decoding = "async";
          if (sel.pip.fit) {
            pipImg.style.objectFit = sel.pip.fit;
            inset.style.background = "#ffffff";
          }
          pipImg.addEventListener("error", () => {
            inset.remove();
          });
          inset.appendChild(pipImg);
          pipWrap.appendChild(inset);
        }

        media.appendChild(pipWrap);
      } else if (sel.mode === "dual") {
        const dual = document.createElement("div");
        dual.className = "card-media-dual";
        const im1 = document.createElement("img");
        im1.src = sel.primary.src;
        im1.alt = d.displayTitle;
        im1.loading = "lazy";
        im1.decoding = "async";
        if (sel.primary.fit) im1.style.objectFit = sel.primary.fit;
        if (sel.primary.cardPosition) im1.style.objectPosition = sel.primary.cardPosition;

        const im2 = document.createElement("img");
        im2.src = sel.secondary.src;
        im2.alt = "";
        im2.loading = "lazy";
        im2.decoding = "async";
        if (sel.secondary.fit) im2.style.objectFit = sel.secondary.fit;
        if (sel.secondary.cardPosition) im2.style.objectPosition = sel.secondary.cardPosition;
        im2.addEventListener("error", () => {
          im2.remove();
          dual.classList.add("is-fallback");
        });

        dual.append(im1, im2);
        media.appendChild(dual);
      } else if (sel.mode === "single") {
        const single = document.createElement("div");
        single.className = "card-media-single";
        const im = document.createElement("img");
        im.src = sel.primary.src;
        im.alt = d.displayTitle;
        im.loading = "lazy";
        im.decoding = "async";
        if (sel.primary.fit) im.style.objectFit = sel.primary.fit;
        if (sel.primary.cardPosition) im.style.objectPosition = sel.primary.cardPosition;
        single.appendChild(im);
        media.appendChild(single);
      } else {
        const sch = document.createElement("div");
        sch.className = "card-media-schematic";
        sch.innerHTML = schematicSvg(d.schematicType || "tb");
        media.appendChild(sch);
      }

      if (p.inProgress) {
        const wip = document.createElement("span");
        wip.className = "card-badge card-badge-wip mono";
        wip.textContent = "WIP";
        media.appendChild(wip);
      } else if (p.website) {
        const live = document.createElement("span");
        live.className = "card-badge card-badge-live mono";
        live.textContent = "LIVE";
        media.appendChild(live);
      }

      // Clean nameplate — zero bottom category tags (tags live & highlight in the top header)
      const plate = document.createElement("div");
      plate.className = "card-plate";

      const title = document.createElement("h3");
      title.className = "card-title";
      title.textContent = d.cardTitle || d.displayTitle;

      plate.append(title);
      card.append(media, plate);

      card.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "touch") return;
        if (document.documentElement.classList.contains("intro-active")) return;
        if (modalEls && modalEls.backdrop.classList.contains("is-visible")) return;
        highlightFocusTags(getProjectFocusKeys(p));
        clearTipHideTimer();
        clearTipShowTimer();
        if (tooltipEls && tooltipEls.tip.classList.contains("is-open")) {
          showProjectTooltip(idx, card);
        } else {
          tipShowTimer = setTimeout(() => {
            showProjectTooltip(idx, card);
          }, HOVER_TOOLTIP_DELAY_MS);
        }
      });
      card.addEventListener("pointerleave", (e) => {
        if (e.pointerType === "touch") return;
        clearTipShowTimer();
        clearTipHideTimer();
        tipHideTimer = setTimeout(() => {
          hideProjectTooltip(false);
          highlightFocusTags([]);
        }, TOOLTIP_HIDE_DELAY_MS);
      });
      card.addEventListener("click", () => {
        clearTipShowTimer();
        clearTipHideTimer();
        hideProjectTooltip(true);
        openProjectModal(idx);
      });
      container.appendChild(card);
    });
  }

  window.renderFlashyProjects = renderFlashyProjects;
  window.highlightFocusTags = highlightFocusTags;
  window.showProjectTooltip = showProjectTooltip;
  window.hideProjectTooltip = hideProjectTooltip;
  window.openProjectModal = openProjectModal;
  window.stepProjectModal = stepProjectModal;
  window.closeProjectModal = closeProjectModal;
})();
