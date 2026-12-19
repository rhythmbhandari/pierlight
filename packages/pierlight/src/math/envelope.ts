/** A key on a cyclic envelope: where in the cycle (0 to 1) and the value there. */
export type EnvelopeKey = readonly [phase: number, value: number];

const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * A looping curve through the keys, eased with smoothstep between neighbours so the value
 * never jumps and its slope is zero at every key: a light rests when fully on and fully off
 * instead of bouncing. Wraps from the last key back to the first.
 */
export function envelope(keys: readonly EnvelopeKey[]): (phase: number) => number {
  const sorted = [...keys].sort((a, b) => a[0] - b[0]);
  const n = sorted.length;
  if (!n) return () => 1;
  const phases = sorted.map((k) => k[0]);
  const values = sorted.map((k) => k[1]);
  return (phase: number) => {
    const p = phase - Math.floor(phase);
    let i = n - 1; // before the first key we are still on the segment that starts at the last
    for (let k = 0; k < n && (phases[k] as number) <= p; k++) i = k;
    const j = (i + 1) % n;
    let span = (phases[j] as number) - (phases[i] as number);
    let into = p - (phases[i] as number);
    if (span <= 0) span += 1;
    if (into < 0) into += 1;
    const v0 = values[i] as number;
    return v0 + ((values[j] as number) - v0) * smooth(Math.min(1, into / span));
  };
}
