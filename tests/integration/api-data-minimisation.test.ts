import { describe, expect, it, vi, beforeEach } from "vitest";
import { fakeAuthedClient, fakeQueryResult } from "../helpers/fake-supabase";

/**
 * Data minimisation on the API responses an employer or a candidate can read.
 *
 * Every assertion here is about a field that reached the browser for no reason.
 * The pattern is the same in all of them: a service accessor returns a wide row
 * because the *server* needs it, and a route spreads that row into the
 * response. Nothing is wrong with the service; the route is where the wide
 * shape becomes someone else's problem.
 *
 * The reason this matters more than it looks: a spread is not a projection. If
 * the service later grows a column, the response grows with it silently. These
 * tests exist so that growth has to be a deliberate edit to a named field list.
 */

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => createServiceClient(),
}));

const createServiceClient = vi.fn();

describe("notification feed projection", () => {
  beforeEach(() => {
    createServiceClient.mockReset();
  });

  it("reads only the columns a feed renders", async () => {
    const selects: string[] = [];
    const from = (table: string) => {
      const builder = fakeQueryResult([]);
      const original = builder.select as (c: string) => unknown;
      builder.select = vi.fn((cols: string) => {
        if (table === "notifications") selects.push(cols);
        return original(cols);
      }) as typeof builder.select;
      return builder;
    };

    const { listNotifications } = await import("@/lib/notifications/records");
    await listNotifications(
      fakeAuthedClient({ userId: "u1", from }) as never,
      "u1"
    );

    const projection = selects.join("");
    expect(projection).toContain("notification_type");
    expect(projection).toContain("message");
    expect(projection).toContain("read_at");

    // Dispatch-internal bookkeeping that has no business in a browser response.
    // A client holding `dedupe_key` can tell "shown" from "suppressed".
    expect(projection).not.toContain("dedupe_key");
    expect(projection).not.toContain("email_delivery_status");
    // Scoping facts the feed already implies, and the recipient's own id.
    expect(projection).not.toContain("recipient_user_id");
    expect(projection).not.toContain("organization_id");
    // And never a wildcard, which is how the two above got there in the first
    // place.
    expect(projection).not.toContain("*");
  });
});
