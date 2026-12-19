---
title: Getting started
description: Install pierlight and put weather on a page.
---

## Install

```sh
npm install pierlight
```

Or skip the install and use the script build from a CDN, which registers the `<pier-light>` element and exposes everything on `window.pierlight`:

```html
<script src="https://cdn.jsdelivr.net/npm/pierlight"></script>
```

## Three ways in

**The element.** Give it a size; everything else has defaults.

```html
<pier-light preset="green-light" style="position: fixed; inset: 0"></pier-light>
<script type="module">
  import "pierlight/element";
</script>
```

**A preset.** `createScene` takes a canvas, any element (it adds a canvas that fills it) or a selector.

```ts
import { createScene } from "pierlight";
import { greenLight } from "pierlight/presets";

const scene = createScene("#sky", greenLight());
```

**Your own mix.** Import only the effects you use; the rest never reaches your bundle.

```ts
import { createScene } from "pierlight";
import { fog } from "pierlight/fog";
import { rain } from "pierlight/rain";

const scene = createScene("#sky", {
  effects: [fog({ opacity: 0.2 }), rain({ density: 0.6, wind: 0.1 })],
  avoid: [".headline"],
});
```

## Sizing

The canvas fills its parent. Give the parent a size, for example `position: fixed; inset: 0` for a full-window background or `height: 60vh` for a hero section. If the parent is statically positioned, pierlight makes it `position: relative` so the canvas can fill it.

The canvas is transparent: whatever is behind it shows through. Put a background colour or image on the parent, or draw your own scenery as a [custom layer](../effects/layer/).

## Stopping

```ts
scene.destroy();
```

This frees the GPU, the observers and the listeners, and removes the canvas if pierlight made it. Frameworks should call it on unmount; the [React wrapper](../guides/react/) does.

## What next

- See every option change live in the [playground](../demos/playground/).
- Read about each effect: [rain](../effects/rain/), [fog](../effects/fog/), [light](../effects/light/), [ripples](../effects/ripples/).
- Change things while the scene runs: [live changes](../guides/live-changes/).
