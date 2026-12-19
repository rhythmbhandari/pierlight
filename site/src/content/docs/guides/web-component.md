---
title: Web component
description: The pier-light element.
---

```html
<pier-light preset="green-light" avoid="h1" style="position: fixed; inset: 0"></pier-light>
<script type="module">
  import "pierlight/element";
</script>
```

Or with no build step at all:

```html
<script src="https://cdn.jsdelivr.net/npm/pierlight"></script>
```

## Attributes

| Attribute                                       |                                                                                  |
| ----------------------------------------------- | -------------------------------------------------------------------------------- |
| `preset`                                        | `green-light` (default), `drizzle`, `downpour` or `mist`                         |
| `seed`                                          | Same seed, same picture                                                          |
| `renderer`                                      | `webgl2` or `canvas2d`; automatic otherwise                                      |
| `motion`                                        | `auto` (default), `full` or `reduced`                                            |
| `alt`                                           | Describes the scene for screen readers; without it the scene is hidden from them |
| `avoid`                                         | A selector for elements the near rain keeps off                                  |
| `fps`, `idle-fps`, `quality`, `max-pixel-ratio` | As in the [scene settings](../../reference/scene/)                               |

Changing `fps`, `idle-fps`, `quality`, `max-pixel-ratio`, `motion` or `avoid` applies at once. Changing the others restarts the scene.

## Properties and events

```js
const el = document.querySelector("pier-light");
el.options = { effects: [fog(), rain()] }; // full options instead of a preset
el.scene?.set({ rain: { density: 0.3 } }, { duration: 2000 });
el.addEventListener("ready", (e) => console.log(e.detail.scene.renderer));
```

The light's level is written to `--pierlight-level` on the element.
