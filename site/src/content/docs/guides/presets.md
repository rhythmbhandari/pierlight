---
title: Presets
description: Ready-made scenes, and how to adjust them.
---

```ts
import { greenLight, drizzle, downpour, mist } from "pierlight/presets";
```

| Preset         | Effects                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `greenLight()` | Fog at the horizon, the light, rain, ripples, a low fog in front. The weather of [rhyb.dev/gatsby/](https://rhyb.dev/gatsby/). |
| `drizzle()`    | A thin mist, light slow rain with no close drops, a few ripples.                                                               |
| `downpour()`   | Dense, fast, slanted rain, heavier fog and ripples.                                                                            |
| `mist()`       | Two fog banks and nothing else.                                                                                                |

A preset returns ordinary scene options. Pass overrides for any of its effects by name, and any scene setting:

```ts
createScene(
  "#sky",
  greenLight({
    rain: { density: 0.5 },
    light: { x: 0.3, color: "#ffd36d" },
    avoid: ["h1"],
    seed: 7,
  }),
);
```

Because the result is plain options, you can add to it:

```ts
const options = greenLight();
createScene("#sky", { ...options, effects: [myBackdrop, ...(options.effects ?? [])] });
```
