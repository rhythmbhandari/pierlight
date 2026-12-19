---
title: Scene
description: createScene, its options and the handle it returns.
---

```ts
createScene(target: HTMLCanvasElement | Element | string, options?: SceneOptions): Scene
```

`target` is a canvas, an element (a canvas is added to fill it) or a selector.

## Options

| Option           | Default     |                                                             |
| ---------------- | ----------- | ----------------------------------------------------------- |
| `effects`        | `[]`        | The effects, in any order: depth decides the drawing order. |
| `seed`           | `1`         | Same seed, same picture.                                    |
| `renderer`       | `"auto"`    | `"webgl2"`, `"canvas2d"`, or automatic with fallback.       |
| `fps`            | `30`        | Frames per second while someone is around.                  |
| `idleFps`        | `8`         | Frames per second after `idleAfter` without input. 0 stops. |
| `idleAfter`      | `180000`    | Milliseconds.                                               |
| `motion`         | `"auto"`    | `"full"` or `"reduced"` to override the visitor's setting.  |
| `stillTime`      | `1500`      | The moment shown when motion is reduced, in ms.             |
| `quality`        | `"auto"`    | Or 0 (best) to 4 to pin a level.                            |
| `maxPixelRatio`  | `2`         |                                                             |
| `avoid`          | `[]`        | Elements the near rain keeps off.                           |
| `alt`            | none        | Makes the canvas `role="img"` with this label.              |
| `cssVariable`    | `true`      | Write `--pierlight-level` to the parent.                    |
| `pauseOffscreen` | `true`      |                                                             |
| `environment`    | the browser | For tests: clock, frames and preferences.                   |

Every option except `effects`, `seed`, `renderer`, `alt`, `cssVariable`, `pauseOffscreen` and `environment` can change later through `set`.

## The scene

| Member                          |                                                     |
| ------------------------------- | --------------------------------------------------- |
| `set(patch, tween?)`            | Change settings and effect options, by effect name. |
| `pause()`, `resume()`, `paused` |                                                     |
| `renderAt(time)`                | Draw one exact moment.                              |
| `on(event, listener)`           | Returns a function that unsubscribes.               |
| `effect(name)`                  | The effect with this name.                          |
| `effects`                       | All of them.                                        |
| `ready`                         | A promise, resolved after the first frame.          |
| `renderer`                      | `"webgl2"`, `"canvas2d"`, or null before ready.     |
| `canvas`                        |                                                     |
| `stats`                         | `{ fps, drawMs, quality, pixelRatio }`              |
| `destroy()`                     | Frees everything.                                   |

## Events

| Event                            | Detail                                                                     |
| -------------------------------- | -------------------------------------------------------------------------- |
| `ready`                          | `{ renderer }`, when a renderer starts (again after a fallback)            |
| `resize`                         | The new view, before effects lay out: options set here apply to that frame |
| `light`                          | `{ level, x, y }`, every frame                                             |
| `quality`                        | `{ index, level }`, when adaptive quality changes                          |
| `contextlost`, `contextrestored` | `{ renderer }`                                                             |
| `error`                          | `{ error }`, if the scene can't start                                      |
