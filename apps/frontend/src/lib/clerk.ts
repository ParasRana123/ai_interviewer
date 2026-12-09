declare const process: any;

/**
 * Clerk publishable key.
 *
 * The bundler replaces the literal expression `process.env.BUN_PUBLIC_CLERK_PUBLISHABLE_KEY`
 * with the key's value at build time:
 * - `bun --hot` (dev) inlines `BUN_PUBLIC_*` variables from `.env` (see bunfig.toml).
 * - `bun run build.ts` (production / Vercel) inlines it through the `define` map in build.ts.
 *
 * It must be referenced directly. Guarding it with `typeof process !== "undefined"` breaks
 * the replacement, because `process` does not exist in the browser and the guard
 * short-circuits before the inlined value is read.
 */
function readPublishableKey(): string {
  try {
    const key = process.env.BUN_PUBLIC_CLERK_PUBLISHABLE_KEY;
    return typeof key === "string" ? key.trim() : "";
  } catch {
    // Not inlined (e.g. variable missing at build time) -> `process` is undefined in the browser.
    return "";
  }
}

export const CLERK_PUBLISHABLE_KEY: string = readPublishableKey();
