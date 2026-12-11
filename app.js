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
        if (this.ctx.state === "suspended") this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { showToast("Audio is not supported in this browser"); return; }
      // Ask the browser for its smallest possible audio buffer.
      this.ctx = new AC({ latencyHint: "interactive" });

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
    if (audioUnlocked) return;
    audioUnlocked = true;
    audio.init();
    const chip = $("chip-latency");
    if (chip) {
      const ms = Math.round((audio.ctx && audio.ctx.baseLatency ? audio.ctx.baseLatency : 0) * 1000);
      chip.textContent = "⚡ " + (ms ? ms + "ms audio" : "Audio ready");
    }
  }
  document.addEventListener("pointerdown", unlockAudio, true);
  document.addEventListener("touchstart", unlockAudio, true);
  document.addEventListener("keydown", unlockAudio, true);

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
      group.style.flexBasis = (whiteCount * 40) + "px";

      let whiteIndex = 0;
      for (let n = groupStart; n <= groupEnd; n++) {
        const pc = ((n % 12) + 12) % 12;
        const black = isBlack(n);
        const el = document.createElement("div");
        el.className = "key " + (black ? "black" : "white");
        el.dataset.midi = String(n);
        el.title = noteName(n);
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

  const visualizer = {
    canvas: null, ctx: null, notes: [], impacts: [], started: false, fallSec: 1.5,

    init() {
      if (this.started) return;
      const c = $("falling-notes");
      if (!c || typeof c.getContext !== "function") return;
      this.canvas = c;
      this.ctx = c.getContext("2d");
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

  function onKeyDown(e) {
    const pressedKey = e.key.toLowerCase();
    markKeyDetected(pressedKey);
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
    const key = e.key.toLowerCase();
    if (key === " ") { setSustain(false); return; }
    release("kb:" + key);
  }

  function setSustain(on) {
    state.sustain = on;
    audio.setSustain(on);
    const btn = $("sustain-btn");
    btn.classList.toggle("on", on);
    btn.innerHTML = on ? 'On <kbd>Space</kbd>' : 'Off <kbd>Space</kbd>';
  }

  /* ---------------- pointer / touch ---------------- */
  let pointerMidi = null;
  let pointerActive = false;

  kb.addEventListener("pointerdown", (e) => {
    const el = e.target.closest(".key");
    if (!el) return;
    audio.init();
    if (document.activeElement && IGNORE_TAGS.includes(document.activeElement.tagName)) {
      document.activeElement.blur();
    }
    pointerActive = true;
    pointerMidi = Number(el.dataset.midi);
    try { kb.setPointerCapture(e.pointerId); } catch (_) {}
    press("pointer", pointerMidi);
  });

  kb.addEventListener("pointermove", (e) => {
    if (!pointerActive) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const key = el && el.closest ? el.closest(".key") : null;
    const midi = key ? Number(key.dataset.midi) : null;
    if (midi !== pointerMidi) {
      release("pointer");
      pointerMidi = midi;
      if (midi !== null) press("pointer", midi);
    }
  });

  function endPointer() {
    if (!pointerActive) return;
    pointerActive = false;
    release("pointer");
    pointerMidi = null;
  }
  window.addEventListener("pointerup", endPointer);
  window.addEventListener("pointercancel", endPointer);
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
    $("song-progress").style.width = (songState.index / songState.steps.length * 100) + "%";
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
        $("song-progress").style.width = "100%";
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
    $("song-progress").style.width = "0%";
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
    $("song-progress").style.width = "0%";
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
      setTimeout(() => { audio.noteOn(practiceState.midi); setTimeout(() => audio.noteOff(practiceState.midi), 700); }, 180);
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
    $("scale-progress").style.width = (scaleState.index / scaleState.notes.length * 100) + "%";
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
        $("scale-progress").style.width = "100%";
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
    $("virtual-banner").classList.add("hidden");
  }

  function handleLearnInput(midi) {
    if (state.mode !== "learn") return;
    const sub = document.querySelector(".learn-tab.active")?.dataset.learn;
    if (sub === "songs") handleSongInput(midi);
    else if (sub === "notes") handlePracticeInput(midi);
    else if (sub === "scales") handleScaleInput(midi);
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
              $("scale-progress").style.width = ((ev.stepIndex + 1) / count * 100) + "%";
              [...$("scale-strip").children].forEach((c, i) => c.classList.toggle("current", i === ev.stepIndex));
            } else {
              $("song-count").textContent = "Note " + (ev.stepIndex + 1) + " of " + count;
              $("song-count").className = "target-sub";
              $("song-progress").style.width = ((ev.stepIndex + 1) / count * 100) + "%";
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
    $("song-progress").style.width = "0%";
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
      note.dur = Math.max(80, performance.now() - recorder.start - note.t);
      recorder.open.delete(midi);
    }
  }

  function updateRecStatus() {
    $("rec-status").textContent = recorder.notes.length + " notes";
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
      recorder.recording = false;
      $("rec-btn").classList.remove("on");
      $("rec-btn").textContent = "● Record";
      $("rec-stop").disabled = true;
      $("rec-play").disabled = recorder.notes.length === 0;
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
    if (metro.timer) { clearInterval(metro.timer); metro.timer = null; }
    if (metro.on) {
      metro.beat = 0;
      metro.nextTime = audio.ctx.currentTime + 0.05;
      // Look-ahead scheduling: queue clicks on the audio clock so the beat
      // never jitters with JavaScript timer delays.
      metro.timer = setInterval(() => {
        if (!audio.ctx) return;
        const bpm = Math.max(40, Math.min(220, Number($("metro-bpm").value) || 90));
        const step = 60 / bpm;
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
        document.querySelectorAll(".learn-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        ["songs", "notes", "scales"].forEach((name) => {
          $("learn-" + name).classList.toggle("hidden", tab.dataset.learn !== name);
        });
        stopLearningDemos();
        if (tab.dataset.learn === "notes" && practiceState.midi === null) newPracticeNote();
      });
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
    $("rec-btn").addEventListener("click", toggleRecording);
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
      audio.noteOn(midi);
      setTimeout(() => audio.noteOff(midi), 450);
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
      audio.noteOn(practiceState.midi);
      setTimeout(() => audio.noteOff(practiceState.midi), 700);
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
    practiceState.range = [60, 84];
    $("practice-range").value = "60,84";
  }

  init();
})();
