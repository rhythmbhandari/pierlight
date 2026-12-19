---
title: Following the light
description: Keep page elements in step with the light's blink and position.
---

The light reports its brightness and where it is, every frame:

```ts
scene.on("light", ({ level, x, y }) => {
  button.style.translate = `${x}px ${y}px`;
});
```

`x` and `y` are CSS pixels from the canvas's top left. `level` is about 0.14 to 1 through a blink, a little more when `boost` is up.

## Without JavaScript

The canvas's parent gets `--pierlight-level` each frame (the `<pier-light>` element gets it itself), so CSS can breathe with the light:

```css
.seal {
  opacity: calc(0.4 + var(--pierlight-level, 1) * 0.6);
}
```

It is written only when the value moves, and can be turned off with `cssVariable: false`.

## Making the light clickable

The canvas never takes pointer events. Put a real button where the light is and let it brighten on hover:

```ts
scene.on("light", ({ x, y }) => (button.style.translate = `${x}px ${y}px`));
button.addEventListener("pointerenter", () =>
  scene.set({ light: { boost: 1 } }, { duration: 400 }),
);
button.addEventListener("pointerleave", () =>
  scene.set({ light: { boost: 0 } }, { duration: 600 }),
);
```
