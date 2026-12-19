---
title: Keeping text readable
description: Keep the near rain off headings and other text.
---

```ts
createScene("#sky", { ...greenLight(), avoid: ["h1", ".subtitle"] });
```

The main and close rain thin out over every element in `avoid`, with a soft edge, so text never has streaks running through it. Far rain is faint and ignores them by default.

Each entry is an element, a selector, or settings:

```ts
avoid: [
  {
    element: ".card",
    padding: 24, // extra room around it, CSS px (default 16)
    radius: 32, // corner rounding (default 32)
    feather: 56, // how far the rain takes to come back (default 56)
    keep: 0.2, // how much rain stays inside, 0 to 1 (default 0)
  },
];
```

Positions are tracked with ResizeObserver and scroll events, so layout is read only when something moves. Up to eight zones are used.

On WebGL2 the zones are distance fields evaluated per pixel. On Canvas2D each streak is tested once at its middle, which is cheaper and very close.
