# PianoLab 🎹

A complete, beginner-friendly virtual piano that runs entirely in your web browser.

## Low latency & accuracy

- The audio context is created with `latencyHint: "interactive"` on the **first
  tap/keypress**, so the first note is not delayed. The top bar shows the actual
  audio buffer latency once sound is ready.
- All music (virtual performances, melody demos, scale demos, recording playback)
  is scheduled on the **audio clock**, and the falling notes + key highlights are
  driven by one animation loop reading that same clock — so sound and picture
  cannot drift apart and browser timer throttling cannot add lag.
- The metronome uses a look-ahead scheduler on the audio clock for a steady beat.

## What's new in the visual upgrade

- Animated aurora background, glassy gradient hero header and glowing panels.
- **Falling-note visualizer** above the keyboard: notes rain down and land on the
  exact key, including during virtual performances.
- Keys glow and ripple when played; the target key shows a floating note bubble.
- Live equalizer in the header, animated buttons, and confetti when a song or
  scale is completed.
Play it with your computer keyboard or by clicking/tapping the keys. No installation,
no internet connection, and no audio files required — every sound is generated live.

## Run it

Just open `index.html` in any modern browser (Chrome, Firefox, Edge, Safari).

Or serve the folder locally:

```bash
cd /home/srikar/piano
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Free Play

- **Play notes:** `A W S E D F T G Y H U J K O L P ; ' [ ]` map to consecutive
  notes starting at C4. White keys are the letter row, black keys sit above them.
- **Click / drag:** click keys with the mouse, or slide across them for a glissando.
  Touch works too.
- **Sustain:** hold `Space` (like a piano pedal), or click the Sustain button.
- **Octave:** use the `−` / `+` buttons to reach lower or higher notes.
- **Instruments:** Acoustic Piano, Electric Piano, Warm Synth, Organ, Music Box,
  Plucked Strings.
- **Recorder:** record what you play, then play it back with the keys lighting up.
- **Metronome:** adjustable tempo in beats per minute.

## Learn

- **Songs:** Twinkle Twinkle, Mary Had a Little Lamb, Ode to Joy, Jingle Bells.
  - **Virtual performance:** select a song and press the button — the whole song
    plays itself (melody + chords + bass) with the piano keys lighting up, a live
    note display, progress bar and playhead. This is sample-accurate because notes
    are scheduled on the audio clock.
  - **Play along:** the virtual pianist plays the accompaniment while *you* play
    the glowing melody.
  - **Step by step / Melody only / Hint:** the original guided practice modes.
    Entering Learn resets the octave to 0 so the displayed notes always match the
    keyboard. Each target shows the exact key to press (e.g. “Press: A”) and an
    on-screen readout confirms “You played C4 ✓ / ✗”.
  - **Tempo** slider controls the speed of all song playback. **Stop** halts everything.
- **Note Practice:** read the note name and find it, or switch to "Listen and find
  it" to train your ear. Tracks score, streak and best streak, with three ranges.
- **Scales:** major, natural minor, pentatonic and chromatic scales in any root.
  Practice step by step or listen to the scale played up and down.
- **Watch & Play (YouTube):** paste any YouTube link (or type a song name and use
  **Search YouTube**), load the video, then turn on **Follow keys**. The piano
  lights up the exact key to press in time with the video, with a sync-offset
  slider (−2s…+5s), transpose and video-speed controls. The guide follows the
  built-in song chart — or a chart you create with **Tap-chart** (tap the piano
  key for each melody note while the video plays; saved per video, exportable/
  importable as JSON). Playback stays inside YouTube's own player; nothing is
  downloaded or hosted. If YouTube is unreachable or embedding is disabled, the
  offline piano is unaffected.
- **Levels:** 🌱 Beginner hides advanced tools (recorder, metronome, charting)
  for a calm start; 🌿 Intermediate and 🚀 Advanced unlock them. **One-finger
  chords** turn any white key into a full chord in Free Play.

## Landscape, tour & real-piano touches

- **Phone landscape (740×360 / 844×390):** a dedicated compact layout — the piano
  docks sticky at the bottom at a large size, chrome shrinks, notch safe-areas are
  respected, and very short screens (≤400px tall) drop the chord pads/quickbar for
  maximum key height. Rotate back and everything (mode, settings, progress) is kept.
- **Portrait phones:** the piano also docks at the bottom (keys default to the
  larger **zoom** size), the hero collapses away, and a dismissible tip suggests
  rotating. Target card + glowing keys are co-visible without hunting.
- **60-second tour 🧭:** first visit auto-opens a hands-on tour — find glowing
  C4 → climb C–D–E → feel sustain → meet the Learning Path. Wrong keys are gentle
  (“That was G4 — the glowing key is C4”), with a **Hear it** button. Replay anytime
  from the top-bar Tour button; done/skipped state persists.
- **Real piano cues:** C keys show their octave (**C4/C5**) so middle C is never a
  mystery; a red felt strip sits above the keys; a **mini treble staff** in the song
  card always shows the target/played note on real notation (ledger lines and ♯
  included), bridging symbol names to sheet music.
- **Chord pads:** six big one-finger pads (C F G Am Dm Em) above the keyboard —
  hold to hear the triad, keys light up; they bypass lesson state and never steal a
  pitch you're already holding.

## Mobile-first & low latency

- The piano **fits the phone screen** — all 37 keys visible, no sideways hunting
  (choose **Large keys (scroll)** in the bottom bar for bigger keys on small
  phones). Touch targets are ≥48px, inputs use 16px text so iOS won't zoom, and
  the layout respects notch/safe-area insets.
- **Multi-touch chords** work (one finger per note), and USB/Bluetooth keyboards
  map by *physical key position* (`e.code`), so AZERTY and other layouts keep
  working. Browser shortcuts (Ctrl/Cmd+Alt combos) are never hijacked.
- Audio is created with `latencyHint: "interactive"` on the first tap/key and is
  re-resumed automatically after calls, screen-lock or tab-hide (iOS/Android).
  The header badge shows the measured output latency in ms.
- All playback (virtual performances, demos, recording playback, YouTube guide)
  follows the **audio clock / video clock**, not loose timers, and the metronome
  uses a look-ahead scheduler with anti-burst resync.
- `prefers-reduced-motion` disables the falling-note/aurora/confetti motion.

## Architecture (rebuild)

```
Phone/Desktop browser                          Optional server
┌──────────────────────────────┐   background   ┌────────────────────┐
│ PianoLab PWA (static)        │  sync only →   │ Rust API (Axum)    │
│ • WebAudio synth + scheduler │  (XP events)   │ • /health          │
│ • Learning path + XP (local) │                │ • /api/lessons     │
│ • Chord trainer, YT guide    │  ←─────────    │ • /api/progress    │
│ • Recorder/MIDI, metronome   │   catalog      │ • /api/leaderboard │
└──────────────────────────────┘                └────────────────────┘
        audio never leaves the device
```

- **Learning path (Learn tab):** 21 lessons — 🌱 Beginner (7) → 🌿 Intermediate (7) →
  🚀 Advanced (7). Each lesson deep-links into the right tool with the right
  settings, detects completion from real success events, and awards XP
  (50/75/100). Completing 6 of 7 in a level auto-unlocks the next. Progress +
  a sync queue persist in `localStorage` (`pianolab.progress.v1`); corrupt data
  falls back to fresh state.
- **Chord trainer** 🎸: build major/minor triads by pitch class (any
  order/octave), guided I–IV–V–I and i–iv–V–i progressions + an all-triads exam.
- **Rust API (`api/`):** Axum/Tokio service — health, lesson catalog, idempotent
  progress upserts (first completion only awards XP), leaderboard. `cargo test`
  = 5 passing tests. It is **data-only**: it cannot lower audio latency (that is
  bounded by the device/browser), and the PWA works fully without it. Deploy it
  on Fly.io/Render/Railway/a VPS (see `api/README.md` + Dockerfile), then enter
  its address in **Settings → Cloud progress sync**. The frontend CSP allowlists
  `*.fly.dev`, `*.onrender.com`, `*.railway.app` and same-origin.

## Production / hosting

- **Installable & offline:** `manifest.webmanifest` + `sw.js` (stale-while-
  revalidate app shell). After the first load over HTTPS, PianoLab works with no
  connection. YouTube features still need internet, by design.
- **Live URLs:** Vercel https://piano-beta.vercel.app and GitHub Pages
  https://chavansrikar.github.io/pianolab/
- **One source of truth:** the project root deploys to Vercel. Run `./sync-site.sh`
  to mirror the same files into `site/` (GitHub repo `chavansrikar/pianolab`),
  then commit/push `site/`. `vercel.json` sets CSP (allowing only the YouTube
  player), `nosniff`, and cache rules.
- **Privacy:** no analytics, no tracking, no network calls in the piano itself.
  Settings and tapped YouTube charts live only in your browser's local storage.
- **Tests:** `node tests/harness.js` runs the simulated-DOM smoke suite
  (keyboard, touch unlock, learning sync, virtual performance, scale demo,
  recorder + playback, metronome, remapping, levels, piano-size modes, chords,
  YouTube input handling).

## Customize (⚙ Settings)

- Remap **any** keyboard key to **any** piano note.
- Change instrument, volume, reverb and note tail length.
- Four themes: Midnight, Daylight, Candy, Forest.
- Toggle note names and keyboard letters on the keys.
- Everything is saved automatically in your browser.

## Shortcuts

Press `?` via the **Shortcuts** button in the top bar for a quick guide.
`Escape` closes dialogs or cancels a key remap.

## Files

- `index.html` — page structure
- `styles.css` — themes, layout and piano rendering
- `app.js` — audio engine, input, learning modes, recorder and customization
