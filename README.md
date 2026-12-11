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
