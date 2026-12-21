// Vaporwave background music ("Chill Wave" by Kevin MacLeod, CC BY 4.0)
// + zero-latency procedural Web Audio API sound effects.
// Respects browser autoplay rules and pauses music automatically when the
// secret YouTube video modal opens.
//
// Exports pure helpers when loaded in Node for characterization tests.

(function () {
  "use strict";

  const STAGE_FREQS = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
  const MUSIC_SRC = "audio/chill-wave.mp3";
  const DEFAULT_VOL = 0.22;

  function clampVolume(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(1, n));
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { STAGE_FREQS, MUSIC_SRC, DEFAULT_VOL, clampVolume };
  }
  if (typeof document === "undefined") {
    return;
  }

  let ctx = null;
  let music = null;
  let enabled = false;
  let pausedForModal = false;
  let fadeTimer = null;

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

  function ensureMusic() {
    if (!music) {
      music = new Audio(MUSIC_SRC);
      music.loop = true;
      music.preload = "none";
      music.volume = 0;
    }
    return music;
  }

  function fadeVolume(target, ms) {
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
        if (clamped === 0 && !enabled) {
          el.pause();
        }
      }
    }, 30);
  }

  function updateButton() {
    const btn = document.getElementById("audioToggle");
    if (!btn) return;
    btn.setAttribute("aria-pressed", enabled ? "true" : "false");
    btn.classList.toggle("is-playing", enabled);
    btn.setAttribute(
      "aria-label",
      enabled ? "Mute vaporwave music and sound effects" : "Play vaporwave music and sound effects"
    );
  }

  function toggle() {
    enabled = !enabled;
    const el = ensureMusic();
    if (enabled) {
      ensureContext();
      pausedForModal = false;
      el.play()
        .then(() => {
          fadeVolume(DEFAULT_VOL, 600);
          playSwitch(1);
        })
        .catch(() => {
          // Graceful fallback if browser blocks playback
          enabled = false;
          updateButton();
        });
    } else {
      fadeVolume(0, 260);
    }
    updateButton();
  }

  function playTone(freqStart, freqEnd, duration, type, peakGain, delaySec) {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime + (delaySec || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function playSwitch(isOn) {
    if (!enabled) return;
    if (isOn) {
      playTone(440, 660, 0.085, "triangle", 0.08, 0);
    } else {
      playTone(520, 320, 0.08, "triangle", 0.065, 0);
    }
  }

  function playStageUnlock(stage) {
    if (!enabled) return;
    const idx = Math.max(0, Math.min(STAGE_FREQS.length - 1, (stage || 1) - 1));
    const base = STAGE_FREQS[idx];
    playTone(base, base, 0.16, "triangle", 0.075, 0);
    playTone(base * 1.25, base * 1.25, 0.18, "triangle", 0.07, 0.06);
    playTone(base * 1.5, base * 1.5, 0.28, "sine", 0.085, 0.12);
  }

  function playWin() {
    if (!enabled) return;
    const chord = [261.63, 329.63, 392.0, 493.88, 587.33];
    chord.forEach((f, i) => {
      playTone(f, f * 1.004, 1.15, i % 2 === 0 ? "triangle" : "sine", 0.06, i * 0.07);
    });
  }

  function playSpark() {
    if (!enabled || !ctx || ctx.state !== "running") return;
    playTone(880 + Math.random() * 240, 420, 0.07, "sine", 0.035, 0);
  }

  function playScanline(durationMs) {
    if (!enabled) return;
    const sec = Math.max(0.4, (durationMs || 2100) / 1000);
    playTone(140, 480, sec * 0.85, "sine", 0.03, 0);
  }

  function pauseForModal() {
    if (enabled && music && !music.paused) {
      pausedForModal = true;
      music.pause();
    }
  }

  function resumeAfterModal() {
    if (enabled && pausedForModal && music) {
      pausedForModal = false;
      music.play().catch(() => {});
    }
  }

  function bindButton() {
    const btn = document.getElementById("audioToggle");
    if (!btn) return;
    btn.addEventListener("click", toggle);
    updateButton();
  }

  window.PortfolioAudio = {
    toggle,
    isEnabled: () => enabled,
    playSwitch,
    playStageUnlock,
    playWin,
    playSpark,
    playScanline,
    pauseForModal,
    resumeAfterModal,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindButton);
  } else {
    bindButton();
  }
})();
