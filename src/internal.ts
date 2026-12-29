/**
 * Small seams shared by every module. Network and time are injectable so that each surface can be
 * tested hermetically, and so that callers can route requests through their own HTTP stack.
 */

/** The subset of the WHATWG `fetch` the SDK uses. Node 22's global `fetch` satisfies it. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Time source used for retry deadlines and backoff. Defaults to the real clock. */
export interface Clock {
  /** Milliseconds since the Unix epoch. */
  now(): number;
  sleep(ms: number): Promise<void>;
}

export const systemClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export function defaultFetch(): FetchLike {
  if (typeof globalThis.fetch !== 'function') {
    throw new Error('global fetch is not available; use Node 22 or later, or pass `fetch`');
  }
  return globalThis.fetch.bind(globalThis);
}

/** Read an environment variable, trimmed; throws a clear error when it is missing or empty. */
export function requireEnv(name: string, env: Record<string, string | undefined> = process.env): string {
  const value = env[name]?.trim();
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export function trimTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}

/** Parse a Retry-After header (delay-seconds or HTTP date) into milliseconds to wait from `nowMs`. */
export function retryAfterMs(header: string | null, nowMs: number): number {
  if (!header) return 0;
  const value = header.trim();
  if (/^\d+$/.test(value)) return Number(value) * 1_000;
  const at = Date.parse(value);
  if (Number.isNaN(at)) return 0;
  return Math.max(0, at - nowMs);
}

/** Parse a response body as JSON, or return undefined when it is empty or not JSON. */
export function parseJson(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
