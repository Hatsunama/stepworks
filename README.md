# Stepworks

Stepworks is a browser arcade for floor and wall surfaces where your body, pointer, or room camera can drive the games. Browse the library, pick a title, and play full-screen on the canvas.

## Setup

```bash
npm install
npm run dev
```

The dev server listens on port **4783** (see `vite.config.ts`).

## Controls

- **Pointer / touch** — press and drag on the canvas; moving the mouse with buttons up still feeds motion so you can play without clicking.
- **Camera** — optional room capture turns your space into the controller. After you confirm, hold still for about a second while the baseline is recorded. Some games expect you to stay still at certain moments; that is part of the design, not a bug.

## Library

The home page lists every game in the catalog. Use **Search the dish** to filter by title or blurb. Toggle **Surface** (floor, wall, table) and **Group** (mechanics, slime, originals) to narrow the set. Themed reskins in a commercial floor catalog are the same rules in a different costume.