# The Soft Abyss

A digital sanctuary of cozy cosmic experiences — gentle dread and quiet comfort, neurodivergent-first, low stimulation by default.

## Brand contract
- [`DESIGN.md`](./DESIGN.md) — design system (tokens, type, motion, voice, anti-patterns)
- [`PROJECT_BRIEF.md`](./PROJECT_BRIEF.md) — vision, MVP pages, experiences, success criteria
- [`docs/HANDOFF.md`](./docs/HANDOFF.md) — Open Design generation handoff
- Project & income plans in the repo root

## Prototypes (Open Design)
High-fidelity interactive HTML, dark theme only:

| File | What |
|------|------|
| [`prototypes/soft-abyss-homepage.html`](./prototypes/soft-abyss-homepage.html) | Atmospheric homepage entry |
| [`prototypes/soft-abyss-experiences.html`](./prototypes/soft-abyss-experiences.html) | Experiences gallery (enter/return hub) |
| [`prototypes/soft-abyss-mixer.html`](./prototypes/soft-abyss-mixer.html) | Ambient Sanctuary Mixer |
| [`prototypes/soft-abyss-tape-07.html`](./prototypes/soft-abyss-tape-07.html) | Experience: Tape 07 — The Quiet Frequency |
| [`prototypes/soft-abyss-house-that-remembers.html`](./prototypes/soft-abyss-house-that-remembers.html) | Experience: The House That Remembers |
| [`prototypes/soft-abyss-letter-from-the-edge.html`](./prototypes/soft-abyss-letter-from-the-edge.html) | Experience: A Letter from the Edge |
| [`prototypes/soft-abyss-library.html`](./prototypes/soft-abyss-library.html) | Library: E.’s poem, five public-domain poems with a slow reader, soft-horror recommendations |

Every page loads `prototypes/sanctuary.css` and `prototypes/sanctuary.js` (comfort settings, small-screen menu, remembered progress), and every page with sound loads `prototypes/sanctuary-sound.js`, so keep the folder together.

The tape, the house, and the letter tell one story in that order. Finishing each one lights a window on the homepage and gives the visitor a part of the poem in the Library.

Open any file in a browser. Audio is always user-initiated.

## Publishing
```bash
node tools/publish.mjs --url https://your-site.example --support https://your-payment-link
```
Writes a ready-to-host copy to `dist/` (needs Node 18.3 or newer, nothing to install). Each page there is self-contained, so any single file can be shared on its own, and the homepage becomes `index.html`. Both options can be left out:

- `--url` adds link-preview images (from `prototypes/previews/`) and canonical addresses.
- `--support` adds a "Fuel the Archive" link beside the homepage's share button.

## Open Design
Project id: `the-soft-abyss`  
Design system: `user:the-soft-abyss-design-system` (in `~/.od`)
