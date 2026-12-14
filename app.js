/* ============================================================
   PianoLab — app logic
   Everything runs locally in the browser. No external files.
   ============================================================ */
(() => {
  "use strict";

  /* ---------------- constants ---------------- */
  const MIN_MIDI = 48; // C3
  const MAX_MIDI = 84; // C6
  const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  const BLACK_PCS = [1, 3, 6, 8, 10];
  const STORAGE_KEY = "pianolab.settings.v1";

  // physical key -> semitone offset from C4 (MIDI 60)
  const DEFAULT_KEYMAP = {
    a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11,
    k: 12, o: 13, l: 14, p: 15, ";": 16, "'": 17, "[": 18, "]": 19, "\\": 20,
  };

  const INSTRUMENTS = {
    piano: {
      partials: [[1, 1, "triangle"], [2, 0.30, "sine"], [3, 0.13, "sine"], [4, 0.06, "sine"]],
      attack: 0.004, decay: 1.1, sustain: 0.18, release: 0.35, peak: 0.24,
    },
    epiano: {
      partials: [[1, 1, "sine"], [2, 0.45, "sine"], [3, 0.10, "sine"]],
      attack: 0.006, decay: 1.6, sustain: 0.28, release: 0.5, peak: 0.26,
    },
    synth: {
      partials: [[1, 1, "sawtooth"], [2, 0.35, "triangle"], [3, 0.15, "sine"]],
      attack: 0.02, decay: 0.5, sustain: 0.62, release: 0.35, peak: 0.16,
    },
    organ: {
      partials: [[1, 1, "sine"], [2, 0.5, "sine"], [3, 0.25, "sine"], [4, 0.2, "sine"]],
      attack: 0.01, decay: 0.15, sustain: 0.85, release: 0.12, peak: 0.20,
    },
    bell: {
      partials: [[1, 1, "sine"], [2.76, 0.5, "sine"], [5.4, 0.25, "sine"], [8.9, 0.12, "sine"]],
      attack: 0.002, decay: 2.4, sustain: 0.05, release: 0.8, peak: 0.20,
    },
    guitar: {
      partials: [[1, 1, "triangle"], [2, 0.4, "sine"], [3, 0.18, "sine"], [4, 0.08, "sine"]],
      attack: 0.003, decay: 1.4, sustain: 0.08, release: 0.25, peak: 0.24,
    },
  };

  /* ---------------- note helpers ---------------- */
  const isBlack = (m) => BLACK_PCS.includes(((m % 12) + 12) % 12);
  const noteName = (m) => NOTE_NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  const shortName = (m) => NOTE_NAMES[((m % 12) + 12) % 12];
  const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function nameToMidi(name) {
    const match = /^([A-Ga-g])([#b]?)(-?\d+)$/.exec(name.trim());
    if (!match) return null;
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[match[1].toUpperCase()];
    const alter = match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0;
    return (parseInt(match[3], 10) + 1) * 12 + base + alter;
  }

  const songs = {
    twinkle: [
      ["C4",1],["C4",1],["G4",1],["G4",1],["A4",1],["A4",1],["G4",2],
      ["F4",1],["F4",1],["E4",1],["E4",1],["D4",1],["D4",1],["C4",2],
      ["G4",1],["G4",1],["F4",1],["F4",1],["E4",1],["E4",1],["D4",2],
      ["G4",1],["G4",1],["F4",1],["F4",1],["E4",1],["E4",1],["D4",2],
      ["C4",1],["C4",1],["G4",1],["G4",1],["A4",1],["A4",1],["G4",2],
      ["F4",1],["F4",1],["E4",1],["E4",1],["D4",1],["D4",1],["C4",2],
    ],
    mary: [
      ["E4",1],["D4",1],["C4",1],["D4",1],["E4",1],["E4",1],["E4",2],
      ["D4",1],["D4",1],["D4",2],["E4",1],["G4",1],["G4",2],
      ["E4",1],["D4",1],["C4",1],["D4",1],["E4",1],["E4",1],["E4",1],["E4",1],
      ["D4",1],["D4",1],["E4",1],["D4",1],["C4",2],
    ],
    ode: [
      ["E4",1],["E4",1],["F4",1],["G4",1],["G4",1],["F4",1],["E4",1],["D4",1],
      ["C4",1],["C4",1],["D4",1],["E4",1],["E4",1.5],["D4",0.5],["D4",2],
      ["E4",1],["E4",1],["F4",1],["G4",1],["G4",1],["F4",1],["E4",1],["D4",1],
      ["C4",1],["C4",1],["D4",1],["E4",1],["D4",1.5],["C4",0.5],["C4",2],
    ],
    jingle: [
      ["E4",1],["E4",1],["E4",2],["E4",1],["E4",1],["E4",2],
      ["E4",1],["G4",1],["C4",1],["D4",1],["E4",4],
      ["F4",1],["F4",1],["F4",1],["F4",1],["F4",1],["E4",1],["E4",1],["E4",0.5],["E4",0.5],
      ["E4",1],["D4",1],["D4",1],["E4",1],["D4",2],["G4",2],
    ],
  };

  // Simple left-hand chords, one per 4-beat bar, for the virtual performance.
  const SONG_CHORDS = {
    twinkle: [[48, 52, 55], [53, 57, 60], [48, 52, 55], [55, 59, 62], [53, 57, 60], [48, 52, 55], [55, 59, 62], [48, 52, 55]],
    mary: [[48, 52, 55], [55, 59, 62], [48, 52, 55], [53, 57, 60]],
    ode: [[48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62], [48, 52, 55], [48, 52, 55]],
    jingle: [[48, 52, 55], [55, 59, 62], [48, 52, 55], [53, 57, 60], [48, 52, 55], [55, 59, 62], [48, 52, 55], [48, 52, 55]],
  };

  const SCALE_INTERVALS = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    pentatonic: [0, 2, 4, 7, 9],
    chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  };

  /* ---------------- state ---------------- */
  const state = {
    instrument: "piano",
    octaveShift: 0,
    volume: 0.75,
    reverb: 0.25,
    releaseMul: 1,
    theme: "midnight",
    showNames: true,
    showLetters: true,
    chordMode: false,
    level: "beginner",
    kbWidth: "fit",
    sustain: false,
    keyMap: { ...DEFAULT_KEYMAP },
    activeSources: new Map(), // source id -> midi
    mode: "free",
    playingBack: false,
    targetMidi: null,
    remapTarget: null,
  };

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (INSTRUMENTS[saved.instrument]) state.instrument = saved.instrument;
      if (Number.isFinite(saved.octaveShift)) state.octaveShift = Math.max(-3, Math.min(3, saved.octaveShift));
      if (Number.isFinite(saved.volume)) state.volume = Math.max(0, Math.min(1, saved.volume));
      if (Number.isFinite(saved.reverb)) state.reverb = Math.max(0, Math.min(1, saved.reverb));
      if (Number.isFinite(saved.releaseMul)) state.releaseMul = Math.max(0.2, Math.min(2.5, saved.releaseMul));
      if (["midnight", "light", "candy", "forest"].includes(saved.theme)) state.theme = saved.theme;
      if (typeof saved.showNames === "boolean") state.showNames = saved.showNames;
      if (typeof saved.showLetters === "boolean") state.showLetters = saved.showLetters;
      if (["beginner", "intermediate", "advanced"].includes(saved.level)) state.level = saved.level;
      if (saved.kbWidth === "zoom" || saved.kbWidth === "fit") state.kbWidth = saved.kbWidth;
      if (typeof saved.chordMode === "boolean") state.chordMode = saved.chordMode;
      if (saved.keyMap && typeof saved.keyMap === "object") {
        const clean = {};
        for (const [k, v] of Object.entries(saved.keyMap)) {
          if (Number.isInteger(v) && v >= -36 && v <= 48 && k.length === 1) clean[k] = v;
        }
        if (Object.keys(clean).length) state.keyMap = clean;
      }
    } catch (_) { /* ignore corrupt settings */ }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        instrument: state.instrument,
        octaveShift: state.octaveShift,
        volume: state.volume,
        reverb: state.reverb,
        releaseMul: state.releaseMul,
        theme: state.theme,
        showNames: state.showNames,
        showLetters: state.showLetters,
        chordMode: state.chordMode,
        level: state.level,
        kbWidth: state.kbWidth,
        keyMap: state.keyMap,
      }));
    } catch (_) { /* storage may be unavailable — app still works */ }
  }

  function reverseMap() {
    const result = {};
    for (const [key, offset] of Object.entries(state.keyMap)) result[offset] = key;
    return result;
  }

  /* ============================================================
     AUDIO ENGINE
     ============================================================ */
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.voices = new Map();
      this.sustain = false;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state !== "running") {
          try { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
        }
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { showToast("Audio is not supported in this browser"); return; }
      // Ask the browser for its smallest possible audio buffer.
      try { this.ctx = new AC({ latencyHint: "interactive" }); }
      catch (_) { this.ctx = new AC(); }

      this.master = this.ctx.createGain();
      this.master.gain.value = state.volume;

      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -14;
      this.comp.knee.value = 20;
      this.comp.ratio.value = 4;
      this.comp.attack.value = 0.003;
      this.comp.release.value = 0.25;

      this.dry = this.ctx.createGain();
      this.wet = this.ctx.createGain();
      this.convolver = this.ctx.createConvolver();
      this.convolver.buffer = this.makeImpulse(1.6, 2.4);

      this.dry.connect(this.master);
      this.convolver.connect(this.wet);
      this.wet.connect(this.master);
      this.master.connect(this.comp);
      this.comp.connect(this.ctx.destination);
      this.setReverb(state.reverb);
    }

    makeImpulse(duration, decay) {
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * duration);
      const buffer = this.ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
        }
      }
      return buffer;
    }

    setVolume(v) {
      state.volume = v;
      if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01);
    }

    setReverb(v) {
      state.reverb = v;
      if (!this.ctx) return;
      this.wet.gain.setTargetAtTime(v * 0.7, this.ctx.currentTime, 0.02);
      this.dry.gain.setTargetAtTime(1 - v * 0.25, this.ctx.currentTime, 0.02);
    }

    noteOn(midi, velocity = 1) {
      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === "suspended") this.ctx.resume();
      if (this.voices.has(midi)) this.releaseVoice(midi);

      const cfg = INSTRUMENTS[state.instrument];
      const t = this.ctx.currentTime;
      const freq = midiToFreq(midi);
      const amp = this.ctx.createGain();

      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, cfg.peak * velocity), t + cfg.attack);
      amp.gain.exponentialRampToValueAtTime(
        Math.max(0.0001, cfg.peak * velocity * cfg.sustain),
        t + cfg.attack + cfg.decay
      );

      amp.connect(this.dry);
      amp.connect(this.convolver);

      const oscs = [];
      for (const [mult, level, wave] of cfg.partials) {
        const osc = this.ctx.createOscillator();
        osc.type = wave;
        osc.frequency.value = freq * mult;
        const g = this.ctx.createGain();
        g.gain.value = level;
        osc.connect(g);
        g.connect(amp);
        osc.start(t);
        oscs.push(osc);
      }
      this.voices.set(midi, { amp, oscs, cfg, pending: false });
    }

    noteOff(midi) {
      const voice = this.voices.get(midi);
      if (!voice) return;
      if (this.sustain) { voice.pending = true; return; }
      this.releaseVoice(midi);
    }

    releaseVoice(midi) {
      const voice = this.voices.get(midi);
      if (!voice || !this.ctx) return;
      this.voices.delete(midi);
      const t = this.ctx.currentTime;
      const rel = Math.max(0.04, voice.cfg.release * state.releaseMul);
      try {
        voice.amp.gain.cancelScheduledValues(t);
        voice.amp.gain.setTargetAtTime(0.0001, t, rel / 4);
        voice.oscs.forEach((o) => o.stop(t + rel + 0.1));
      } catch (_) { /* already stopped */ }
    }

    setSustain(on) {
      this.sustain = on;
      if (!on && this.ctx) {
        for (const [midi, voice] of [...this.voices]) {
          if (voice.pending) this.releaseVoice(midi);
        }
      }
    }

    click(accent = false, when) {
      this.init();
      if (!this.ctx) return;
      const t = when === undefined ? this.ctx.currentTime : when;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.value = accent ? 1400 : 900;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(accent ? 0.12 : 0.07, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.08);
    }

    // Schedule a note far ahead of time using the audio clock (sample accurate).
    // Returns a handle so a performance can be stopped instantly.
    scheduleNote(midi, start, duration, velocity = 1) {
      this.init();
      if (!this.ctx) return null;
      const cfg = INSTRUMENTS[state.instrument];
      const t = Math.max(this.ctx.currentTime, start);
      const dur = Math.max(0.08, duration);
      const decay = Math.min(cfg.decay, Math.max(0.04, dur - cfg.attack));
      const peak = Math.max(0.0002, cfg.peak * velocity);
      const sustainLevel = Math.max(0.0001, peak * cfg.sustain);
      const amp = this.ctx.createGain();

      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.exponentialRampToValueAtTime(peak, t + cfg.attack);
      amp.gain.exponentialRampToValueAtTime(sustainLevel, t + cfg.attack + decay);
      amp.gain.setValueAtTime(sustainLevel, t + dur);
      amp.gain.setTargetAtTime(0.0001, t + dur, cfg.release / 4);

      amp.connect(this.dry);
      amp.connect(this.convolver);
      const oscs = [];
      const freq = midiToFreq(midi);
      for (const [mult, level, wave] of cfg.partials) {
        const osc = this.ctx.createOscillator();
        osc.type = wave;
        osc.frequency.value = freq * mult;
        const g = this.ctx.createGain();
        g.gain.value = level;
        osc.connect(g);
        g.connect(amp);
        osc.start(t);
        osc.stop(t + dur + cfg.release + 0.15);
        oscs.push(osc);
      }
      return { amp, oscs, stop: (when) => this.stopScheduled({ amp, oscs }, when) };
    }

    stopScheduled(handle, when) {
      if (!handle || !this.ctx) return;
      const t = when || this.ctx.currentTime;
      try {
        handle.amp.gain.cancelScheduledValues(t);
        handle.amp.gain.setTargetAtTime(0.0001, t, 0.02);
        handle.oscs.forEach((o) => o.stop(t + 0.1));
      } catch (_) { /* already stopped */ }
    }

    stopAll() {
      for (const midi of [...this.voices.keys()]) this.releaseVoice(midi);
    }
  }

  const audio = new AudioEngine();

  // Browsers only allow audio after a user gesture. Create and resume the
  // context on the very first touch/click/key so the first note is not late.
  let audioUnlocked = false;
  function unlockAudio() {
    if (audioUnlocked && audio.ctx && audio.ctx.state === "running") return;
    audio.init();
    if (audio.ctx && audio.ctx.state === "running") audioUnlocked = true;
    refreshLatencyChip();
    setTimeout(refreshLatencyChip, 80);
  }
  function refreshLatencyChip() {
    const chip = $("chip-latency");
    if (!chip || !audio.ctx) return;
    if (audio.ctx.state === "running") {
      audioUnlocked = true;
      const total = Math.round(((audio.ctx.baseLatency || 0) + (audio.ctx.outputLatency || 0)) * 1000);
      chip.textContent = "⚡ " + (total ? total + "ms audio" : "Audio ready");
    } else {
      chip.textContent = "⚡ Tap to enable sound";
    }
  }
  document.addEventListener("pointerdown", unlockAudio, true);
  document.addEventListener("touchstart", unlockAudio, true);
  document.addEventListener("keydown", unlockAudio, true);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) unlockAudio(); });
  if (typeof window.addEventListener === "function") {
    window.addEventListener("pageshow", unlockAudio);
  }

  /* ============================================================
     DOM references
     ============================================================ */
  const $ = (id) => document.getElementById(id);
  const kb = $("keyboard");
  const keyEls = new Map();

  /* ============================================================
     KEYBOARD RENDERING
     ============================================================ */
  // Black keys sit exactly on the boundary between two white keys.
  // Boundaries are measured in white-key widths inside an octave (C=0 ... B=6).
  const BLACK_BOUNDARY = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 };

  function buildKeyboard() {
    kb.innerHTML = "";
    keyEls.clear();
    let m = MIN_MIDI;
    while (m <= MAX_MIDI) {
      const groupStart = m;
      const groupEnd = Math.min(m + 11, MAX_MIDI);
      let whiteCount = 0;
      for (let n = groupStart; n <= groupEnd; n++) if (!isBlack(n)) whiteCount++;
      const whitePct = 100 / whiteCount;
      const blackPct = whitePct * 0.62;

      const group = document.createElement("div");
      group.className = "octave" + (whiteCount < 7 ? " partial" : "");

      let whiteIndex = 0;
      for (let n = groupStart; n <= groupEnd; n++) {
        const pc = ((n % 12) + 12) % 12;
        const black = isBlack(n);
        const el = document.createElement("div");
        el.className = "key " + (black ? "black" : "white");
        el.dataset.midi = String(n);
        el.title = noteName(n);
        if (typeof el.setAttribute === "function") {
          el.setAttribute("role", "button");
          el.setAttribute("aria-label", noteName(n));
        }
        if (black) {
          el.style.left = (BLACK_BOUNDARY[pc] * whitePct - blackPct / 2) + "%";
          el.style.width = blackPct + "%";
        } else {
          el.style.left = (whiteIndex * whitePct) + "%";
          el.style.width = whitePct + "%";
          whiteIndex++;
        }
        const letter = document.createElement("span");
        letter.className = "key-letter";
        const name = document.createElement("span");
        name.className = "note-name";
        el.append(letter, name);
        group.appendChild(el);
        keyEls.set(n, el);
      }
      kb.appendChild(group);
      m = groupEnd + 1;
    }
    refreshLabels();
  }

  function refreshLabels() {
    const rev = reverseMap();
    const base = 60 + state.octaveShift * 12;
    for (const [midi, el] of keyEls) {
      el.querySelector(".note-name").textContent = state.showNames ? shortName(midi) : "";
      const key = rev[midi - base];
      el.querySelector(".key-letter").textContent = state.showLetters && key ? key.toUpperCase() : "";
    }
  }

  function setKeyActive(midi, on) {
    const el = keyEls.get(midi);
    if (el) el.classList.toggle("active", on);
  }

  function setTarget(midi) {
    if (state.targetMidi !== null && keyEls.has(state.targetMidi)) {
      keyEls.get(state.targetMidi).classList.remove("target");
    }
    state.targetMidi = midi;
    if (midi !== null && midi >= MIN_MIDI && midi <= MAX_MIDI) {
      const el = keyEls.get(midi);
      el.dataset.note = noteName(midi);
      el.classList.add("target");
    }
  }

  /* ============================================================
     FALLING-NOTE VISUALIZER (canvas above the piano)
     ============================================================ */
  // Use the audio clock as the single source of truth so visuals and sound
  // cannot drift apart, even if timers are throttled by the browser.
  const audioNow = () => audio.ctx ? audio.ctx.currentTime : performance.now() / 1000;

  const REDUCED_MOTION = typeof window !== "undefined" && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const visualizer = {
    canvas: null, ctx: null, notes: [], impacts: [], started: false, fallSec: 1.5,

    init() {
      if (this.started) return;
      if (REDUCED_MOTION) return; // stay still: no falling-note animation
      const c = $("falling-notes");
      if (!c || typeof c.getContext !== "function") return;
      this.canvas = c;
      this.ctx = c.getContext("2d");
      if (!this.ctx) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = 880 * dpr;
      c.height = 140 * dpr;
      this.ctx.scale(dpr, dpr);
      this.started = true;
      this.loop();
    },

    xFor(midi) {
      const group = Math.floor((midi - MIN_MIDI) / 12);
      if (group >= 3) return 3 * 280 + 20;
      const local = midi - (MIN_MIDI + group * 12);
      if (isBlack(midi)) return group * 280 + BLACK_BOUNDARY[local] * 40;
      let w = 0;
      for (let n = MIN_MIDI + group * 12; n < midi; n++) if (!isBlack(n)) w++;
      return group * 280 + (w + 0.5) * 40;
    },

    add(midi, hitAt, duration) {
      this.init();
      if (!this.ctx) return;
      if (this.notes.length > 220) this.notes.splice(0, this.notes.length - 220);
      this.notes.push({ midi, hitAt: hitAt === undefined ? audioNow() + this.fallSec : hitAt, dur: duration || 0.3 });
    },

    impact(midi) {
      this.init();
      if (!this.ctx) return;
      this.impacts.push({ midi, at: audioNow() });
    },

    loop() {
      const ctx = this.ctx;
      if (!ctx) return;
      const now = audioNow();
      const W = 880, H = 140, hitY = H - 14;
      ctx.clearRect(0, 0, W, H);

      ctx.strokeStyle = "rgba(255,255,255,.05)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= 22; i++) {
        ctx.beginPath(); ctx.moveTo(i * 40, 0); ctx.lineTo(i * 40, H); ctx.stroke();
      }
      const line = ctx.createLinearGradient(0, 0, W, 0);
      line.addColorStop(0, "rgba(108,140,255,0)");
      line.addColorStop(0.5, "rgba(108,140,255,.85)");
      line.addColorStop(1, "rgba(108,140,255,0)");
      ctx.strokeStyle = line; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, hitY); ctx.lineTo(W, hitY); ctx.stroke();

      this.notes = this.notes.filter((n) => now < n.hitAt + 0.45);
      for (const n of this.notes) {
        const progress = 1 - (n.hitAt - now) / this.fallSec;
        const y = Math.min(hitY, progress * hitY);
        const x = this.xFor(n.midi);
        const w = isBlack(n.midi) ? 22 : 30;
        const hue = (((n.midi % 12) + 12) % 12) * 30;
        ctx.save();
        ctx.shadowColor = "hsl(" + hue + ",90%,65%)";
        ctx.shadowBlur = 16;
        const g = ctx.createLinearGradient(0, y - 10, 0, y + 10);
        g.addColorStop(0, "hsla(" + hue + ",95%,78%,.95)");
        g.addColorStop(1, "hsla(" + hue + ",85%,52%,.9)");
        ctx.fillStyle = g;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x - w / 2, y - 9, w, 18, 6);
        else ctx.rect(x - w / 2, y - 9, w, 18);
        ctx.fill();
        ctx.restore();
        if (now >= n.hitAt) {
          const fade = Math.max(0, 1 - (now - n.hitAt) / 0.45);
          ctx.fillStyle = "hsla(" + hue + ",95%,80%," + (fade * 0.4) + ")";
          ctx.fillRect(x - w / 2, hitY - 2, w, 4);
        }
      }

      this.impacts = this.impacts.filter((im) => now - im.at < 0.52);
      for (const im of this.impacts) {
        const t = (now - im.at) / 0.52;
        const x = this.xFor(im.midi);
        const hue = (((im.midi % 12) + 12) % 12) * 30;
        ctx.strokeStyle = "hsla(" + hue + ",95%,72%," + (1 - t) + ")";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, hitY, 6 + t * 46, 0, Math.PI * 2); ctx.stroke();
      }
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => this.loop());
    },
  };

  function celebrate() {
    const colors = ["#6c8cff", "#b06cff", "#4ade80", "#ff9f43", "#fb7185", "#ffd479"];
    for (let i = 0; i < 44; i++) {
      const bit = document.createElement("div");
      bit.className = "confetti";
      bit.style.left = Math.random() * 100 + "vw";
      bit.style.background = colors[i % colors.length];
      bit.style.animationDelay = (Math.random() * 0.5) + "s";
      document.body.appendChild(bit);
      setTimeout(() => { if (typeof bit.remove === "function") bit.remove(); }, 2900);
    }
  }

  /* ============================================================
     NOTE PRESS / RELEASE (shared by all input sources)
     ============================================================ */
  function countMidi(midi) {
    let n = 0;
    for (const m of state.activeSources.values()) if (m === midi) n++;
    return n;
  }

  function press(source, midi) {
    if (midi < 0 || midi > 127) return;
    if (state.activeSources.has(source)) {
      if (state.activeSources.get(source) === midi) return;
      release(source);
    }
    const before = countMidi(midi);
    state.activeSources.set(source, midi);
    if (before === 0) {
      audio.noteOn(midi);
      setKeyActive(midi, true);
      visualizer.impact(midi);
      updateStatus(midi);
      if (!state.playingBack) {
        recorderNoteOn(midi);
        if (state.mode === "learn") handleLearnInput(midi);
        ytOnPress(midi);
        // One-finger chords: white key -> major triad, scheduled on the audio clock.
        if (state.chordMode && !isBlack(midi) && audio.ctx) {
          [4, 7].forEach((off) => {
            const h = audio.scheduleNote(midi + off, audio.ctx.currentTime, 1.4, 0.6);
            if (h) { setKeyActive(midi + off, true); visualizer.impact(midi + off); }
            setTimeout(() => setKeyActive(midi + off, false), 950);
          });
        }
      }
    }
  }

  function release(source) {
    if (!state.activeSources.has(source)) return;
    const midi = state.activeSources.get(source);
    state.activeSources.delete(source);
    if (countMidi(midi) === 0) {
      audio.noteOff(midi);
      setKeyActive(midi, false);
      recorderNoteOff(midi);
      const anyActive = [...state.activeSources.values()].some((m) => m === midi);
      if (!anyActive) resetStatus();
    }
  }

  function releaseAll() {
    for (const source of [...state.activeSources.keys()]) release(source);
  }

  function updateStatus(midi) {
    $("status-text").textContent = "Playing " + noteName(midi);
    $("status-dot").classList.add("active");
    const eq = $("equalizer");
    if (eq) eq.classList.add("active");
    $("note-readout").textContent = "Note: " + noteName(midi);
    $("freq-readout").textContent = "Hz: " + midiToFreq(midi).toFixed(1);
  }

  function resetStatus() {
    $("status-text").textContent = "Ready — press a key to play";
    $("status-dot").classList.remove("active");
    const eq = $("equalizer");
    if (eq) eq.classList.remove("active");
  }

  function blurControls() {
    const active = document.activeElement;
    if (active && IGNORE_TAGS.includes(active.tagName) && typeof active.blur === "function") active.blur();
  }

  function echoPlayed(which, midi, ok, expected) {
    const el = $(which + "-echo");
    if (!el) return;
    let text = "You played " + noteName(midi) + (ok ? " ✓" : " ✗");
    if (!ok && expected !== undefined) text += " — looking for " + noteName(expected);
    el.textContent = text;
    el.className = "played-echo " + (ok ? "good" : "bad");
  }

  function setProgress(id, pct) {
    const fill = $(id);
    if (!fill) return;
    fill.style.width = pct + "%";
    const bar = fill.parentElement;
    if (bar && typeof bar.setAttribute === "function") bar.setAttribute("aria-valuenow", String(Math.round(pct)));
  }

  // Play a short isolated hint tone without touching the shared voice map,
  // so it can never cut off a note the user is holding.
  function playHint(midi, seconds = 0.5) {
    audio.init();
    if (!audio.ctx) return;
    audio.scheduleNote(midi, audio.ctx.currentTime + 0.02, seconds, 0.9);
    visualizer.impact(midi);
  }

  function clearEcho(which) {
    const el = $(which + "-echo");
    if (el) { el.textContent = "Last key: —"; el.className = "played-echo"; }
  }

  function updateKeyHint(which, midi, show) {
    const el = $(which + "-keyhint");
    if (!el) return;
    if (!show || midi === null) { el.textContent = ""; return; }
    const key = reverseMap()[midi - (60 + state.octaveShift * 12)];
    el.textContent = key ? "Press: " + key.toUpperCase() : "Use − / + to reach this note";
  }

  /* ---------------- physical keyboard ---------------- */
  const IGNORE_KEYS = ["tab", "shift", "control", "alt", "meta", "escape", "enter", " ", "backspace"];
  const IGNORE_TAGS = ["INPUT", "SELECT", "TEXTAREA"];

  function markKeyDetected(key) {
    const chip = $("chip-keys");
    if (!chip) return;
    chip.textContent = "⌨ " + key.toUpperCase();
    chip.classList.add("live");
  }

  // Map by physical position (e.code) so AZERTY/BT keyboards and shifted
  // punctuation keep working; fall back to e.key for exotic devices.
  function logicalKey(e) {
    const code = e && e.code ? e.code : "";
    let m = /^Key([A-Z])$/.exec(code);
    if (m) return m[1].toLowerCase();
    m = /^Digit(\d)$/.exec(code);
    if (m) return m[1];
    const punct = {
      Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]",
      Backslash: "\\", Comma: ",", Period: ".", Slash: "/", Minus: "-", Equal: "=",
    };
    if (punct[code]) return punct[code];
    if (code === "Space") return " ";
    return e && e.key ? e.key.toLowerCase() : "";
  }

  function onKeyDown(e) {
    const pressedKey = logicalKey(e);
    markKeyDetected(pressedKey);
    if (e.ctrlKey || e.metaKey || e.altKey) return; // never hijack browser shortcuts
    if (state.remapTarget !== null) {
      e.preventDefault();
      if (IGNORE_KEYS.includes(pressedKey)) return;
      assignRemap(pressedKey);
      return;
    }
    if (e.repeat) return;
    const key = pressedKey;
    if (IGNORE_TAGS.includes((e.target && e.target.tagName) || "")) {
      // A dropdown or slider may still have focus after the user picked a song.
      // A mapped key should still play a note instead of being swallowed.
      if (!(key in state.keyMap)) return;
      if (e.target && typeof e.target.blur === "function") e.target.blur();
    }
    if (key === " ") {
      e.preventDefault();
      setSustain(true);
      return;
    }
    if (!(key in state.keyMap)) return;
    e.preventDefault();
    const midi = 60 + state.octaveShift * 12 + state.keyMap[key];
    press("kb:" + key, midi);
  }

  function onKeyUp(e) {
    const key = logicalKey(e);
    if (key === " ") { setSustain(false); return; }
    release("kb:" + key);
  }

  function setSustain(on) {
    state.sustain = on;
    audio.setSustain(on);
    const btn = $("sustain-btn");
    btn.classList.toggle("on", on);
    btn.innerHTML = on ? 'On <kbd>Space</kbd>' : 'Off <kbd>Space</kbd>';
    if (typeof btn.setAttribute === "function") btn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  /* ---------------- pointer / touch (multi-touch chords supported) ---------------- */
  const pointerNotes = new Map(); // pointerId -> midi

  function midiAtPoint(clientX, clientY) {
    const el = document.elementFromPoint ? document.elementFromPoint(clientX, clientY) : null;
    const key = el && el.closest ? el.closest(".key") : null;
    return key ? Number(key.dataset.midi) : null;
  }

  kb.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = e.target.closest ? e.target.closest(".key") : null;
    if (!el) return;
    audio.init();
    if (document.activeElement && IGNORE_TAGS.includes(document.activeElement.tagName)) {
      document.activeElement.blur();
    }
    const midi = Number(el.dataset.midi);
    pointerNotes.set(e.pointerId, midi);
    try { kb.setPointerCapture(e.pointerId); } catch (_) {}
    press("ptr:" + e.pointerId, midi);
  });

  kb.addEventListener("pointermove", (e) => {
    if (!pointerNotes.has(e.pointerId)) return;
    const src = "ptr:" + e.pointerId;
    const current = pointerNotes.get(e.pointerId);
    const steps = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
    for (const step of steps.length ? steps : [e]) {
      const midi = midiAtPoint(step.clientX, step.clientY);
      if (midi !== current) {
        release(src);
        pointerNotes.set(e.pointerId, midi);
        if (midi !== null) press(src, midi);
        break;
      }
    }
  });

  function endPointer(e) {
    if (!e || !pointerNotes.has(e.pointerId)) return;
    pointerNotes.delete(e.pointerId);
    release("ptr:" + e.pointerId);
  }
  kb.addEventListener("lostpointercapture", endPointer);
  window.addEventListener("pointerup", endPointer);
  window.addEventListener("pointercancel", endPointer);
  kb.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("blur", () => { releaseAll(); setSustain(false); });

  /* ============================================================
     LEARNING
     ============================================================ */
  const songState = { steps: [], index: 0, active: false, timers: [] };
  const practiceState = { midi: null, mode: "sight", range: [60, 84], score: 0, streak: 0, best: 0, awaiting: false, timer: null };
  const scaleState = { notes: [], index: 0, active: false, timers: [] };

  function clearTimers(list) {
    list.forEach((t) => clearTimeout(t));
    list.length = 0;
  }

  function parseSong(key) {
    return songs[key].map(([name, beats]) => ({ midi: nameToMidi(name), beats }));
  }

  function startSong() {
    blurControls();
    clearTimers(songState.timers);
    virt.stop();
    $("virtual-banner").classList.add("hidden");
    songState.steps = parseSong($("song-select").value);
    songState.index = 0;
    songState.active = true;
    renderSongStrip();
    updateSongTarget();
    showToast("Follow the glowing note — play it on your keyboard");
  }

  function renderSongStrip() {
    const strip = $("song-strip");
    strip.innerHTML = "";
    songState.steps.forEach((step, i) => {
      const chip = document.createElement("span");
      chip.className = "note-chip";
      chip.textContent = shortName(step.midi);
      chip.dataset.index = String(i);
      strip.appendChild(chip);
    });
  }

  function updateSongStrip() {
    [...$("song-strip").children].forEach((chip, i) => {
      chip.classList.toggle("done", i < songState.index);
      chip.classList.toggle("current", i === songState.index && songState.active);
    });
  }

  function updateSongTarget() {
    if (!songState.active) return;
    const step = songState.steps[songState.index];
    if (!step) return;
    setTarget(step.midi);
    $("song-target").textContent = noteName(step.midi);
    $("song-count").textContent = `Note ${songState.index + 1} of ${songState.steps.length}`;
    $("song-count").className = "target-sub";
    setProgress("song-progress", songState.index / songState.steps.length * 100);
    updateKeyHint("song", step.midi, true);
    updateSongStrip();
  }

  function handleSongInput(midi) {
    if (!songState.active) return;
    const step = songState.steps[songState.index];
    if (!step) return;
    echoPlayed("song", midi, midi === step.midi, step.midi);
    if (midi === step.midi) {
      songState.index++;
      if (songState.index >= songState.steps.length) {
        songState.active = false;
        setTarget(null);
        $("song-target").textContent = "🎉";
        $("song-count").textContent = "Song complete! Nice work.";
        $("song-count").className = "target-sub good";
        setProgress("song-progress", 100);
        updateSongStrip();
        showToast("Song complete! 🎉");
        celebrate();
      } else {
        updateSongTarget();
      }
    } else {
      $("song-count").textContent = "Not quite — try " + noteName(step.midi);
      $("song-count").className = "target-sub bad";
    }
  }

  function resetSong() {
    clearTimers(songState.timers);
    songState.active = false;
    songState.index = 0;
    setTarget(null);
    $("song-target").textContent = "—";
    $("song-count").textContent = "Press “Start learning”";
    $("song-count").className = "target-sub";
    setProgress("song-progress", 0);
    clearEcho("song");
    updateSongStrip();
  }

  function demoSong() {
    blurControls();
    clearTimers(songState.timers);
    const key = $("song-select").value;
    songState.steps = parseSong(key);
    songState.index = 0;
    renderSongStrip();
    const { events, totalSec, stepCount } = buildSongEvents(key, false);
    const banner = $("virtual-banner");
    banner.classList.remove("hidden");
    banner.classList.add("playing");
    $("virtual-title").textContent = "▶ Melody only";
    $("virtual-now").textContent = "—";
    $("song-count").textContent = "Listening…";
    $("song-count").className = "target-sub";
    setProgress("song-progress", 0);
    virt.play(events, { totalSec, stepCount, mode: "demo" });
  }

  /* ---------- note practice ---------- */
  function newPracticeNote() {
    blurControls();
    if (practiceState.timer) { clearTimeout(practiceState.timer); practiceState.timer = null; }
    const [lo, hi] = practiceState.range;
    practiceState.midi = lo + Math.floor(Math.random() * (hi - lo + 1));
    practiceState.awaiting = true;
    const ear = practiceState.mode === "ear";
    $("practice-label").textContent = ear ? "Listen and find" : "Find this note";
    $("practice-target").textContent = ear ? "🔊 ?" : noteName(practiceState.midi);
    $("practice-feedback").textContent = ear ? "Press the key you hear." : "Press the matching key on the piano.";
    $("practice-feedback").className = "target-sub";
    $("practice-score").textContent = String(practiceState.score);
    $("practice-streak").textContent = String(practiceState.streak);
    $("practice-best").textContent = String(practiceState.best);
    clearEcho("practice");
    updateKeyHint("practice", practiceState.midi, !ear);
    if (ear) {
      const heard = practiceState.midi;
      setTimeout(() => playHint(heard, 0.7), 180);
    }
  }

  function handlePracticeInput(midi) {
    if (!practiceState.awaiting || practiceState.midi === null) return;
    const fb = $("practice-feedback");
    echoPlayed("practice", midi, midi === practiceState.midi, practiceState.midi);
    if (midi === practiceState.midi) {
      practiceState.score++;
      practiceState.streak++;
      practiceState.best = Math.max(practiceState.best, practiceState.streak);
      practiceState.awaiting = false;
      fb.textContent = "Correct! " + noteName(midi) + " ✓";
      fb.className = "target-sub good";
      $("practice-score").textContent = String(practiceState.score);
      $("practice-streak").textContent = String(practiceState.streak);
      $("practice-best").textContent = String(practiceState.best);
      practiceState.timer = setTimeout(newPracticeNote, 700);
    } else {
      practiceState.streak = 0;
      fb.textContent = "Not that one — try again.";
      fb.className = "target-sub bad";
      $("practice-streak").textContent = "0";
    }
  }

  function resetPractice() {
    practiceState.score = 0;
    practiceState.streak = 0;
    practiceState.best = 0;
    newPracticeNote();
  }

  /* ---------- scales ---------- */
  function buildScale() {
    const rootPc = Number($("scale-root").value);
    const intervals = SCALE_INTERVALS[$("scale-type").value];
    const base = 48 + rootPc;
    const notes = [];
    for (let oct = 0; oct < 2; oct++) {
      for (const iv of intervals) notes.push(base + oct * 12 + iv);
    }
    notes.push(base + 24);
    return notes;
  }

  function renderScaleStrip() {
    const strip = $("scale-strip");
    strip.innerHTML = "";
    scaleState.notes.forEach((m, i) => {
      const chip = document.createElement("span");
      chip.className = "note-chip";
      chip.textContent = shortName(m);
      chip.dataset.index = String(i);
      strip.appendChild(chip);
    });
  }

  function updateScaleTarget() {
    if (!scaleState.active) return;
    const midi = scaleState.notes[scaleState.index];
    if (midi === undefined) return;
    setTarget(midi);
    $("scale-target").textContent = noteName(midi);
    $("scale-count").textContent = `Note ${scaleState.index + 1} of ${scaleState.notes.length}`;
    $("scale-count").className = "target-sub";
    setProgress("scale-progress", scaleState.index / scaleState.notes.length * 100);
    updateKeyHint("scale", midi, true);
    [...$("scale-strip").children].forEach((chip, i) => {
      chip.classList.toggle("done", i < scaleState.index);
      chip.classList.toggle("current", i === scaleState.index);
    });
  }

  function startScale() {
    blurControls();
    clearTimers(scaleState.timers);
    scaleState.notes = buildScale();
    scaleState.index = 0;
    scaleState.active = true;
    renderScaleStrip();
    clearEcho("scale");
    updateScaleTarget();
    showToast("Play the glowing notes in order");
  }

  function handleScaleInput(midi) {
    if (!scaleState.active) return;
    const target = scaleState.notes[scaleState.index];
    if (target === undefined) return;
    echoPlayed("scale", midi, midi === target, target);
    if (midi === target) {
      scaleState.index++;
      if (scaleState.index >= scaleState.notes.length) {
        scaleState.active = false;
        setTarget(null);
        $("scale-target").textContent = "🎉";
        $("scale-count").textContent = "Scale complete! Beautiful.";
        $("scale-count").className = "target-sub good";
        setProgress("scale-progress", 100);
        [...$("scale-strip").children].forEach((c) => { c.classList.remove("current"); c.classList.add("done"); });
        showToast("Scale complete! 🎉");
        celebrate();
      } else {
        updateScaleTarget();
      }
    } else {
      $("scale-count").textContent = "Not quite — try " + noteName(target);
      $("scale-count").className = "target-sub bad";
    }
  }

  function demoScale() {
    clearTimers(scaleState.timers);
    scaleState.active = false;
    setTarget(null);
    scaleState.notes = buildScale();
    renderScaleStrip();
    const seq = [...scaleState.notes, ...scaleState.notes.slice(0, -1).reverse()];
    const step = 0.29;
    const events = seq.map((midi, i) => ({
      midi, start: i * step, dur: 0.23, velocity: 0.85, visual: true,
      stepIndex: Math.min(i, scaleState.notes.length - 1),
    }));
    const banner = $("virtual-banner");
    banner.classList.remove("hidden");
    banner.classList.add("playing");
    $("virtual-title").textContent = "▶ Scale demo";
    $("virtual-now").textContent = "—";
    virt.play(events, {
      totalSec: seq.length * step,
      stepCount: scaleState.notes.length,
      panel: "scale",
      mode: "scale-demo",
      doneTitle: "Scale demo complete 🎉",
      doneToast: "Scale demo complete!",
    });
  }

  function stopLearningDemos() {
    clearTimers(songState.timers);
    clearTimers(scaleState.timers);
    songState.active = false;
    scaleState.active = false;
    setTarget(null);
    audio.stopAll();
    keyEls.forEach((el) => el.classList.remove("active"));
    virt.stop();
    ytGuideStop();
    $("virtual-banner").classList.add("hidden");
  }

  function handleLearnInput(midi) {
    if (state.mode !== "learn") return;
    const sub = document.querySelector(".learn-tab.active")?.dataset.learn;
    if (sub === "songs") handleSongInput(midi);
    else if (sub === "notes") handlePracticeInput(midi);
    else if (sub === "scales") handleScaleInput(midi);
    // "watch" is handled by ytOnPress (echo + chart recording).
  }

  /* ============================================================
     VIRTUAL PERFORMANCE (auto-play a selected song)
     ============================================================ */
  const virt = {
    handles: [],
    raf: null,
    playing: false,
    events: [],
    opts: {},
    startAt: 0,
    totalSec: 0,

    clear() {
      this.handles.forEach((h) => audio.stopScheduled(h));
      this.handles = [];
      if (this.raf !== null) {
        if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.raf);
        clearTimeout(this.raf);
        this.raf = null;
      }
    },

    play(events, opts = {}) {
      this.clear();
      audio.init();
      if (!audio.ctx) return;
      this.playing = true;
      this.opts = opts;
      this.totalSec = opts.totalSec || 0;
      this.startAt = audio.ctx.currentTime + 0.06;
      this.events = events.map((ev) => ({ ...ev, at: this.startAt + ev.start, shown: false, hidden: false }));

      this.events.forEach((ev) => {
        const handle = audio.scheduleNote(ev.midi, ev.at, ev.dur, ev.velocity);
        if (handle) this.handles.push(handle);
        if (ev.visual) visualizer.add(ev.midi, ev.at, ev.dur);
      });
      this.step();
    },

    // One animation loop driven by the audio clock. No per-note timers means
    // no timer throttling drift and no accumulated visual latency.
    step() {
      if (!this.playing || !audio.ctx) return;
      const t = audio.ctx.currentTime;
      for (const ev of this.events) {
        if (ev.visual && !ev.shown && t >= ev.at) {
          ev.shown = true;
          setKeyActive(ev.midi, true);
          if (ev.stepIndex !== undefined) {
            setTarget(ev.midi);
            const count = this.opts.stepCount || 1;
            $("virtual-now").textContent = noteName(ev.midi);
            if (this.opts.panel === "scale") {
              $("scale-target").textContent = noteName(ev.midi);
              $("scale-count").textContent = "Note " + (ev.stepIndex + 1) + " of " + count;
              $("scale-count").className = "target-sub";
              setProgress("scale-progress", (ev.stepIndex + 1) / count * 100);
              [...$("scale-strip").children].forEach((c, i) => c.classList.toggle("current", i === ev.stepIndex));
            } else {
              $("song-count").textContent = "Note " + (ev.stepIndex + 1) + " of " + count;
              $("song-count").className = "target-sub";
              setProgress("song-progress", (ev.stepIndex + 1) / count * 100);
              [...$("song-strip").children].forEach((c, i) => c.classList.toggle("current", i === ev.stepIndex));
            }
          }
        }
        if (ev.visual && ev.shown && !ev.hidden && t >= ev.at + ev.dur) {
          ev.hidden = true;
          setKeyActive(ev.midi, false);
        }
      }
      const elapsed = t - this.startAt;
      if ($("virtual-time")) $("virtual-time").textContent = formatTime(Math.max(0, elapsed));
      if (elapsed >= this.totalSec) { this.finish(); return; }
      if (typeof requestAnimationFrame === "function") this.raf = requestAnimationFrame(() => this.step());
      else this.raf = setTimeout(() => this.step(), 16);
    },

    finish() {
      if (!this.playing) return;
      this.playing = false;
      this.clear();
      const banner = $("virtual-banner");
      if (banner) banner.classList.remove("playing");
      $("virtual-title").textContent = this.opts.doneTitle || "Performance complete 🎉";
      $("virtual-now").textContent = "🎉";
      $("virtual-time").textContent = formatTime(this.totalSec);
      setTarget(null);
      keyEls.forEach((el) => el.classList.remove("active"));
      const strip = this.opts.panel === "scale" ? $("scale-strip") : $("song-strip");
      [...strip.children].forEach((c) => { c.classList.remove("current"); c.classList.add("done"); });
      showToast(this.opts.doneToast || "Performance complete!");
      if (this.opts.celebrate !== false) celebrate();
      if (typeof this.opts.onDone === "function") this.opts.onDone();
    },

    stop() {
      this.playing = false;
      this.clear();
      const banner = $("virtual-banner");
      if (banner) banner.classList.remove("playing");
      if ($("virtual-now")) $("virtual-now").textContent = "—";
      if ($("virtual-time")) $("virtual-time").textContent = "0:00";
      setTarget(null);
      keyEls.forEach((el) => el.classList.remove("active"));
      const strip = this.opts.panel === "scale" ? $("scale-strip") : $("song-strip");
      [...strip.children].forEach((c) => c.classList.remove("current"));
      if (typeof this.opts.onDone === "function") this.opts.onDone();
    },
  };

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
  }

  function beatSeconds() {
    const speed = Number($("song-speed").value) || 3;
    return (700 - (speed - 1) * 90) / 1000;
  }

  function buildSongEvents(songKey, withAccompaniment) {
    const steps = parseSong(songKey);
    const beatSec = beatSeconds();
    const events = [];
    let beat = 0;
    steps.forEach((step, i) => {
      events.push({
        midi: step.midi,
        start: beat * beatSec,
        dur: Math.max(0.12, step.beats * beatSec * 0.88),
        velocity: 0.95,
        visual: true,
        stepIndex: i,
      });
      beat += step.beats;
    });
    if (withAccompaniment) {
      const chords = SONG_CHORDS[songKey] || [];
      for (let bar = 0, b = 0; b < beat; bar++, b += 4) {
        const chord = chords[bar % chords.length];
        if (!chord) continue;
        const chordDur = Math.min(4 * beatSec * 0.92, 2.2);
        chord.forEach((m) => events.push({ midi: m, start: b * beatSec, dur: chordDur, velocity: 0.24, visual: false, kind: "chord" }));
        events.push({ midi: chord[0] - 12, start: b * beatSec, dur: Math.min(chordDur, 1.1), velocity: 0.30, visual: false, kind: "bass" });
      }
    }
    return { events, totalSec: beat * beatSec, stepCount: steps.length, beatSec };
  }

  function startVirtualPerformance() {
    blurControls();
    stopLearningDemos();
    audio.init();
    const key = $("song-select").value;
    const { events, totalSec, stepCount } = buildSongEvents(key, true);
    songState.steps = parseSong(key);
    songState.index = 0;
    renderSongStrip();
    const banner = $("virtual-banner");
    banner.classList.remove("hidden");
    banner.classList.add("playing");
    const select = $("song-select");
    const label = (select.selectedOptions && select.selectedOptions[0] && select.selectedOptions[0].text) || key;
    $("virtual-title").textContent = "🎹 " + label + " — virtual pianist";
    $("virtual-now").textContent = "—";
    $("song-count").textContent = "Performing…";
    $("song-count").className = "target-sub";
    setProgress("song-progress", 0);
    virt.play(events, { totalSec, stepCount, mode: "virtual" });
    showToast("Virtual performance started — enjoy the show!");
  }

  function startPlayAlong() {
    blurControls();
    stopLearningDemos();
    audio.init();
    startSong();
    const key = $("song-select").value;
    const { events, totalSec } = buildSongEvents(key, true);
    const backing = events.filter((e) => e.kind);
    const banner = $("virtual-banner");
    banner.classList.remove("hidden");
    banner.classList.add("playing");
    $("virtual-title").textContent = "🎤 Play along — you play the glowing melody";
    $("virtual-now").textContent = "—";
    virt.play(backing, { totalSec, mode: "playalong" });
    showToast("Backing track on — play the glowing notes!");
  }

  /* ============================================================
     YOUTUBE — WATCH & PLAY (key guide synced to the video)
     ============================================================ */
  const SONG_BPM = { twinkle: 100, mary: 120, ode: 108, jingle: 120 };
  const YT_STORE_KEY = "pianolab.yt.v1";
  const yt = {
    player: null, videoId: null, guide: false, raf: null, lastT: -1,
    offset: 0, transpose: 0, rate: 1, chartRec: false,
    recordedChart: null, expectedMidi: null, expectedIdx: -1, apiPromise: null,
  };

  function ytStatus(msg) { const el = $("yt-status"); if (el) el.textContent = msg; }

  function parseYouTubeId(input) {
    const s = String(input || "").trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    const m = /(?:youtube\.com\/(?:watch\?[^#]*v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(s);
    return m ? m[1] : null;
  }

  function ytStoreLoad(videoId) {
    try {
      const all = JSON.parse(localStorage.getItem(YT_STORE_KEY) || "{}");
      return all[videoId] || null;
    } catch (_) { return null; }
  }

  function ytStoreSave() {
    if (!yt.videoId) return;
    try {
      const all = JSON.parse(localStorage.getItem(YT_STORE_KEY) || "{}");
      all[yt.videoId] = { offset: yt.offset, transpose: yt.transpose, chart: yt.recordedChart };
      localStorage.setItem(YT_STORE_KEY, JSON.stringify(all));
    } catch (_) { /* storage unavailable */ }
  }

  function loadYouTubeApi() {
    if (typeof window !== "undefined" && window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (yt.apiPromise) return yt.apiPromise;
    yt.apiPromise = new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => { if (!settled) { settled = true; reject(new Error("timeout")); } }, 9000);
      const prev = typeof window !== "undefined" ? window.onYouTubeIframeAPIReady : null;
      if (typeof window !== "undefined") {
        window.onYouTubeIframeAPIReady = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (typeof prev === "function") prev();
          resolve(window.YT);
        };
        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        if (document.body && document.body.appendChild) document.body.appendChild(tag);
        else if (document.head && document.head.appendChild) document.head.appendChild(tag);
      }
    });
    return yt.apiPromise;
  }

  function buildYtEvents() {
    if (yt.recordedChart && yt.recordedChart.length) {
      return yt.recordedChart
        .filter((e) => e && Number.isFinite(e.t) && Number.isInteger(e.midi))
        .map((e) => ({ t: e.t, midi: e.midi, dur: e.dur || 0.4 }))
        .sort((a, b) => a.t - b.t);
    }
    const key = $("yt-chart") ? $("yt-chart").value : "twinkle";
    const steps = parseSong(key);
    const beatSec = 60 / (SONG_BPM[key] || 100);
    let t = 0;
    return steps.map((s) => {
      const ev = { t, midi: s.midi, dur: s.beats * beatSec * 0.9 };
      t += s.beats * beatSec;
      return ev;
    });
  }

  function ytGuideStop() {
    if (yt.raf !== null) {
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(yt.raf);
      clearTimeout(yt.raf);
      yt.raf = null;
    }
    yt.guide = false;
    const btn = $("yt-guide-btn");
    if (btn) { btn.classList.remove("on"); btn.textContent = "Follow keys: Off"; if (typeof btn.setAttribute === "function") btn.setAttribute("aria-pressed", "false"); }
    if (yt.expectedMidi !== null && state.targetMidi === yt.expectedMidi) setTarget(null);
    yt.expectedMidi = null;
    yt.expectedIdx = -1;
  }

  function ytTick() {
    if (!yt.guide) return;
    yt.raf = null;
    const player = yt.player;
    if (player && typeof player.getCurrentTime === "function") {
      let t = 0;
      try { t = player.getCurrentTime() || 0; } catch (_) { t = 0; }
      if (yt.lastT >= 0 && Math.abs(t - yt.lastT) > 0.6) yt.expectedIdx = -1; // seeked
      yt.lastT = t;
      const sec = t - yt.offset;
      const events = buildYtEvents();
      let idx = -1;
      for (let i = 0; i < events.length; i++) {
        if (events[i].t >= sec - 0.08) { idx = i; break; }
      }
      if (idx !== yt.expectedIdx) {
        yt.expectedIdx = idx;
        if (idx >= 0) {
          const expected = events[idx].midi + yt.transpose;
          yt.expectedMidi = expected;
          setTarget(expected);
          $("yt-target").textContent = noteName(expected);
          $("yt-count").textContent = `Note ${idx + 1} of ${events.length} • video ${formatTime(t)}`;
          updateKeyHint("yt", expected, true);
          setProgress("yt-progress", events.length ? (idx / events.length) * 100 : 0);
        } else if (events.length && sec > events[events.length - 1].t) {
          yt.expectedMidi = null;
          setTarget(null);
          $("yt-target").textContent = "🎉";
          $("yt-count").textContent = "End of the guide — rewind the video or adjust the offset to match the recording.";
          updateKeyHint("yt", null, false);
          setProgress("yt-progress", 100);
        }
      }
    }
    if (typeof requestAnimationFrame === "function") yt.raf = requestAnimationFrame(ytTick);
    else yt.raf = setTimeout(ytTick, 80);
  }

  function ytOnPress(midi) {
    if (yt.chartRec && yt.player && yt.videoId && typeof yt.player.getCurrentTime === "function") {
      let t = 0;
      try { t = yt.player.getCurrentTime() || 0; } catch (_) {}
      yt.recordedChart = yt.recordedChart || [];
      yt.recordedChart.push({ t: Math.round(t * 100) / 100, midi, dur: 0.4 });
      ytStoreSave();
      ytStatus("Chart recording… " + yt.recordedChart.length + " notes tapped at the video's timing. These are now the guide.");
    }
    if (yt.guide) echoPlayed("yt", midi, yt.expectedMidi !== null && midi === yt.expectedMidi, yt.expectedMidi === null ? undefined : yt.expectedMidi);
  }

  function ytCreatePlayer(videoId) {
    $("yt-player-wrap").classList.remove("hidden");
    const holder = $("yt-holder");
    holder.innerHTML = "";
    const mount = document.createElement("div");
    mount.id = "yt-player-mount";
    holder.appendChild(mount);
    yt.player = new window.YT.Player(mount, {
      width: "100%", height: "100%", videoId,
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
      events: {
        onReady: () => {
          try { yt.player.setPlaybackRate(yt.rate); } catch (_) {}
          ytStatus("Video ready. Press Play video, then turn on Follow keys and play the glowing note.");
        },
        onError: (e) => {
          const code = e && e.data;
          ytStatus(code === 100 ? "That video was not found. Check the link and try again."
            : "YouTube refused to play this video here (code " + code + "). The owner may have disabled embedding — try another video.");
        },
        onStateChange: (e) => {
          const btn = $("yt-play-btn");
          const playing = window.YT && e.data === window.YT.PlayerState.PLAYING;
          if (btn) btn.textContent = playing ? "⏸ Pause video" : "▶ Play video";
        },
      },
    });
  }

  function ytLoadFromInput() {
    blurControls();
    const input = $("yt-url");
    const raw = input ? input.value.trim() : "";
    const id = parseYouTubeId(raw);
    if (!id) {
      ytStatus("That looks like a song name, not a link. Tap “Search YouTube”, open the tutorial you like, then paste its link here.");
      return;
    }
    yt.videoId = id;
    ytGuideStop();
    const saved = ytStoreLoad(id);
    yt.offset = saved && Number.isFinite(saved.offset) ? saved.offset : 0;
    yt.transpose = saved && Number.isInteger(saved.transpose) ? saved.transpose : 0;
    yt.recordedChart = saved && Array.isArray(saved.chart) ? saved.chart : null;
    if ($("yt-offset")) $("yt-offset").value = String(yt.offset);
    if ($("yt-offset-val")) $("yt-offset-val").textContent = yt.offset.toFixed(2) + "s";
    if ($("yt-transpose")) $("yt-transpose").value = String(yt.transpose);
    ytStatus("Loading video…");
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      ytStatus("You're offline right now, so YouTube can't load. The built-in piano below still works fully.");
      return;
    }
    loadYouTubeApi().then(() => {
      if (yt.player && typeof yt.player.loadVideoById === "function") {
        $("yt-player-wrap").classList.remove("hidden");
        try { yt.player.loadVideoById(id); } catch (_) { ytCreatePlayer(id); }
      } else {
        ytCreatePlayer(id);
      }
    }).catch(() => {
      ytStatus("Couldn't reach YouTube. Check your connection and try again — the offline piano is unaffected.");
    });
  }

  function wireYouTube() {
    const guarded = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
    guarded("yt-load", "click", ytLoadFromInput);
    guarded("yt-search", "click", () => {
      const raw = ($("yt-url") && $("yt-url").value.trim()) || "piano tutorial";
      const url = "https://www.youtube.com/results?search_query=" + encodeURIComponent(raw + " piano tutorial");
      if (typeof window !== "undefined" && typeof window.open === "function") window.open(url, "_blank");
      ytStatus("Opened YouTube search in a new tab. Open a tutorial, tap your browser's address bar, copy the link, and paste it above.");
    });
    guarded("yt-offset", "input", (e) => {
      yt.offset = parseFloat(e.target.value) || 0;
      if ($("yt-offset-val")) $("yt-offset-val").textContent = yt.offset.toFixed(2) + "s";
      yt.expectedIdx = -1;
      ytStoreSave();
    });
    guarded("yt-transpose", "change", (e) => {
      yt.transpose = parseInt(e.target.value, 10) || 0;
      yt.expectedIdx = -1;
      ytStoreSave();
    });
    guarded("yt-rate", "change", (e) => {
      yt.rate = parseFloat(e.target.value) || 1;
      if (yt.player && typeof yt.player.setPlaybackRate === "function") {
        try { yt.player.setPlaybackRate(yt.rate); } catch (_) {}
      }
    });
    guarded("yt-chart", "change", () => { yt.expectedIdx = -1; });
    guarded("yt-guide-btn", "click", (e) => {
      if (!yt.player) { ytStatus("Load a video first, then turn on Follow keys."); return; }
      yt.guide = !yt.guide;
      e.currentTarget.classList.toggle("on", yt.guide);
      e.currentTarget.textContent = yt.guide ? "Follow keys: On" : "Follow keys: Off";
      if (typeof e.currentTarget.setAttribute === "function") e.currentTarget.setAttribute("aria-pressed", yt.guide ? "true" : "false");
      yt.expectedIdx = -1;
      yt.lastT = -1;
      if (yt.guide) ytTick();
      else ytGuideStop();
    });
    guarded("yt-play-btn", "click", () => {
      if (!yt.player || typeof yt.player.getPlayerState !== "function") { ytStatus("Load a video first."); return; }
      try {
        const stateNum = yt.player.getPlayerState();
        if (window.YT && stateNum === window.YT.PlayerState.PLAYING) yt.player.pauseVideo();
        else yt.player.playVideo();
      } catch (_) {}
    });
    guarded("yt-chart-rec", "click", (e) => {
      yt.chartRec = !yt.chartRec;
      e.currentTarget.classList.toggle("on", yt.chartRec);
      e.currentTarget.textContent = yt.chartRec ? "● Tap-chart: On" : "● Tap-chart: Off";
      if (typeof e.currentTarget.setAttribute === "function") e.currentTarget.setAttribute("aria-pressed", yt.chartRec ? "true" : "false");
      if (yt.chartRec) ytStatus("Tap-chart on: play the video and tap the piano key for each melody note. Your taps become the guide timing.");
    });
    guarded("yt-chart-clear", "click", () => {
      yt.recordedChart = null;
      yt.expectedIdx = -1;
      ytStoreSave();
      ytStatus("Your tapped chart was cleared. The guide now follows the built-in song chart again.");
    });
    guarded("yt-chart-export", "click", () => {
      if (!yt.recordedChart || !yt.recordedChart.length) { ytStatus("Tap a chart first (Tap-chart), then export it."); return; }
      downloadBlob(new Blob([JSON.stringify({ videoId: yt.videoId, offset: yt.offset, transpose: yt.transpose, events: yt.recordedChart }, null, 2)], { type: "application/json" }), "pianolab-chart-" + (yt.videoId || "video") + ".json");
    });
    guarded("yt-chart-import", "change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file || typeof file.text !== "function") return;
      file.text().then((text) => {
        try {
          const data = JSON.parse(text);
          const events = Array.isArray(data) ? data : data.events;
          if (!Array.isArray(events)) throw new Error("bad chart");
          yt.recordedChart = events.filter((ev) => ev && Number.isFinite(ev.t) && Number.isInteger(ev.midi));
          yt.expectedIdx = -1;
          ytStoreSave();
          ytStatus("Imported " + yt.recordedChart.length + " chart notes.");
        } catch (_) { ytStatus("That file isn't a PianoLab chart JSON."); }
      }).catch(() => ytStatus("Couldn't read that file."));
    });
  }

  /* ============================================================
     RECORDER & METRONOME
     ============================================================ */
  const recorder = {
    recording: false,
    notes: [],
    open: new Map(),
    start: 0,
    timers: [],
  };

  function recorderNoteOn(midi) {
    if (!recorder.recording) return;
    const note = { midi, t: performance.now() - recorder.start, dur: 500 };
    recorder.notes.push(note);
    recorder.open.set(midi, note);
    updateRecStatus();
  }

  function recorderNoteOff(midi) {
    if (!recorder.recording) return;
    const note = recorder.open.get(midi);
    if (note) {
      note.dur = Math.max(30, performance.now() - recorder.start - note.t);
      recorder.open.delete(midi);
    }
  }

  function updateRecStatus() {
    $("rec-status").textContent = recorder.notes.length + " notes";
  }

  function downloadBlob(blob, name) {
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      if (document.body && document.body.appendChild) document.body.appendChild(a);
      a.click();
      if (a.remove) a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 2500);
    } catch (_) { showToast("Download is not supported here"); }
  }

  function vlq(n) {
    const bytes = [n & 0x7f];
    n >>= 7;
    while (n > 0) { bytes.unshift((n & 0x7f) | 0x80); n >>= 7; }
    return bytes;
  }

  // Standard MIDI File (format 0) built from the recorder, 480 ticks per beat at 500ms/beat.
  function exportMidi() {
    if (!recorder.notes.length) { showToast("Record some notes first"); return; }
    const TPQ = 480, msToTick = (TPQ / 500);
    const events = [];
    recorder.notes.forEach((n) => {
      const on = Math.round(n.t * msToTick);
      const off = on + Math.max(24, Math.round(n.dur * msToTick));
      events.push({ tick: on, bytes: [0x90, n.midi & 0x7f, 96] });
      events.push({ tick: off, bytes: [0x80, n.midi & 0x7f, 0] });
    });
    events.sort((a, b) => (a.tick - b.tick) || (a.bytes[0] - b.bytes[0]));
    const track = [];
    track.push(0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20); // tempo 500000 us
    let last = 0;
    for (const ev of events) {
      track.push(...vlq(Math.max(0, ev.tick - last)), ...ev.bytes);
      last = ev.tick;
    }
    track.push(0x00, 0xff, 0x2f, 0x00);
    const header = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, (TPQ >> 8) & 0xff, TPQ & 0xff];
    const chunkLen = track.length;
    const trackHead = [0x4d, 0x54, 0x72, 0x6b, (chunkLen >> 24) & 0xff, (chunkLen >> 16) & 0xff, (chunkLen >> 8) & 0xff, chunkLen & 0xff];
    downloadBlob(new Blob([new Uint8Array([...header, ...trackHead, ...track])], { type: "audio/midi" }), "pianolab-recording.mid");
    showToast("MIDI downloaded — open it in any DAW");
  }

  function toggleRecording() {
    audio.init();
    clearTimers(recorder.timers);
    if (!recorder.recording) {
      recorder.notes = [];
      recorder.open.clear();
      recorder.recording = true;
      recorder.start = performance.now();
      $("rec-btn").classList.add("on");
      $("rec-btn").textContent = "● Recording";
      $("rec-stop").disabled = false;
      $("rec-play").disabled = true;
      updateRecStatus();
      showToast("Recording started — play some notes!");
    } else {
      // Finalize any notes still held so playback/export lengths are honest.
      const endT = performance.now() - recorder.start;
      for (const note of recorder.open.values()) note.dur = Math.max(30, endT - note.t);
      recorder.open.clear();
      recorder.recording = false;
      $("rec-btn").classList.remove("on");
      $("rec-btn").textContent = "● Record";
      $("rec-stop").disabled = true;
      $("rec-play").disabled = recorder.notes.length === 0;
      $("rec-midi").disabled = recorder.notes.length === 0;
      showToast("Recording saved: " + recorder.notes.length + " notes");
    }
  }

  function playRecording() {
    if (!recorder.notes.length) return;
    audio.init();
    clearTimers(recorder.timers);
    virt.stop();
    state.playingBack = true;
    $("rec-play").classList.add("on");
    const banner = $("virtual-banner");
    banner.classList.remove("hidden");
    banner.classList.add("playing");
    $("virtual-title").textContent = "▶ Recording playback";
    $("virtual-now").textContent = "—";
    const events = recorder.notes.map((n) => ({
      midi: n.midi,
      start: n.t / 1000,
      dur: Math.max(0.08, n.dur / 1000),
      velocity: 0.95,
      visual: true,
    }));
    const totalSec = Math.max(0, ...recorder.notes.map((n) => (n.t + n.dur) / 1000));
    virt.play(events, {
      totalSec,
      mode: "record",
      doneTitle: "Playback complete",
      doneToast: "Playback complete",
      celebrate: false,
      onDone: () => { state.playingBack = false; $("rec-play").classList.remove("on"); },
    });
  }

  function stopPlayback() {
    clearTimers(recorder.timers);
    if (state.playingBack) virt.stop();
    state.playingBack = false;
    $("rec-play").classList.remove("on");
    releaseAll();
  }

  const metro = { on: false, timer: null, beat: 0, nextTime: 0 };
  function toggleMetronome() {
    audio.init();
    metro.on = !metro.on;
    const btn = $("metro-btn");
    btn.classList.toggle("on", metro.on);
    btn.textContent = metro.on ? "On" : "Off";
    if (typeof btn.setAttribute === "function") btn.setAttribute("aria-pressed", metro.on ? "true" : "false");
    if (metro.timer) { clearInterval(metro.timer); metro.timer = null; }
    if (metro.on) {
      if (!audio.ctx) { metro.on = false; btn.classList.remove("on"); btn.textContent = "Off"; return; }
      metro.beat = 0;
      metro.nextTime = audio.ctx.currentTime + 0.05;
      // Look-ahead scheduling: queue clicks on the audio clock so the beat
      // never jitters with JavaScript timer delays.
      metro.timer = setInterval(() => {
        if (!audio.ctx) return;
        const bpm = Math.max(40, Math.min(220, Number($("metro-bpm").value) || 90));
        const step = 60 / bpm;
        // Anti-burst: if the tab was throttled, resync instead of firing a pile of late clicks.
        if (metro.nextTime < audio.ctx.currentTime + 0.02) metro.nextTime = audio.ctx.currentTime + 0.02;
        while (metro.nextTime < audio.ctx.currentTime + 0.12) {
          audio.click(metro.beat % 4 === 0, metro.nextTime);
          metro.beat++;
          metro.nextTime += step;
        }
      }, 25);
    }
  }

  /* ============================================================
     SETTINGS / UI WIRING
     ============================================================ */
  function applySettings() {
    document.body.dataset.theme = state.theme;
    document.body.dataset.level = state.level;
    document.body.classList.toggle("keyboard-zoom", state.kbWidth === "zoom");
    audio.setVolume(state.volume);
    audio.setReverb(state.reverb);
    const oct = (state.octaveShift > 0 ? "+" : "") + state.octaveShift;
    $("octave-value").textContent = oct;
    $("chip-octave").textContent = "Octave: " + oct;

    const setVal = (id, v) => { const el = $(id); if (el) el.value = String(v); };
    const setChecked = (id, v) => { const el = $(id); if (el) el.checked = v; };
    setVal("instrument", state.instrument); setVal("set-instrument", state.instrument);
    setVal("volume", Math.round(state.volume * 100)); setVal("set-volume", Math.round(state.volume * 100));
    setVal("reverb", Math.round(state.reverb * 100)); setVal("set-reverb", Math.round(state.reverb * 100));
    setVal("theme", state.theme); setVal("set-theme", state.theme);
    setVal("set-release", Math.round(state.releaseMul * 100));
    $("set-volume-val").textContent = Math.round(state.volume * 100) + "%";
    $("set-reverb-val").textContent = Math.round(state.reverb * 100) + "%";
    $("set-release-val").textContent = Math.round(state.releaseMul * 100) + "%";
    setChecked("show-names", state.showNames); setChecked("set-names", state.showNames);
    setChecked("show-letters", state.showLetters); setChecked("set-letters", state.showLetters);
    setVal("level-select", state.level);
    setVal("kb-width", state.kbWidth);
    const chordBtn = $("chord-btn");
    if (chordBtn) {
      chordBtn.classList.toggle("on", state.chordMode);
      chordBtn.textContent = state.chordMode ? "On" : "Off";
      if (typeof chordBtn.setAttribute === "function") chordBtn.setAttribute("aria-pressed", state.chordMode ? "true" : "false");
    }
    refreshLabels();
    renderKeymap();
  }

  function shiftOctave(delta) {
    releaseAll();
    state.octaveShift = Math.max(-3, Math.min(3, state.octaveShift + delta));
    refreshLabels();
    saveSettings();
    applySettings();
  }

  function renderKeymap() {
    const grid = $("keymap-grid");
    if (!grid) return;
    grid.innerHTML = "";
    const rev = reverseMap();
    Object.keys(rev).map(Number).sort((a, b) => a - b).forEach((offset) => {
      const item = document.createElement("div");
      item.className = "keymap-item";
      item.dataset.offset = String(offset);
      const lbl = document.createElement("span");
      lbl.textContent = noteName(60 + offset);
      const key = document.createElement("b");
      key.textContent = rev[offset].toUpperCase();
      item.append(lbl, key);
      item.addEventListener("click", () => {
        state.remapTarget = 60 + offset;
        document.querySelectorAll(".keymap-item").forEach((el) => el.classList.remove("selected"));
        item.classList.add("selected");
        $("remap-status").textContent = `Now press a new key for ${noteName(state.remapTarget)}…`;
      });
      grid.appendChild(item);
    });
  }

  function assignRemap(key) {
    if (state.remapTarget === null) return;
    const offset = state.remapTarget - 60;
    for (const [k, v] of Object.entries(state.keyMap)) if (k === key || v === offset) delete state.keyMap[k];
    state.keyMap[key] = offset;
    state.remapTarget = null;
    $("remap-status").textContent = `Assigned “${key.toUpperCase()}” — done. Click another note to remap more.`;
    showToast(`Key ${key.toUpperCase()} → ${noteName(60 + offset)}`);
    refreshLabels();
    renderKeymap();
    saveSettings();
  }

  let toastTimer = null;
  function showToast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function openOverlay(id) { $(id).classList.remove("hidden"); }
  function closeOverlay(id) { $(id).classList.add("hidden"); }

  /* ---------------- event wiring ---------------- */
  function wire() {
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    wireYouTube();

    // mode tabs
    document.querySelectorAll(".mode-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".mode-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        state.mode = tab.dataset.mode;
        $("panel-free").classList.toggle("hidden", state.mode !== "free");
        $("panel-learn").classList.toggle("hidden", state.mode !== "learn");
        stopLearningDemos();
        if (state.mode === "learn") {
          stopPlayback();
          // Learning targets are written at their real pitches (C4 etc.), so the
          // keyboard must be at octave 0 or the target can never be matched.
          if (state.octaveShift !== 0) {
            state.octaveShift = 0;
            applySettings();
            saveSettings();
            showToast("Octave reset to 0 for learning");
          }
          const sub = document.querySelector(".learn-tab.active")?.dataset.learn;
          if (sub === "notes" && practiceState.midi === null) newPracticeNote();
        }
      });
    });

    // learn tabs
    document.querySelectorAll(".learn-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".learn-tab").forEach((t) => {
          t.classList.remove("active");
          if (typeof t.setAttribute === "function") t.setAttribute("aria-selected", "false");
        });
        tab.classList.add("active");
        if (typeof tab.setAttribute === "function") tab.setAttribute("aria-selected", "true");
        ["songs", "notes", "scales", "watch"].forEach((name) => {
          $("learn-" + name).classList.toggle("hidden", tab.dataset.learn !== name);
        });
        stopLearningDemos();
        if (tab.dataset.learn === "notes" && practiceState.midi === null) newPracticeNote();
      });
    });

    $("level-select").addEventListener("change", (e) => {
      state.level = e.target.value;
      document.body.dataset.level = state.level;
      saveSettings();
      showToast(state.level === "beginner" ? "Beginner mode: focus on the basics" : "Level: " + state.level);
    });
    $("kb-width").addEventListener("change", (e) => {
      state.kbWidth = e.target.value;
      document.body.classList.toggle("keyboard-zoom", state.kbWidth === "zoom");
      saveSettings();
    });

    // free controls
    $("instrument").addEventListener("change", (e) => {
      state.instrument = e.target.value;
      $("set-instrument").value = e.target.value;
      audio.stopAll();
      saveSettings();
    });
    $("set-instrument").addEventListener("change", (e) => {
      state.instrument = e.target.value;
      $("instrument").value = e.target.value;
      audio.stopAll();
      saveSettings();
    });
    $("oct-down").addEventListener("click", () => shiftOctave(-1));
    $("oct-up").addEventListener("click", () => shiftOctave(1));
    $("sustain-btn").addEventListener("click", () => setSustain(!state.sustain));
    $("chord-btn").addEventListener("click", (e) => {
      state.chordMode = !state.chordMode;
      e.currentTarget.classList.toggle("on", state.chordMode);
      e.currentTarget.textContent = state.chordMode ? "On" : "Off";
      if (typeof e.currentTarget.setAttribute === "function") e.currentTarget.setAttribute("aria-pressed", state.chordMode ? "true" : "false");
      saveSettings();
      showToast(state.chordMode ? "One-finger chords on — press any white key" : "One-finger chords off");
    });
    $("rec-btn").addEventListener("click", toggleRecording);
    $("rec-midi").addEventListener("click", exportMidi);
    $("rec-stop").addEventListener("click", () => {
      if (recorder.recording) toggleRecording();
      stopPlayback();
    });
    $("rec-play").addEventListener("click", playRecording);
    $("metro-btn").addEventListener("click", toggleMetronome);
    $("metro-bpm").addEventListener("change", () => {
      if (metro.on) { toggleMetronome(); toggleMetronome(); }
    });

    // song controls
    $("song-start").addEventListener("click", startSong);
    $("song-demo").addEventListener("click", demoSong);
    $("song-virtual").addEventListener("click", startVirtualPerformance);
    $("song-playalong").addEventListener("click", startPlayAlong);
    $("song-stop").addEventListener("click", () => {
      stopLearningDemos();
      resetSong();
      showToast("Stopped");
    });
    const updateTempoLabel = () => {
      const names = ["Very slow", "Slow", "Medium", "Fast", "Very fast"];
      $("song-tempo-label").textContent = names[Number($("song-speed").value) - 1] || "Medium";
    };
    $("song-speed").addEventListener("input", updateTempoLabel);
    updateTempoLabel();
    $("song-reset").addEventListener("click", () => { virt.stop(); resetSong(); });
    $("song-hint").addEventListener("click", () => {
      if (!songState.active) { showToast("Press Start learning first"); return; }
      const midi = songState.steps[songState.index].midi;
      setTarget(midi);
      playHint(midi, 0.5);
      $("song-count").textContent = "Hint: " + noteName(midi) + " — play it!";
      $("song-count").className = "target-sub";
    });
    $("song-select").addEventListener("change", () => { resetSong(); stopLearningDemos(); });

    // practice controls
    $("practice-mode").addEventListener("change", (e) => {
      practiceState.mode = e.target.value;
      newPracticeNote();
    });
    $("practice-range").addEventListener("change", (e) => {
      practiceState.range = e.target.value.split(",").map(Number);
      newPracticeNote();
    });
    $("practice-new").addEventListener("click", newPracticeNote);
    $("practice-repeat").addEventListener("click", () => {
      if (practiceState.midi === null) return;
      playHint(practiceState.midi, 0.7);
    });
    $("practice-reset").addEventListener("click", resetPractice);

    // scale controls
    $("scale-start").addEventListener("click", startScale);
    $("scale-demo").addEventListener("click", demoScale);
    $("scale-root").addEventListener("change", () => { scaleState.active = false; setTarget(null); });
    $("scale-type").addEventListener("change", () => { scaleState.active = false; setTarget(null); });

    // volume / reverb / theme / labels (quick bar)
    $("volume").addEventListener("input", (e) => {
      const v = Number(e.target.value) / 100;
      audio.setVolume(v);
      $("set-volume").value = e.target.value;
      $("set-volume-val").textContent = e.target.value + "%";
      saveSettings();
    });
    $("reverb").addEventListener("input", (e) => {
      const v = Number(e.target.value) / 100;
      audio.setReverb(v);
      $("set-reverb").value = e.target.value;
      $("set-reverb-val").textContent = e.target.value + "%";
      saveSettings();
    });
    $("theme").addEventListener("change", (e) => {
      state.theme = e.target.value;
      $("set-theme").value = e.target.value;
      document.body.dataset.theme = state.theme;
      saveSettings();
    });
    $("show-names").addEventListener("change", (e) => {
      state.showNames = e.target.checked;
      $("set-names").checked = e.target.checked;
      refreshLabels(); saveSettings();
    });
    $("show-letters").addEventListener("change", (e) => {
      state.showLetters = e.target.checked;
      $("set-letters").checked = e.target.checked;
      refreshLabels(); saveSettings();
    });

    // settings drawer
    $("btn-settings").addEventListener("click", () => { renderKeymap(); openOverlay("settings-overlay"); });
    $("settings-close").addEventListener("click", () => { state.remapTarget = null; closeOverlay("settings-overlay"); });
    $("settings-overlay").addEventListener("click", (e) => {
      if (e.target === $("settings-overlay")) { state.remapTarget = null; closeOverlay("settings-overlay"); }
    });
    $("set-volume").addEventListener("input", (e) => {
      const v = Number(e.target.value) / 100;
      audio.setVolume(v);
      $("volume").value = e.target.value;
      $("set-volume-val").textContent = e.target.value + "%";
      saveSettings();
    });
    $("set-reverb").addEventListener("input", (e) => {
      const v = Number(e.target.value) / 100;
      audio.setReverb(v);
      $("reverb").value = e.target.value;
      $("set-reverb-val").textContent = e.target.value + "%";
      saveSettings();
    });
    $("set-release").addEventListener("input", (e) => {
      state.releaseMul = Number(e.target.value) / 100;
      $("set-release-val").textContent = e.target.value + "%";
      saveSettings();
    });
    $("set-theme").addEventListener("change", (e) => {
      state.theme = e.target.value;
      $("theme").value = e.target.value;
      document.body.dataset.theme = state.theme;
      saveSettings();
    });
    $("set-names").addEventListener("change", (e) => {
      state.showNames = e.target.checked; $("show-names").checked = e.target.checked;
      refreshLabels(); saveSettings();
    });
    $("set-letters").addEventListener("change", (e) => {
      state.showLetters = e.target.checked; $("show-letters").checked = e.target.checked;
      refreshLabels(); saveSettings();
    });
    $("remap-reset").addEventListener("click", () => {
      state.keyMap = { ...DEFAULT_KEYMAP };
      state.remapTarget = null;
      $("remap-status").textContent = "Default layout restored.";
      renderKeymap(); refreshLabels(); saveSettings();
      showToast("Default keyboard layout restored");
    });

    // help
    $("btn-help").addEventListener("click", () => openOverlay("help-overlay"));
    $("help-close").addEventListener("click", () => closeOverlay("help-overlay"));
    $("help-overlay").addEventListener("click", (e) => {
      if (e.target === $("help-overlay")) closeOverlay("help-overlay");
    });

    // global escape
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (state.remapTarget !== null) {
        state.remapTarget = null;
        $("remap-status").textContent = "Remap cancelled.";
        document.querySelectorAll(".keymap-item").forEach((el) => el.classList.remove("selected"));
        return;
      }
      closeOverlay("settings-overlay");
      closeOverlay("help-overlay");
    });
  }

  /* ============================================================
     INIT
     ============================================================ */
  function init() {
    loadSettings();
    buildKeyboard();
    wire();
    applySettings();
    resetStatus();
    // Offline-ready PWA (secure contexts only; silently skipped elsewhere).
    try {
      if (typeof navigator !== "undefined" && "serviceWorker" in navigator && typeof window !== "undefined" && window.isSecureContext) {
        navigator.serviceWorker.register("sw.js").catch(() => {});
      }
    } catch (_) { /* offline support is a bonus, never a blocker */ }
    practiceState.range = [60, 84];
    $("practice-range").value = "60,84";
  }

  init();
})();
