# The Soft Abyss — Design System

> A digital sanctuary of cozy cosmic experiences.  
> Gentle dread + quiet comfort. Neurodivergent-first. Low stimulation by default.

This DESIGN.md is the single source of truth for visual language, interaction principles, and voice. Every generated screen, component, and artifact must obey it.

---

## 1. Brand Essence

**Name:** The Soft Abyss  
**One-liner:** Where gentle dread and quiet comfort coexist.  
**Feeling:** Intimate, atmospheric, literary, slightly otherworldly, calm.  
**Never:** Loud, neon, corporate SaaS, high-stimulation, jump-scare horror, aggressive marketing, generic AI purple-gradient.

**Audience:** Neurodivergent people, fans of soft horror / atmospheric media (Hill House, Archive 81, Nightmare Before Christmas, Severance, Dark), listeners of LoFi / synthwave / metal / punk, leftist-adjacent / non-manosphere spaces.

---

## 2. Color Tokens

### Core Palette (Dark Theme Primary)
```css
--bg-deep:        #0c0c0f;   /* near-black with cool undertone — primary background */
--bg-elevated:    #141418;   /* slightly lifted surfaces, cards, panels */
--bg-soft:        #1a1a20;   /* secondary surfaces, hover states */

--text-primary:   #e8e4df;   /* warm cream / off-white — main readable text */
--text-secondary: #9a9590;   /* muted warm gray — secondary, captions, meta */
--text-tertiary:  #87827d;   /* low-emphasis labels, placeholders — holds 4.5:1 on every surface */

--accent-violet:  #8b7aa8;   /* soft muted violet — primary accent, links, focus */
--accent-gold:    #c9a66b;   /* soft warm gold / amber — literary highlights, special moments */
--accent-indigo:  #5c6b8a;   /* deeper muted indigo — secondary accent */

--border-subtle:  #2a2833;   /* very low-contrast rules and dividers */
--border-soft:    #3d3a4a;   /* slightly more visible borders */

--success:        #7a9e7e;   /* muted green if ever needed */
--warning:        #c9a66b;   /* reuse gold */
--danger:         #a87a7a;   /* muted rose — use sparingly */
```

### Usage Rules
- Background is always deep dark. Never pure black, never light mode as default.
- Text contrast must remain excellent (cream on near-black).
- Gold is reserved for literary moments, special labels, and gentle emphasis — never for primary buttons.
- Violet is the interactive accent (links, focus rings, active states).
- The Comfort panel (`prototypes/sanctuary.js`) provides lower stimulation, stillness, larger text, and volume on every page.

---

## 3. Typography

### Font Stack
- **UI / Interface:** Clean modern geometric or neo-grotesque sans (e.g. Inter, Geist, or system-ui with careful tracking). Prefer slightly condensed for density control.
- **Literary / Experience body:** Distinctive but highly readable serif with good screen rendering (e.g. Literata, Source Serif, or similar). Warm, book-like.

### Type Scale (approximate)
```
Display / Hero:     2.5–3.5rem, serif or light sans, generous tracking
Section titles:     1.5–1.75rem, sans or serif depending on context
Body:               1–1.125rem, 1.6–1.75 line-height
Small / Meta:       0.8125–0.875rem
```

### Rules
- Literary passages use the serif at comfortable reading sizes with generous line-height.
- Interface chrome stays in the sans.
- Never use pure black text. Always the warm cream.
- Avoid overly decorative display fonts that reduce legibility.

---

## 4. Spacing & Layout

- Base unit: 4px or 8px scale.
- Generous but intimate: more breathing room than typical SaaS, less sparse than pure art sites.
- Max content width for reading: ~65–70ch for literary text.
- Cards and panels have soft internal padding (20–32px).
- Vertical rhythm is calm — avoid tight stacking of dense content.

### Grid
- Flexible, content-first. Prefer single-column or gentle two-column for experiences.
- Navigation is minimal and quiet.

---

## 5. Motion & Interaction

- **Default:** Slow, deliberate, almost ceremonial fades and reveals (300–600ms, ease-out).
- **Respect `prefers-reduced-motion`:** Provide complete, non-broken reduced-motion paths. Motion is enhancement, never required for understanding.
- No sudden movements, no aggressive parallax, no jump-scare transitions.
- Hover states are subtle (opacity, soft glow, or gentle scale 1.01–1.02).
- Focus rings use the violet accent and are clearly visible.

---

## 6. Sound Principles (Critical)

- Audio is always user-initiated. Never autoplay.
- Clear, persistent mute control.
- Volume preference remembered in localStorage.
- Rooms sit at a similar, soft loudness, so moving between them never brings a jump in volume.
- All sound is generated in the browser by `prototypes/sanctuary-sound.js`; there are no audio files. Every musical layer is tuned to a low E (41.2 Hz) and follows the same chords, so any combination agrees.
- A scene is a set of layer levels, such as `{ rain: 0.4, piano: 0.3 }`. Scenes follow the story and cross-fade over a few seconds.
- Say in words what can be heard, for anyone reading rather than listening.
- “Lower stimulation” also softens the high end of the sound.
- Mixing is intentional and professional even with a small stem set.
- The Ambient Sanctuary Mixer is a first-class citizen of the design system — its UI must feel as calm and crafted as the rest of the site.

---

## 7. Component Principles

- Buttons: Soft, low-contrast by default. Primary actions use violet. Destructive is rare and muted.
- Cards / Panels: Elevated background, subtle border or soft shadow, generous padding.
- Inputs: Minimal, calm borders, excellent focus states.
- Navigation: Extremely restrained. The experience content is the hero.
- Empty / Loading states: Must maintain atmosphere. Never show raw spinners or broken layouts.
- Session length labels on experiences (e.g. “~7 min”, “Exploratory”).

---

## 8. Voice & Microcopy

- Tone: Quiet, precise, slightly literary, never corporate or hype.
- Short sentences preferred.
- Avoid: “Unlock”, “Premium”, “Limited time”, countdown language, aggressive CTAs.
- Support language: “Fuel the Archive”, “Keep the lights low”, “Support the sanctuary”.
- Error / empty states stay in character and calm.

---

### The story
- E. is a retired piano tuner, eighty-one, dry and practical. For forty years she lived beside something very large that hums a low E. She has moved in with her sister Nell by the sea. She is well.
- The heart of it: she once thought the sound meant something was wrong with her, and it did not.
- The large thing is never named, seen, or explained, and it is never a threat. It is shy, and it likes the chickadee.
- E. speaks in plain, specific, slightly funny sentences about ordinary objects. Strangeness is stated once, flatly, and left alone.
- Show the feeling through a thing or an action. Do not tell visitors that they are safe or calm.

---

## 9. Accessibility & Neurodivergent Considerations

- High contrast cream-on-dark by default.
- Full keyboard navigation and visible focus.
- Reduced-motion support is mandatory.
- Session lengths and sensory notes labeled where relevant.
- Predictable interaction patterns.
- No auto-playing audio or video.
- Calm defaults; richer atmosphere is opt-in.

---

## 10. Page-Level Intent

- **Homepage:** Immediate atmospheric entry. Soft ambient invitation (muted by default). Clear but quiet paths into Experiences and the Mixer.
- **Experiences:** Focused, full-bleed or carefully framed, minimal chrome while inside.
- **Mixer:** Beautiful, controllable, shareable state via URL. Feels like a tool worth returning to.
- **Gallery / Library:** Calm browsing, excellent filtering if present, no visual noise.
- **About / Support:** Continuous with the rest of the world — never a sales page.

---

## 11. Technical Notes for Implementation

- Primary stack target: Next.js (App Router) + Tailwind + CSS variables for tokens.
- Prefer CSS variables over hard-coded values so the system remains portable.
- Dark theme is the only default. Light mode is not required for MVP.
- Open Graph images should be dark, atmospheric, and on-brand.

---

**End of Design System**  
All future screens, components, and generated artifacts must remain faithful to this document.
