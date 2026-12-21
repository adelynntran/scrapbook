# Phase 1 plan

Proposed by ARCHER and approved by Adelynn on 2026-12-21. BRIEF.md is Adelynn's own brief. Where the two differ, this
file wins, because it is newer.

## Decided since the brief
- "Canadarm That Learns" is the same project as Understudy: https://github.com/adelynntran/understudy. Show one card,
  titled Understudy, marked in progress. Its README has the accurate status.
- The arm's name is Percy, after Perseverance. The arm itself is Phase 2: do not build it now.

## Defaults
- Palette A (cream, sea grey, black, deep red), every colour in design tokens.
- React, TypeScript, Vite. Do not touch `~/personal-website`.
- Dragging is a small custom Pointer Events module, no drag library. Mouse, arm and hand will later share one set of
  grab, move and release functions.
- Phones: hold a scrap briefly to lift it, so normal swipes still scroll.
- Page turns: a quick slide, removed under reduced motion. No 3D page flip.
- A bookmark ribbon with Resume, Projects and Contact is visible on every page and can never be moved or covered.

## Spreads
| Spread | Left page | Right page |
|---|---|---|
| Cover | Torn-paper window with a photo | Name, one-line intro, resume and projects links, "psst, things move" note |
| About | Cutout photo, five language stamps | Short bio, Shopify and RBC as small ticket stubs |
| Projects | Curi as focal point, Understudy in progress | Planfinity and Converge |

## Files
    src/content/      scraps.ts, projects.ts, profile.ts
    src/scrapbook/    Notebook, Spread, Scrap, Ribbon
    src/interaction/  grab.ts, usePointerDrag.ts, useKeyboardMove.ts
    src/styles/       tokens.css
    public/           textures/, photos/, social-preview.png
    tests/            desktop, phone, keyboard, reduced motion

## Not answered yet: use visible placeholders
- Public email: `[TODO: public email]`.
- Resume: `[TODO: web resume without phone number]`. Never copy a resume PDF into this project: the current ones contain
  Adelynn's phone number.
- Photos, project screenshots, roles and links. Only Planfinity's repo is known: https://github.com/adelynntran/Planfinity
- Research wording: the brief says emotion recognition in conversation, the resume says multimodal sentiment analysis.
- Whether to feature SmartCane.

## Assets
- Placeholders until Adelynn supplies textures. Do not reuse itergo's textures or font: no licence was found.
- Fonts: open licence only, self-hosted, with the licence recorded.
