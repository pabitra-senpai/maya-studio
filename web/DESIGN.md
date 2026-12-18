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
  scripts. The document is always `lang="en"`; the interface is English-only.
- The interface is fully English: speech-language options show the **English
  name with its code beneath**, Bengali first, and all sample phrases are
  English. Cloned voices show the voice name with its profile as secondary
  text; the voice list adds a search field.
- The one reusable `Select` component renders a desktop popover (flipping
  upward when short on space) and a mobile bottom sheet with a dimmed backdrop,
  safe-area padding and internal scrolling. It uses a portal so no parent
  `overflow` can clip it, and supports listbox ARIA, arrow keys, Enter, Escape,
  type-to-search and focus return.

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
elements.

No headless browser could be installed in this Termux environment (only the
Android Python/Node toolchain is available; Chromium binaries require glibc), so
verification was done by reasoning through the CSS at each required width:

| Width | Layout review |
|---|---|
| 320 px | One column; header now holds only the logo + theme button; `clamp()` title bottoms out at 2.8 rem; `min-w-0` on controls; 16 px shell padding. `Select` uses the mobile bottom sheet at ≤639 px. |
| 375 / 414 px | Same one-column flow; sample chips and transport controls wrap; `Select` sheet uses `max-height: 70svh`, internal scrolling, `pb=max(1rem, env(safe-area-inset-bottom))` and 44 px option rows, portalled to `body`. |
| 768 px | Two-column control grid inside the composer (`sm:`); panels stay full width; desktop `Select` popover anchors to the trigger and flips up if <300 px below. |
| 1024 px | `lg:` console + player split (`1fr / 320–420px`) and clone + history split; grid children use `minmax(0,…)`. |
| 1440 / 1920 px | Shell capped at 1320 px and centred; fluid title caps at 7 rem; popover width clamped to viewport, no stretching or overflow. |

Landscape phones and split-screen keep everything in the single-column flow
because the two-column rules only apply at `lg`. `overflow-x: hidden` on `body`
is a final guard, not a substitute for the above.

## Engineering trade-offs

- **Streaming:** two modes. The default assembles raw s16le PCM into a canonical
  WAV and plays it in an `<audio>` element (full seek, speed and download).
  "Streamed generation" instead feeds each arriving chunk into a `StreamPlayer`
  that schedules `AudioBufferSourceNode`s on an `AudioContext` for genuine
  low-latency playback with pause/resume, speed and cancel; seeking is disabled
  during live playback, and the assembled WAV is still available for download
  and history once the stream ends.
- **Full model controls:** the console exposes the documented per-call sampling
  knobs (seed, temperature, top-k, repetition penalty), a normalizer preview,
  voice training-language coverage with a cross-lingual warning, and best-effort
  expressive tags. The backend also offers the OpenAI speech shape and a
  WebSocket context/cancel protocol for external adapters.
- **Cloning uploads** are converted to WAV in the browser (Web Audio decode +
  16-bit encode) so the backend never has to handle webm/opus containers.
- **History** stores metadata and small audio data URLs when quota allows; if
  `localStorage` throws or fills up, it retries with metadata only and never
  breaks the session.
- All network access lives in `lib/api.ts`; components never call `fetch`.
- `MOCK=1` on the backend is surfaced as a persistent amber warning everywhere.
