/** Straight (not premultiplied) RGBA, each 0 to 1. */
export type RGBA = readonly [r: number, g: number, b: number, a: number];

const cache = new Map<string, RGBA>();
let probe: CanvasRenderingContext2D | null | undefined;

function parseHex(hex: string): RGBA | null {
  const h = hex.slice(1);
  const n = h.length;
  if (!/^[0-9a-f]+$/i.test(h) || ![3, 4, 6, 8].includes(n)) return null;
  const short = n <= 4;
  const part = (i: number) => {
    const s = short ? (h[i] as string) + (h[i] as string) : h.slice(i * 2, i * 2 + 2);
    return parseInt(s, 16) / 255;
  };
  return [part(0), part(1), part(2), n === 4 || n === 8 ? part(3) : 1];
}

function parseRgb(text: string): RGBA | null {
  const m = /^rgba?\(\s*([^)]+)\)$/i.exec(text);
  if (!m) return null;
  const parts = (m[1] as string).split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;
  const channel = (s: string, max: number) =>
    s.endsWith("%") ? parseFloat(s) / 100 : parseFloat(s) / max;
  const [r, g, b, a] = parts;
  const out: RGBA = [
    channel(r as string, 255),
    channel(g as string, 255),
    channel(b as string, 255),
    a === undefined ? 1 : channel(a, 1),
  ];
  return out.every(Number.isFinite) ? out : null;
}

/**
 * Any CSS colour to RGBA. Hex and rgb() are parsed directly; anything else (names, hsl(),
 * oklch()) is normalised by the browser through a 1x1 canvas. Results are cached.
 */
export function parseColor(color: string): RGBA {
  const key = color.trim().toLowerCase();
  const hit = cache.get(key);
  if (hit) return hit;
  let rgba = key.startsWith("#") ? parseHex(key) : parseRgb(key);
  if (!rgba && typeof document !== "undefined") {
    probe ??= document.createElement("canvas").getContext("2d");
    if (probe) {
      probe.fillStyle = "#000";
      probe.fillStyle = key;
      const normal = String(probe.fillStyle);
      rgba = normal.startsWith("#") ? parseHex(normal) : parseRgb(normal);
    }
  }
  if (!rgba) throw new Error(`pierlight: can't read the colour "${color}"`);
  cache.set(key, rgba);
  return rgba;
}

export const rgbaString = ([r, g, b]: RGBA, alpha: number) =>
  `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${+alpha.toFixed(4)})`;

export const mixColor = (a: RGBA, b: RGBA, t: number): RGBA => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
  a[3] + (b[3] - a[3]) * t,
];
