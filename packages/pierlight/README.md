# pierlight

Rain, fog, a light that blinks slowly across the water, and rings where drops land. For any web page, in one line.

WebGL2 with a Canvas2D fallback · no dependencies · about 10 kB for rain alone · follows reduced motion

**[Docs and live demos](https://rhythmbhandari.github.io/pierlight/)** · [Playground](https://rhythmbhandari.github.io/pierlight/demos/playground/)

![The green light: rain and fog over a pier at night, a green light blinking across the water](https://raw.githubusercontent.com/rhythmbhandari/pierlight/main/site/public/readme.jpg)

```html
<script src="https://cdn.jsdelivr.net/npm/pierlight"></script>
<pier-light preset="green-light" style="position: fixed; inset: 0"></pier-light>
```

## Install

```sh
npm install pierlight
```

```ts
import { createScene } from "pierlight";
import { greenLight } from "pierlight/presets";

const scene = createScene("#sky", greenLight({ avoid: ["h1"] }));
```

Or take only what you need. Each effect is its own import, and the rest never reaches your bundle:

```ts
import { createScene } from "pierlight";
import { fog } from "pierlight/fog";
import { rain } from "pierlight/rain";

const scene = createScene(canvas, {
  seed: 19,
  effects: [fog({ color: "#3c8c87", speed: 9 }), rain({ density: 0.6, wind: 0.14 })],
  avoid: [".headline"], // rain thins out over these
});
```

## Change it while it runs

```ts
scene.set({ rain: { density: 0.2 } }, { duration: 4000 }); // ease the storm down
scene.pause();
scene.resume();
scene.renderAt(12_500); // one exact moment: same seed and time, same picture
scene.destroy(); // frees the GPU, observers and listeners
```

The light tells the page where it is and how bright, so other things can follow it:

```ts
scene.on("light", ({ level, x, y }) => {
  button.style.translate = `${x}px ${y}px`;
});
```

```css
/* or with no JavaScript */
.seal {
  opacity: var(--pierlight-level);
}
```

## Effects

| Import              |                                                                       |
| ------------------- | --------------------------------------------------------------------- |
| `pierlight/rain`    | Rain at three depths: far, main and a few close drops                 |
| `pierlight/fog`     | A drifting bank of fog; use two for depth                             |
| `pierlight/light`   | A blinking light with a halo in the fog and a reflection on the water |
| `pierlight/ripples` | Rings where drops land on water                                       |
| `pierlight/layer`   | Your own Canvas2D drawing, placed between the weather's depths        |
| `pierlight/presets` | `greenLight`, `drizzle`, `downpour`, `mist`                           |
| `pierlight/element` | The `<pier-light>` web component                                      |
| `pierlight/react`   | `<PierLight>` and `usePierLight`                                      |

## Kind to visitors and their devices

- Follows `prefers-reduced-motion`, live, with one calm still frame. The light can never blink faster than once a second.
- Pauses in hidden tabs and when scrolled out of view, and drops to 8 frames a second after three quiet minutes.
- Steps quality down when frames run late, and back up after a long calm.
- The canvas is hidden from screen readers unless you give it an `alt`, and never takes pointer events or focus.

## How it works

Every drop's position is a closed-form function of how far the rain has fallen, computed on the GPU, so a frame costs the same after an hour as after a second and the main thread does almost nothing. Drops start on a low-discrepancy sequence, so any density is evenly spread; ripples are placed by Poisson-disc sampling; fog is domain-warped noise at quarter resolution. More in [how it works](https://rhythmbhandari.github.io/pierlight/reference/how-it-works/).

## Browser support

WebGL2 everywhere it exists (all current browsers), with an automatic Canvas2D fallback. If the GPU drops the context the scene recovers, or carries on in Canvas2D.

## Licence

[MIT](https://github.com/rhythmbhandari/pierlight/blob/main/LICENSE)
