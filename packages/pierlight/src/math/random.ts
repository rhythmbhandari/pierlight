/** A source of uniform numbers in [0, 1). */
export type Random = () => number;

/**
 * splitmix32: turns any 32-bit seed into a well-mixed stream. Used only to seed sfc32,
 * because sfc32 needs four independent-looking words to start from.
 */
export function splitmix32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
    return (z ^ (z >>> 16)) >>> 0;
  };
}

/** sfc32 (Chris Doty-Humphrey): small, fast, and passes PractRand to 2^41 bytes. */
export function sfc32(a: number, b: number, c: number, d: number): Random {
  return () => {
    a >>>= 0;
    b >>>= 0;
    c >>>= 0;
    d >>>= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

/** FNV-1a, so a stream name like "rain" becomes a number. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * An independent stream for one named consumer. Two effects with the same seed never share
 * numbers, so adding or removing one effect leaves the others' layout exactly as it was.
 */
export function createRandom(seed: number, stream = ""): Random {
  const mix = splitmix32((seed ^ hashString(stream)) >>> 0);
  const rand = sfc32(mix(), mix(), mix(), mix());
  for (let i = 0; i < 12; i++) rand(); // the first few outputs of a fresh sfc32 are less mixed
  return rand;
}

/** In-place Fisher-Yates shuffle. */
export function shuffle<T>(items: T[], random: Random): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = items[i] as T;
    items[i] = items[j] as T;
    items[j] = tmp;
  }
  return items;
}
