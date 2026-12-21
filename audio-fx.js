// Corner vaporwave/synthwave music player (4-track Kevin MacLeod playlist, CC BY 4.0)
// + real CC0 Kenney sound effects decoded into Web Audio AudioBuffers for zero-latency
// playback (with lightweight procedural Web Audio fallback while buffers finish loading).
//
// Attempts autoplay on load and gracefully unlocks on the first user gesture if blocked.
// Pauses music automatically when the secret YouTube video modal opens.
//
// Exports pure helpers when loaded in Node for characterization tests.

(function () {
  "use strict";

  const TRACKS = [
    { title: "Chill Wave", artist: "Kevin MacLeod", src: "audio/chill-wave.mp3" },
    { title: "Newer Wave", artist: "Kevin MacLeod", src: "audio/newer-wave.mp3" },
    { title: "Equatorial Complex", artist: "Kevin MacLeod", src: "audio/equatorial-complex.mp3" },
    { title: "Beauty Flow", artist: "Kevin MacLeod", src: "audio/beauty-flow.mp3" },
  ];

  const MUSIC_SRC = TRACKS[0].src;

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
  };

  const STAGE_FREQS = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
  const DEFAULT_VOL = 0.22;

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

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      STAGE_FREQS,
      TRACKS,
      SFX_FILES,
      MUSIC_SRC,
      DEFAULT_VOL,
      clampVolume,
      wrapTrackIndex,
    };
  }
  if (typeof document === "undefined") {
    return;
  }

  let ctx = null;
  let music = null;
  let trackIndex = 0;
  let playing = false;
  let userPaused = false;
  let autoplayPending = false;
  let pausedForModal = false;
  let fadeTimer = null;
  let unlockArmed = false;
  let sfxPreloadStarted = false;
  const sfxBuffers = Object.create(null);

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function preloadSfx() {
    if (sfxPreloadStarted) return;
    const c = ensureContext();
    if (!c || typeof fetch !== "function") return;
    sfxPreloadStarted = true;
    for (const [key, src] of Object.entries(SFX_FILES)) {
      fetch(src)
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
      music = new Audio(TRACKS[trackIndex].src);
      music.loop = false;
      music.preload = "metadata";
      music.volume = 0;
      music.addEventListener("ended", () => {
        skip(1, true);
      });
    }
    return music;
  }

  function fadeVolume(target, ms, pauseWhenZero) {
    const el = ensureMusic();
    if (fadeTimer) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
    const clamped = clampVolume(target);
    const start = clampVolume(el.volume);
    const steps = Math.max(1, Math.round(ms / 30));
    let i = 0;
    fadeTimer = setInterval(() => {
      i++;
      const t = i / steps;
      el.volume = clampVolume(start + (clamped - start) * t);
      if (i >= steps) {
        clearInterval(fadeTimer);
        fadeTimer = null;
        if (pauseWhenZero && clamped === 0 && !playing) {
          el.pause();
        }
      }
    }, 30);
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
      player.title = `${track.title} — ${track.artist} (CC BY 4.0)`;
    }
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", playing ? "true" : "false");
      toggleBtn.setAttribute(
        "aria-label",
        playing ? `Pause ${track.title}` : `Play ${track.title}`
      );
      toggleBtn.title = playing ? "Pause" : "Play";
    }
  }

  function disarmUnlockListeners() {
    if (!unlockArmed) return;
    unlockArmed = false;
    document.removeEventListener("pointerdown", onFirstGesture, true);
    document.removeEventListener("keydown", onFirstGesture, true);
    document.removeEventListener("touchstart", onFirstGesture, true);
  }

  function onFirstGesture(evt) {
    if (evt && evt.target && evt.target.closest && evt.target.closest("#musicPlayer")) {
      return;
    }
    disarmUnlockListeners();
    if (autoplayPending && !userPaused) {
      startPlayback(true);
    }
  }

  function armUnlockListeners() {
    if (unlockArmed) return;
    unlockArmed = true;
    document.addEventListener("pointerdown", onFirstGesture, { capture: true, passive: true });
    document.addEventListener("keydown", onFirstGesture, { capture: true });
    document.addEventListener("touchstart", onFirstGesture, { capture: true, passive: true });
  }

  function startPlayback(fromGesture) {
    userPaused = false;
    pausedForModal = false;
    const el = ensureMusic();
    ensureContext();
    preloadSfx();

    const p = el.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        playing = true;
        autoplayPending = false;
        disarmUnlockListeners();
        fadeVolume(DEFAULT_VOL, 500, false);
        updateUI();
      }).catch(() => {
        playing = false;
        if (!userPaused) {
          autoplayPending = true;
          if (!fromGesture) {
            armUnlockListeners();
          }
        }
        updateUI();
      });
    } else {
      playing = true;
      autoplayPending = false;
      fadeVolume(DEFAULT_VOL, 500, false);
      updateUI();
    }
    updateUI();
  }

  function pausePlayback() {
    userPaused = true;
    autoplayPending = false;
    playing = false;
    disarmUnlockListeners();
    fadeVolume(0, 220, true);
    updateUI();
  }

  function toggle() {
    if (playing) {
      pausePlayback();
    } else {
      startPlayback(true);
      playSwitch(true);
    }
  }

  function skip(delta, autoPlay) {
    trackIndex = wrapTrackIndex(trackIndex, delta, TRACKS.length);
    const el = ensureMusic();
    const shouldPlay = playing || Boolean(autoPlay) || !userPaused;
    el.src = TRACKS[trackIndex].src;
    el.currentTime = 0;
    updateUI();
    if (shouldPlay) {
      startPlayback(true);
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
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(clampVolume(peakGain), t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function playSample(key, opts) {
    if (userPaused) return;
    const options = opts || {};
    const c = ensureContext();
    if (!c) return;
    preloadSfx();
    if (c.state !== "running") {
      c.resume().catch(() => {});
      return;
    }
    const buf = sfxBuffers[key];
    if (buf) {
      const src = c.createBufferSource();
      src.buffer = buf;
      if (options.rate) {
        src.playbackRate.value = options.rate;
      }
      const gain = c.createGain();
      gain.gain.value = clampVolume(options.volume == null ? 0.28 : options.volume);
      src.connect(gain);
      gain.connect(c.destination);
      src.start();
    } else if (typeof options.fallback === "function") {
      options.fallback();
    }
  }

  function playHeroPop() {
    playSample("heroPop", {
      volume: 0.22,
      fallback: () => playTone(220, 480, 0.16, "triangle", 0.06, 0),
    });
  }

  function playHeroDock() {
    playSample("heroDock", {
      volume: 0.20,
      fallback: () => playTone(380, 620, 0.12, "sine", 0.05, 0),
    });
  }

  function playSectionReveal() {
    playSample("sectionIn", {
      volume: 0.14,
      fallback: () => playTone(520, 680, 0.08, "sine", 0.035, 0),
    });
  }

  function playScanline(durationMs) {
    const rate = 2100 / Math.max(800, durationMs || 2100);
    playSample("scanline", {
      volume: 0.24,
      rate,
      fallback: () => playTone(140, 480, Math.max(0.4, (durationMs || 2100) / 1000) * 0.85, "sine", 0.03, 0),
    });
  }

  function playSwitch(isOn) {
    playSample(isOn ? "switchOn" : "switchOff", {
      volume: 0.22,
      fallback: () => (isOn
        ? playTone(440, 660, 0.085, "triangle", 0.075, 0)
        : playTone(520, 320, 0.08, "triangle", 0.06, 0)),
    });
  }

  function playStageUnlock(stage) {
    const idx = Math.max(0, Math.min(STAGE_FREQS.length - 1, (stage || 1) - 1));
    const base = STAGE_FREQS[idx];
    playSample("stageUnlock", {
      volume: 0.26,
      rate: 0.92 + idx * 0.055,
      fallback: () => {
        playTone(base, base, 0.16, "triangle", 0.07, 0);
        playTone(base * 1.25, base * 1.25, 0.18, "triangle", 0.065, 0.06);
        playTone(base * 1.5, base * 1.5, 0.28, "sine", 0.08, 0.12);
      },
    });
  }

  function playWin() {
    playSample("win", {
      volume: 0.32,
      fallback: () => {
        const chord = [261.63, 329.63, 392.0, 493.88, 587.33];
        chord.forEach((f, i) => {
          playTone(f, f * 1.004, 1.15, i % 2 === 0 ? "triangle" : "sine", 0.06, i * 0.07);
        });
      },
    });
  }

  function playSpark() {
    const rate = 0.95 + Math.random() * 0.17;
    playSample("spark", {
      volume: 0.12,
      rate,
      fallback: () => playTone(880 + Math.random() * 240, 420, 0.07, "sine", 0.03, 0),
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
      music.play().then(() => {
        playing = true;
        updateUI();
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

    updateUI();
    // Attempt autoplay on load; if blocked, arm silent first-gesture unlock.
    startPlayback(false);
  }

  window.PortfolioAudio = {
    play: () => startPlayback(true),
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
    pauseForModal,
    resumeAfterModal,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPlayer);
  } else {
    initPlayer();
  }
})();
