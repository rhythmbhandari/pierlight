---
title: React
description: The PierLight component and the usePierLight hook.
---

```tsx
import { PierLight } from "pierlight/react";
import { greenLight } from "pierlight/presets";

export function Hero() {
  return <PierLight options={greenLight} style={{ position: "absolute", inset: 0 }} />;
}
```

`options` is read once, when the component mounts, so effects aren't rebuilt on every render. Pass the preset function itself, or a function that builds your options.

For changes after that, pass `settings`. It is compared by value and applied with `scene.set`:

```tsx
<PierLight
  options={greenLight}
  settings={{ rain: { density: stormy ? 1.6 : 0.3 } }}
  tween={{ duration: 3000 }}
/>
```

| Prop                 |                                                                |
| -------------------- | -------------------------------------------------------------- |
| `options`            | Scene options or a function returning them. Read once.         |
| `settings`           | A patch for `scene.set`, applied whenever its contents change. |
| `tween`              | How settings changes glide.                                    |
| `onReady(scene)`     | After the first frame.                                         |
| `onLight(state)`     | Every frame: `{ level, x, y }`.                                |
| `className`, `style` | For the wrapping div. Give it a size.                          |

## The hook

```tsx
import { usePierLight } from "pierlight/react";

function Sky() {
  const ref = useRef<HTMLDivElement>(null);
  const scene = usePierLight(ref, () => greenLight({ avoid: ["h1"] }));
  return <div ref={ref} className="sky" onClick={() => scene.current?.pause()} />;
}
```

The scene is created after mount and destroyed on unmount. React 18 and 19 are supported; React is an optional peer dependency and only this entry imports it.
