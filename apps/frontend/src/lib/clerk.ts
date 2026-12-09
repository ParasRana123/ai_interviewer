declare const process: any;

/**
 * Clerk publishable key.
 *
 * - `bun --hot` (dev) inlines any `BUN_PUBLIC_*` variable from `.env` (see bunfig.toml).
 * - `bun run build.ts` (production) inlines it through the `define` map in build.ts.
 */
export const CLERK_PUBLISHABLE_KEY: string =
  (typeof process !== "undefined" &&
    process.env &&
    typeof process.env.BUN_PUBLIC_CLERK_PUBLISHABLE_KEY === "string" &&
    process.env.BUN_PUBLIC_CLERK_PUBLISHABLE_KEY.trim()) ||
  "";
