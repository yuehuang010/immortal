// Checks for anything read from a file or from storage. Nothing read is trusted until it has passed these.

/** Data that is not what it should be. `at` says where, in plain words. */
export class Mismatch extends Error { constructor(readonly at: string) { super(at); } }

export type Check = (v: unknown, at: string) => void;
export const fail = (at: string): never => { throw new Mismatch(at); };
export const num = (min = -Infinity, max = Infinity): Check => (v, at) => { if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) fail(at); };
export const whole = (min = -Infinity, max = Infinity): Check => (v, at) => { num(min, max)(v, at); if (!Number.isInteger(v)) fail(at); };
export const bool: Check = (v, at) => { if (typeof v !== 'boolean') fail(at); };
export const words = (max: number): Check => (v, at) => { if (typeof v !== 'string' || v.length > max) fail(at); };
export const text = words(80);
export const one = (...list: unknown[]): Check => (v, at) => { if (!list.includes(v)) fail(at); };
export const maybe = (c: Check): Check => (v, at) => { if (v !== null) c(v, at); };
/** For something added later, which older saves do not have. */
export const perhaps = (c: Check): Check => (v, at) => { if (v !== undefined) c(v, at); };
export const each = (c: Check, min = 0, max = 2000): Check => (v, at) => {
  if (!Array.isArray(v) || v.length < min || v.length > max) return fail(at);
  v.forEach((x, i) => c(x, `${at} ${i + 1}`));
};
export const shape = (fields: Record<string, Check>): Check => (v, at) => {
  if (!v || typeof v !== 'object') return fail(at);
  for (const [k, c] of Object.entries(fields)) c((v as Record<string, unknown>)[k], `${at} ${k}`);
};
export const bytes = (n: number, max: number): Check => (v, at) => { if (!(v instanceof Uint8Array) || v.length !== n || v.some((b) => b > max)) fail(at); };
