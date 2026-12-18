# Design notes — Maya Studio

## Concept: "the voice instrument"

This is deliberately **not** a purple-gradient AI template. Sound is the hero:
the whole page behaves like a studio console whose surface reacts to text and
playback. The large waveform in the hero breathes while a request is generating;
the player's waveform is a real peak profile of the generated audio, lights up
as it plays, and is directly seekable. Panels are named like pieces of hardware
(the console, the listening desk, recent takes).

## Type and language

- **Instrument Serif** for display (an editorial, characterful serif) paired
  with **DM Sans** for UI text.
- Indic scripts render through **Noto Serif Bengali** (display) and **Noto Sans
  Bengali / Devanagari / Tamil** (body), with system fallback for the remaining
  scripts. `[lang='bn']` swaps the display stack to Noto Serif Bengali.
- Language options are shown in their **native script**, Bengali first.
- A full Bengali/English UI toggle translates every string, including errors.

## Colour and texture

Two intentional themes defined as CSS variables in `src/styles/tokens.css`:
a warm near-black console with a single amber accent (`#ff7a45`), and a warm
paper light theme with a deeper sienna accent. A faint SVG grain layer over the
whole page adds tactility without hurting contrast. Accent is used sparingly —
for the active waveform, primary actions and key typography only.

## Motion

Framer Motion (`motion/react`) provides staggered entrances, spring buttons,
layout animations for history items, animated status dots and toasts, and the
breathing waveform. Every animation checks `useReducedMotion()` and the global
`prefers-reduced-motion` rule collapses durations.

## Responsive strategy

Mobile-first fluid type with `clamp()`, a single-column layout that becomes a
two-column console at `lg`, `min-w-0` on all grid children, `100dvh` heights,
`env(safe-area-inset-*)` padding, 44 px minimum touch targets and no fixed-width
elements. Verified by CSS review at 320/375/414/768/1024/1440/1920 px; no
horizontal overflow paths (body also sets `overflow-x: hidden` as a guard).

## Engineering trade-offs

- **Streaming:** the backend streams raw s16le PCM. The client assembles it into
  a canonical WAV and then plays it in one `<audio>` element. This keeps seek,
  speed control and download simple and correct across browsers. True low-latency
  playback would require a MediaSource WAV pipeline that most browsers cannot
  append to reliably; that is intentionally out of scope.
- **Cloning uploads** are converted to WAV in the browser (Web Audio decode +
  16-bit encode) so the backend never has to handle webm/opus containers.
- **History** stores metadata and small audio data URLs when quota allows; if
  `localStorage` throws or fills up, it retries with metadata only and never
  breaks the session.
- All network access lives in `lib/api.ts`; components never call `fetch`.
- `MOCK=1` on the backend is surfaced as a persistent amber warning everywhere.
