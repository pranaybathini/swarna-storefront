/** Web Crypto helpers that run unchanged in browsers and Node ≥ 20 (globalThis.crypto). */

const hex = (buf: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export async function sha256Hex(s: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
}

/** 256-bit opaque token, URL-safe. */
export function randomToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** Uniform random digits (rejection sampling, no modulo bias). */
export function randomDigits(n: number): string {
  let out = "";
  while (out.length < n) {
    const [x] = crypto.getRandomValues(new Uint8Array(1));
    if (x! < 250) out += String(x! % 10);
  }
  return out;
}

/** Time-ordered id: prefix + base36 millis + random suffix. */
export function newId(prefix: string, at: Date): string {
  const r = crypto.getRandomValues(new Uint8Array(6));
  return `${prefix}_${at.getTime().toString(36)}${hex(r)}`;
}

/** Constant-time string comparison for secrets of equal length. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
