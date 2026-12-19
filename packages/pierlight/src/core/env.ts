/**
 * Everything the scene needs from the browser, behind one interface, so tests can drive
 * time, visibility and preferences by hand.
 */
export interface Environment {
  now(): number;
  requestFrame(callback: (time: number) => void): number;
  cancelFrame(handle: number): void;
  /** The user's reduced-motion preference, and a way to hear when it changes. */
  prefersReducedMotion(): boolean;
  onReducedMotionChange(listener: () => void): () => void;
  /** True while the page is hidden (another tab, minimised). */
  hidden(): boolean;
  onVisibilityChange(listener: () => void): () => void;
  /** Any sign someone is here: pointer, key or touch. */
  onActivity(listener: () => void): () => void;
  /** The user asked to save data; we draw less. */
  saveData(): boolean;
  devicePixelRatio(): number;
}

const listen = (
  target: EventTarget,
  types: string[],
  fn: () => void,
  options?: AddEventListenerOptions,
) => {
  for (const t of types) target.addEventListener(t, fn, options);
  return () => {
    for (const t of types) target.removeEventListener(t, fn, options);
  };
};

let shared: Environment | undefined;

export function browserEnvironment(): Environment {
  if (shared) return shared;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  shared = {
    now: () => performance.now(),
    requestFrame: (cb) => requestAnimationFrame(cb),
    cancelFrame: (h) => cancelAnimationFrame(h),
    prefersReducedMotion: () => motion.matches,
    onReducedMotionChange: (fn) => listen(motion, ["change"], fn),
    hidden: () => document.hidden,
    onVisibilityChange: (fn) => listen(document, ["visibilitychange"], fn),
    onActivity: (fn) =>
      listen(window, ["pointermove", "pointerdown", "keydown", "touchstart", "wheel"], fn, {
        passive: true,
      }),
    saveData: () =>
      Boolean(
        (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
      ),
    devicePixelRatio: () => window.devicePixelRatio || 1,
  };
  return shared;
}
