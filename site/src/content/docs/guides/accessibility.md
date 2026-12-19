---
title: Accessibility
description: Motion, flashing, screen readers and focus.
---

**Reduced motion.** With `motion: "auto"` (the default) pierlight follows the visitor's reduced-motion setting, and reacts if it changes during the visit. Reduced motion draws one calm, complete frame (`stillTime` picks the moment) and nothing animates. Use `"full"` or `"reduced"` to follow your own toggle instead.

**No flashing.** A light's blink can't be faster than one second per cycle, far below the three flashes a second that [WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold) allows. When motion is reduced the light is steady.

**Screen readers.** The canvas is decoration, so it gets `aria-hidden="true"`. Pass `alt` and it becomes `role="img"` with that label instead.

**Pointer and focus.** The canvas never takes pointer events or focus. Anything interactive, like a clickable light, should be a real element that follows the [light event](../following-the-light/).

**Readable text.** Use [`avoid`](../keeping-text-readable/) so rain never runs through headings.

**Battery and data.** Hidden tabs and off-screen canvases cost nothing. After three minutes with no pointer, key or touch the frame rate drops to 8 a second. When the browser says the visitor wants to save data, 40% fewer particles are drawn.
