# rodeanazari.dev — Portfolio Redesign by Kian Bahasadri

This fork is a complete visual, interactive, and audio redesign of [Rodean Azari's portfolio](https://github.com/RodeanAzari/rodeanazari.dev), **designed and engineered by Kian Bahasadri ([@KianBahasadri](https://github.com/KianBahasadri))**.

The upstream project data (`projects.js`) is kept untouched as the single source of truth, while the layout, hero choreography, interactive PCB background, project showcase (cards, tooltips, modals), 6-stage FPGA logic puzzle, sound engine, custom Tron SFX, responsive mobile UX, and automated test suite were all designed and built by **Kian Bahasadri**.

- **Live Redesigned Site:** https://kianbahasadri.github.io/rodeanazari.dev/
- **Solved FPGA Puzzle Demo:** https://kianbahasadri.github.io/rodeanazari.dev/?puzzle=solve
- **Original Upstream Repo:** https://github.com/RodeanAzari/rodeanazari.dev

---

## Videos with Sound (After Redesign)

Click any preview below to stream the **720p H.264 + AAC stereo MP4 with sound** (music + Tron SFX synchronized to the live animations). Local copies are stored in [`docs/showcase/videos/`](docs/showcase/videos/).

### 01 · Intro Choreography, Smooth Scanline & Live PCB Background
[![Watch 01 Intro, Scanline & PCB Background with sound](docs/showcase/poster-01-intro.png)](https://kianbahasadri.github.io/rodeanazari.dev/docs/showcase/videos/01-intro-scanline-and-circuit.mp4)

> **▶ Click to watch with sound (720p MP4 · 8.5s)** — Wordmark pop & dock, staggered section reveals, smooth optical scanline sweep synced to card reveals, cursor-driven PCB trace animation with subtle audio, click spark, and click-to-copy *Rodean Azari* squish + toast.

### 02 · Interactive Cards, Tooltips, Cyberpunk Modal & Gotcha Banner
[![Watch 02 Cards, Tooltips & Cyberpunk Modal with sound](docs/showcase/poster-02-cards-modal.png)](https://kianbahasadri.github.io/rodeanazari.dev/docs/showcase/videos/02-cards-tooltips-and-modal.mp4)

> **▶ Click to watch with sound (720p MP4 · 10.1s)** — Header focus-tag highlighting on hover, floating multi-image preview tooltips, 2-column techno modal with uncropped galleries, sharp double-chevron gallery navigation, and the *"Hide vibe-coded projects"* gotcha banner.

### 03 · Progressive FPGA Margin Logic Puzzle & Secret Beacon
[![Watch 03 FPGA Margin Logic Puzzle with sound](docs/showcase/poster-03-fpga-puzzle.png)](https://kianbahasadri.github.io/rodeanazari.dev/docs/showcase/videos/03-fpga-margin-puzzle.mp4)

> **▶ Click to watch with sound (720p MP4 · 13.0s)** — Toggling real Boolean logic gates in the page margins, animated signal-flow propagation unlocking downstream stages, flowing electricity across lit traces, and the unlocked secret video beacon (`?puzzle=solve`).

---

## Before — Original Portfolio (`upstream/main` @ `40bd32e`)

The original upstream site had a minimal single-column header, plain project cards with long paragraphs, a static dot background, no interactive puzzle, no audio, no modals, and a traditional footer.

| Desktop Top | Desktop Bottom & Footer | Mobile (`393×851`) |
| :---: | :---: | :---: |
| ![Original site desktop top](docs/showcase/before-desktop-top.png) | ![Original site desktop bottom](docs/showcase/before-desktop-bottom.png) | ![Original site mobile](docs/showcase/before-mobile.png) |

---

## After — Redesign by Kian Bahasadri

| Settled Hero, Header Tags & Cards | Project Grid (Full-Bleed GIF, Dual Split & RTL Schematics) |
| :---: | :---: |
| ![Redesigned desktop top](docs/showcase/after-desktop-top.png) | ![Redesigned project grid](docs/showcase/after-desktop-grid.png) |

| Card Hover Tooltip & Header Focus Highlights | 2-Column Techno Modal & Cyberpunk Double Chevrons |
| :---: | :---: |
| ![Hover tooltip and header tag highlighting](docs/showcase/after-hover-tooltip.png) | ![Project modal with double chevrons](docs/showcase/after-modal-chevrons.png) |

| Solved FPGA Margin Logic Puzzle (`?puzzle=solve`) | Polished Mobile View (`393×851`) |
| :---: | :---: |
| ![Solved FPGA margin puzzle](docs/showcase/after-puzzle-solved.png) | ![Redesigned mobile view](docs/showcase/after-mobile.png) |

---

## What Was Redesigned

- **Hero & Recruiter-Ready Header:** Tron-sheen *Rodean Azari* wordmark with click-to-copy squish animation and cursor-anchored toast, education/location line, consolidated focus tags, prominent **Resume PDF** button, and icon buttons for GitHub, LinkedIn, Email, and Phone.
- **Intro Choreography & Scanline Sweep:** Wordmark pops centered, docks smoothly, reveals sections in sequence, and runs a single-clock `requestAnimationFrame` horizontal scanline sweep pixel-locked to every project card reveal.
- **Live Interactive PCB Background:** Canvas dot-grid router (`bg-circuit.js`) tracing orthogonal/45° neon PCB paths behind the cursor with click sparks, throttled subtle cursor audio, and cross-browser Firefox/Chromium compatibility.
- **Flashy Project Cards & Modal Gallery (`project-showcase.js`):**
  - Clean buzzword-focused card titles with zero paragraph clutter.
  - Animated GIFs play full-bleed with optional streamer-style static PiP insets (redundant PiP removed on *Location Transform*); *RISC-V DOOM* and *200G SerDes* render crisp edge-to-edge 2-panel splits; pure RTL repos render custom animated block schematics.
  - Hovering highlights matching focus tags in the top header and pops a large multi-image tooltip.
  - Clicking opens a 2-column techno modal with uncropped (`object-fit: contain`) GitHub README galleries, compact 2-column metric tiles, keyboard navigation, and sharp glowing cyberpunk double-chevron arrows.
- **6-Stage Progressive FPGA Logic Puzzle (`margin-game.js`):** Margin-mounted downward Boolean gates wrapping down the left rail, across the bottom bridge, and up the right rail. Only active wires render; solving each stage animates energy flowing into the next stage, with flowing electricity on lit traces and a locked secret video beacon (`?puzzle=solve` jumps straight to the win state).
- **Audio & Custom Tron SFX (`audio-fx.js`):** Compact frosted corner music player with 4 Opus-compressed WebM synthwave tracks (`Cyber Intrusion`, `Data Phantom`, `Ghost in Cache`, `Neon Intrusion`), 10 custom-synthesized Tron SFX (including a smooth non-harsh optical scanline sweep and quiet cursor ticks), blocked-autoplay burst protection (zero late queued SFX), and Firefox-safe volume handling.
- **Playful Polish & Clean Chrome:** Cookie-style *"Hide vibe-coded projects"* gotcha banner, custom minimal-margin `RA` monogram favicon, globally hidden scrollbars (vertical scrolling intact), zero horizontal overflow, and enlarged mobile touch controls.
- **Automated Tests & CI:** Deterministic Node characterization test suite (`node --test`) verifying circuit truth tables across all 4,096 states, SVG wire/gate geometry collisions, PCB path angles, audio helpers/assets, card media selection, modal wrapping, favicon/CSS invariants, and README showcase assets.

## Running Locally & Tests

```bash
# Run the test suite
node --test

# Serve locally (recommended over file:// so SFX fetch without CORS fallback)
python3 -m http.server 8080
```
