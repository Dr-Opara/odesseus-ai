import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The proxy must get this right, checked against the route tree rather than
 * against a hand-written list that could fall behind it: nothing sensitive is
 * exempt. The proxy redirects every unmatched unauthenticated request to
 * `/login`, so the *default* is closed and the only risk is a prefix added too
 * broadly. These tests walk every route on disk and assert that only the
 * known-exempt families are exempt -- which means a new private route is
 * protected by default, and a new exemption has to be a deliberate edit that
 * shows up here.
 *
 * Odesseus Live is deliberately public marketing as of the interview-assistant
 * pivot (see AGENTS.md) -- the homepage names it, prices it, and demonstrates
 * it. There is no "Live must stay hidden" invariant to check anymore.
 */

const ROOT = join(__dirname, "..", "..");

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const proxySource = readFileSync(join(ROOT, "src/lib/supabase/proxy.ts"), "utf8");

function listOf(name: string): string[] {
  const block = proxySource.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\]`));
  if (!block) throw new Error(`${name} not found in the proxy`);
  return [...block[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

const publicPrefixes = listOf("publicPrefixPaths");
const machinePrefixes = listOf("machineApiPrefixPaths");

/**
 * A route file -> the URL path it serves, with dynamic segments collapsed.
 *
 * The full path rather than a "family", because the two lists do not line up
 * with the directory tree: `/api/live/guest-access` is exempt while
 * `/api/live/guest-links`, `/api/live/guests` and `/api/live/entitlement` sit
 * beside it and are not. Coarsening to `/api/live` would have made the check
 * either vacuous or wrong, and this is the check that matters.
 */
function routePath(file: string): string {
  const rel = relative(join(ROOT, "src/app"), file).replace(/\\/g, "/");
  const withoutRoute = rel.replace(/\/route\.ts$/, "");
  return (
    "/" +
    withoutRoute
      .split("/")
      .map((s) => (s.startsWith("[") ? "*" : s))
      .join("/")
  );
}

/** The proxy's own rule, verbatim: `startsWith(prefix + "/")`. */
function exemptedBy(pathname: string): string[] {
  return [...publicPrefixes, ...machinePrefixes].filter((p) =>
    pathname.startsWith(p + "/")
  );
}

const apiRoutes = walk(join(ROOT, "src/app/api"))
  .filter((f) => f.endsWith("route.ts"))
  .map((f) => ({ file: f, path: routePath(f) }));

describe("no private API route is exempt from the session check", () => {
  it("every route on disk is exempted by at most one prefix", () => {
    for (const { file, path } of apiRoutes) {
      const matched = exemptedBy(path);
      // Zero is the safe answer -- the proxy redirects it. One is a deliberate
      // exemption. Two would mean overlapping prefixes, where widening either
      // silently widens the other.
      expect(matched.length, `${file} exempted by ${matched.join(", ")}`).toBeLessThanOrEqual(1);
    }
    // Sanity: the walk actually found routes.
    expect(apiRoutes.length).toBeGreaterThan(30);
  });

  it("exempts only the prefixes that are exempt on purpose", () => {
    const actuallyExempted = new Set(
      apiRoutes.flatMap(({ path }) => exemptedBy(path))
    );
    // If this list has to grow, the growth is a decision and belongs in review.
    // It currently contains only the two machine-to-machine families.
    expect([...actuallyExempted].sort()).toEqual(["/api/cron", "/api/webhooks"]);
  });

  it("keeps the applicant surfaces session-gated", () => {
    for (const sensitive of [
      "/api/interviews/*/workspace",
      "/api/interviews/*/live/prepare",
      "/api/wallet",
      "/api/wallet/transactions",
      "/api/account/export",
      "/api/dashboard",
      "/api/notifications",
      "/api/follow-ups/*",
      "/api/admin/careers",
    ]) {
      expect(exemptedBy(sensitive), `${sensitive} is exempt`).toEqual([]);
    }
  });
});
