/**
 * True in development builds. Bundlers replace `process.env.NODE_ENV`, so everything behind
 * `if (DEV)` disappears from production bundles. The script-tag build is a production build.
 */
export const DEV: boolean = process.env.NODE_ENV !== "production";

export function fail(message: string): never {
  throw new RangeError(`pierlight: ${message}`);
}

export function checkNumber(name: string, value: unknown, min: number, max: number): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(`${name} must be a number, got ${JSON.stringify(value)}`);
  }
  if (value < min || value > max) fail(`${name} must be between ${min} and ${max}, got ${value}`);
}

export function checkColor(name: string, value: unknown): void {
  if (typeof value !== "string" || !value.trim())
    fail(`${name} must be a CSS colour, got ${JSON.stringify(value)}`);
}
