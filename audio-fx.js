// Corner vaporwave/synthwave music player (4-track Opus WebM playlist)
// + 10 loud, custom-synthesized Tron-style SFX decoded into Web Audio AudioBuffers
// and routed through a DynamicsCompressorNode bus so overlapping sounds hit hard
// without clipping.
//
// Attempts autoplay on load and gracefully unlocks on the first user gesture if blocked.
// Never starts HTMLAudioElement.play() at volume === 0 so Firefox's Block-Audio policy
// cannot resolve silently and then pause when volume is raised.
// Pauses music automatically when the secret YouTube video modal opens.
//
// Exports pure helpers when loaded in Node for characterization tests.

(function () {
  "use strict";

  const TRACKS = [
    { title: "Cyber Intrusion", src: "audio/cyber-intrusion.webm" },
    { title: "Data Phantom", src: "audio/data-phantom.webm" },
    { title: "Ghost in Cache", src: "audio/ghost-in-cache.webm" },
    { title: "Neon Intrusion", src: "audio/neon-intrusion.webm" },
  ];

  const MUSIC_SRC = TRACKS[0].src;
  const ASSET_VER = "4";
  const withVer = (src) => `${src}?v=${ASSET_VER}`;

  const SFX_FILES = {
    heroPop: "audio/sfx/hero-pop.mp3",
    heroDock: "audio/sfx/hero-dock.mp3",
    sectionIn: "audio/sfx/section-in.mp3",
    scanline: "audio/sfx/scanline.mp3",
    switchOn: "audio/sfx/switch-on.mp3",
    switchOff: "audio/sfx/switch-off.mp3",
    stageUnlock: "audio/sfx/stage-unlock.mp3",
    win: "audio/sfx/win.mp3",
    spark: "audio/sfx/spark.mp3",
    cursorTrace: "audio/sfx/cursor-trace.mp3",
  };

  const STAGE_FREQS = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
  const CURSOR_SCALE_RATES = [0.75, 0.89, 1.0, 1.12, 1.33, 1.5];
  const CURSOR_MIN_INTERVAL_MS = 68;
  const DEFAULT_VOL = 0.38;
  const MAX_RESUME_DELAY_MS = 250;

  function clampVolume(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(1, n));
  }

  function wrapTrackIndex(index, delta, count) {
    if (!Number.isFinite(count) || count <= 0) return 0;
    const base = Number.isFinite(index) ? Math.trunc(index) : 0;
    const step = Number.isFinite(delta) ? Math.trunc(delta) : 0;
    return ((base + step) % count + count) % count;
  }

  function isPlaybackFresh(requestedAtMs, nowMs, maxDelayMs = MAX_RESUME_DELAY_MS) {
    const req = Number(requestedAtMs);
    const now = Number(nowMs);
    const max = Number(maxDelayMs);
    if (!Number.isFinite(req) || !Number.isFinite(now) || !Number.isFinite(max) || max < 0) {
      return false;
    }
    const delta = now - req;
    return delta >= 0 && delta <= max;
  }

  function shouldShowAutoplayPrompt(state) {
    if (!state) return false;
    return Boolean(state.autoplayPending && !state.playing && !state.userPaused && !state.promptDismissed);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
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
      shouldShowAutoplayPrompt,
    };
  }
  if (typeof document === "undefined") {
    return;
  }

  let ctx = null;
  let sfxBus = null;
  let music = null;
  let trackIndex = 0;
  let playing = false;
  let userPaused = false;
  let autoplayPending = false;
  let pausedForModal = false;
  let promptDismissed = false;
  let promptHideTimer = null;
  let unlockArmed = false;
  let sfxPreloadStarted = false;
  let lastCursorSfxAt = 0;
  let cursorStep = 0;
  const sfxBuffers = Object.create(null);

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      if (typeof ctx.createDynamicsCompressor === "function") {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.knee.value = 12;
        comp.ratio.value = 6;
        comp.attack.value = 0.003;
        comp.release.value = 0.12;
        comp.connect(ctx.destination);
        sfxBus = comp;
      } else {
        sfxBus = ctx.destination;
      }
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function getOutputNode(audioCtx) {
    return sfxBus || audioCtx.destination;
  }

  function preloadSfx() {
    if (sfxPreloadStarted) return;
    const c = ensureContext();
    if (!c || typeof fetch !== "function") return;
    sfxPreloadStarted = true;
    for (const [key, src] of Object.entries(SFX_FILES)) {
      fetch(withVer(src))
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? c.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded) sfxBuffers[key] = decoded;
        })
        .catch(() => {});
    }
  }

  function ensureMusic() {
    if (!music) {
      music = new Audio(withVer(TRACKS[trackIndex].src));
      music.loop = false;
      music.preload = "metadata";
      music.volume = DEFAULT_VOL;
      music.addEventListener("ended", () => {
        skip(1, true);
      });
      music.addEventListener("play", () => {
        if (!music.paused) {
          playing = true;
          autoplayPending = false;
          disarmUnlockListeners();
          updateUI();
        }
      });
      music.addEventListener("pause", () => {
        if (!music.ended) {
          playing = false;
          if (!userPaused && !pausedForModal) {
            autoplayPending = true;
            armUnlockListeners();
          }
          updateUI();
        }
      });
    }
    return music;
  }

  function updateUI() {
    const track = TRACKS[trackIndex];
    const player = document.getElementById("musicPlayer");
    const nameEl = document.getElementById("audioTrackName");
    const toggleBtn = document.getElementById("audioToggle");

    if (nameEl) {
      nameEl.textContent = track.title;
    }
    if (player) {
      player.classList.toggle("is-playing", playing);
      player.classList.toggle("is-waiting", autoplayPending && !playing && !userPaused);
      player.title = track.artist ? `${track.title} — ${track.artist}` : track.title;
    }
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", playing ? "true" : "false");
      toggleBtn.setAttribute(
        "aria-label",
        playing ? `Pause ${track.title}` : `Play ${track.title}`
      );
      toggleBtn.title = playing ? "Pause" : "Play";
    }
    syncAutoplayPrompt();
  }

  function syncAutoplayPrompt() {
    const prompt = document.getElementById("autoplayPrompt");
    if (!prompt) return;
    const show = shouldShowAutoplayPrompt({ autoplayPending, playing, userPaused, promptDismissed });
    if (show) {
      if (promptHideTimer) {
        clearTimeout(promptHideTimer);
        promptHideTimer = null;
      }
      prompt.setAttribute("aria-hidden", "false");
      if (!prompt.classList.contains("is-visible")) {
        prompt.classList.add("is-visible");
        void prompt.offsetWidth;
        requestAnimationFrame(() => {
          if (shouldShowAutoplayPrompt({ autoplayPending, playing, userPaused, promptDismissed })) {
            prompt.classList.add("is-open");
          }
        });
      } else {
        prompt.classList.add("is-open");
      }
    } else {
      prompt.classList.remove("is-open");
      prompt.setAttribute("aria-hidden", "true");
      if (prompt.classList.contains("is-visible") && !promptHideTimer) {
        promptHideTimer = setTimeout(() => {
          prompt.classList.remove("is-visible");
          promptHideTimer = null;
        }, 240);
      }
    }
  }

  function disarmUnlockListeners() {
    if (!unlockArmed) return;
    unlockArmed = false;
    document.removeEventListener("click", onFirstGesture, true);
    document.removeEventListener("keydown", onFirstGesture, true);
    document.removeEventListener("touchstart", onFirstGesture, true);
    document.removeEventListener("pointerdown", onFirstGesture, true);
  }

  function onFirstGesture(evt) {
    if (evt && evt.target && evt.target.closest && evt.target.closest("#musicPlayer, #autoplayPrompt")) {
      return;
    }
    if (autoplayPending && !userPaused) {
      startPlayback();
    }
  }

  function armUnlockListeners() {
    if (unlockArmed) return;
    unlockArmed = true;
    document.addEventListener("click", onFirstGesture, { capture: true, passive: true });
    document.addEventListener("keydown", onFirstGesture, { capture: true });
    document.addEventListener("touchstart", onFirstGesture, { capture: true, passive: true });
    document.addEventListener("pointerdown", onFirstGesture, { capture: true, passive: true });
  }

  function startPlayback() {
    userPaused = false;
    pausedForModal = false;
    const el = ensureMusic();
    ensureContext();
    preloadSfx();
    el.volume = DEFAULT_VOL;

    const p = el.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        if (!el.paused) {
          playing = true;
          autoplayPending = false;
          disarmUnlockListeners();
        } else {
          playing = false;
          autoplayPending = true;
          armUnlockListeners();
        }
        updateUI();
      }).catch(() => {
        playing = false;
        if (!userPaused) {
          autoplayPending = true;
          armUnlockListeners();
        }
        updateUI();
      });
    } else if (!el.paused) {
      playing = true;
      autoplayPending = false;
      disarmUnlockListeners();
      updateUI();
    } else {
      playing = false;
      autoplayPending = true;
      armUnlockListeners();
      updateUI();
    }
  }

  function pausePlayback() {
    userPaused = true;
    autoplayPending = false;
    playing = false;
    disarmUnlockListeners();
    const el = ensureMusic();
    el.pause();
    el.volume = DEFAULT_VOL;
    updateUI();
  }

  function toggle() {
    if (playing) {
      pausePlayback();
    } else {
      startPlayback();
      playSwitch(true);
    }
  }

  function skip(delta, autoPlay) {
    trackIndex = wrapTrackIndex(trackIndex, delta, TRACKS.length);
    const el = ensureMusic();
    const shouldPlay = playing || Boolean(autoPlay) || !userPaused;
    el.src = withVer(TRACKS[trackIndex].src);
    el.currentTime = 0;
    el.volume = DEFAULT_VOL;
    updateUI();
    if (shouldPlay) {
      startPlayback();
    }
    playSwitch(delta > 0);
  }

  function playTone(freqStart, freqEnd, duration, type, peakGain, delaySec) {
    if (userPaused) return;
    const c = ensureContext();
    if (!c || c.state !== "running") return;
    const t0 = c.currentTime + (delaySec || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || "sawtooth";
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(clampVolume(peakGain), t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(getOutputNode(c));
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function playSample(key, opts) {
    if (userPaused) return;
    const options = opts || {};
    const allowResume = options.allowResume !== false;

    const trigger = (audioCtx) => {
      const buf = sfxBuffers[key];
      if (buf) {
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        if (options.rate) {
          src.playbackRate.value = options.rate;
        }
        const gain = audioCtx.createGain();
        gain.gain.value = clampVolume(options.volume == null ? 0.85 : options.volume);
        src.connect(gain);
        gain.connect(getOutputNode(audioCtx));
        src.start();
      } else if (typeof options.fallback === "function") {
        options.fallback();
      }
    };

    if (!allowResume) {
      if (!ctx || ctx.state !== "running") return;
      preloadSfx();
      trigger(ctx);
      return;
    }

    const c = ensureContext();
    if (!c) return;
    preloadSfx();

    if (c.state === "running") {
      trigger(c);
    } else if (c.state === "suspended") {
      const requestedAt = performance.now();
      const maxDelay = options.maxDelayMs == null ? MAX_RESUME_DELAY_MS : options.maxDelayMs;
      c.resume()
        .then(() => {
          if (!userPaused && c.state === "running" && isPlaybackFresh(requestedAt, performance.now(), maxDelay)) {
            trigger(c);
          }
        })
        .catch(() => {});
    }
  }

  function playHeroPop() {
    playSample("heroPop", {
      allowResume: false,
      volume: 0.90,
      fallback: () => playTone(110, 293.66, 0.36, "sawtooth", 0.24, 0),
    });
  }

  function playHeroDock(opts) {
    const allowResume = opts && opts.allowResume === false ? false : true;
    playSample("heroDock", {
      allowResume,
      volume: 0.88,
      fallback: () => playTone(1174.66, 587.33, 0.24, "sawtooth", 0.22, 0),
    });
  }

  function playSectionReveal() {
    playSample("sectionIn", {
      allowResume: false,
      volume: 0.78,
      fallback: () => playTone(620, 1480, 0.16, "sawtooth", 0.16, 0),
    });
  }

  function playScanline(durationMs) {
    const rate = 2100 / Math.max(800, durationMs || 2100);
    playSample("scanline", {
      allowResume: false,
      volume: 0.55,
      rate,
      fallback: () => playTone(146.83, 440, Math.max(0.4, (durationMs || 2100) / 1000) * 0.9, "triangle", 0.12, 0),
    });
  }

  function playSwitch(isOn) {
    playSample(isOn ? "switchOn" : "switchOff", {
      volume: 0.85,
      fallback: () => (isOn
        ? playTone(330, 880, 0.12, "square", 0.20, 0)
        : playTone(660, 260, 0.11, "square", 0.18, 0)),
    });
  }

  function playStageUnlock(stage) {
    const idx = Math.max(0, Math.min(STAGE_FREQS.length - 1, (stage || 1) - 1));
    const base = STAGE_FREQS[idx];
    playSample("stageUnlock", {
      volume: 0.92,
      rate: 0.92 + idx * 0.055,
      fallback: () => {
        playTone(base, base, 0.18, "sawtooth", 0.18, 0);
        playTone(base * 1.25, base * 1.25, 0.20, "sawtooth", 0.17, 0.06);
        playTone(base * 1.5, base * 1.5, 0.28, "triangle", 0.20, 0.12);
      },
    });
  }

  function playWin() {
    playSample("win", {
      volume: 0.95,
      fallback: () => {
        const chord = [146.83, 220.0, 293.66, 369.99, 440.0, 587.33];
        chord.forEach((f, i) => {
          playTone(f, f * 1.004, 1.2, i % 2 === 0 ? "sawtooth" : "triangle", 0.15, i * 0.06);
        });
      },
    });
  }

  function playSpark() {
    const rate = 0.94 + Math.random() * 0.16;
    playSample("spark", {
      volume: 0.88,
      rate,
      fallback: () => playTone(2200, 320, 0.14, "sawtooth", 0.20, 0),
    });
  }

  function playCursorTrace(speedNorm) {
    if (userPaused) return;
    // Never call ctx.resume() on mousemove before first click (avoids autoplay warnings).
    if (!ctx || ctx.state !== "running") return;
    const now = performance.now();
    if (now - lastCursorSfxAt < CURSOR_MIN_INTERVAL_MS) return;
    lastCursorSfxAt = now;

    const speed = Math.max(0, Math.min(1, Number(speedNorm) || 0));
    const baseIdx = Math.min(
      CURSOR_SCALE_RATES.length - 1,
      Math.floor(speed * (CURSOR_SCALE_RATES.length - 1))
    );
    const idx = (baseIdx + (cursorStep++ % 2)) % CURSOR_SCALE_RATES.length;
    const rate = CURSOR_SCALE_RATES[idx];
    const volume = 0.42 + speed * 0.24;

    playSample("cursorTrace", {
      volume,
      rate,
      fallback: () => playTone(587.33 * rate, 587.33 * rate * 0.98, 0.09, "triangle", volume * 0.28, 0),
    });
  }

  function pauseForModal() {
    if (playing && music && !music.paused) {
      pausedForModal = true;
      music.pause();
    }
  }

  function resumeAfterModal() {
    if (!userPaused && pausedForModal && music) {
      pausedForModal = false;
      music.volume = DEFAULT_VOL;
      music.play().then(() => {
        if (!music.paused) {
          playing = true;
          updateUI();
        }
      }).catch(() => {});
    }
  }

  function initPlayer() {
    const toggleBtn = document.getElementById("audioToggle");
    const prevBtn = document.getElementById("audioPrev");
    const nextBtn = document.getElementById("audioNext");

    if (toggleBtn) toggleBtn.addEventListener("click", toggle);
    if (prevBtn) prevBtn.addEventListener("click", () => skip(-1, true));
    if (nextBtn) nextBtn.addEventListener("click", () => skip(1, true));

    const apEnableBtn = document.getElementById("apEnableBtn");
    const apMuteBtn = document.getElementById("apMuteBtn");
    if (apEnableBtn) {
      apEnableBtn.addEventListener("click", () => {
        promptDismissed = true;
        startPlayback();
        playSwitch(true);
        updateUI();
      });
    }
    if (apMuteBtn) {
      apMuteBtn.addEventListener("click", () => {
        promptDismissed = true;
        pausePlayback();
      });
    }

    updateUI();
    // Attempt autoplay on load; if blocked, arm persistent first-gesture unlock.
    startPlayback();
  }

  window.PortfolioAudio = {
    play: startPlayback,
    pause: pausePlayback,
    toggle,
    next: () => skip(1, true),
    prev: () => skip(-1, true),
    getCurrentTrack: () => TRACKS[trackIndex],
    isEnabled: () => playing,
    playHeroPop,
    playHeroDock,
    playSectionReveal,
    playScanline,
    playSwitch,
    playStageUnlock,
    playWin,
    playSpark,
    playCursorTrace,
    pauseForModal,
    resumeAfterModal,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPlayer);
  } else {
    initPlayer();
  }
})();
