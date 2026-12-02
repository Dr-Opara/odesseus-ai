import { describe, expect, it, vi, beforeEach } from "vitest";
import { billingCatalog } from "@/lib/billing/catalog";

const constructEventMock = vi.fn();
const insertMock = vi.fn();
const fromMock = vi.fn(() => ({ insert: insertMock }));
const rpcMock = vi.fn();
const createClientMock = vi.fn(() => ({ from: fromMock, rpc: rpcMock }));

vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({ webhooks: { constructEvent: constructEventMock } }),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => createClientMock(),
}));

function webhookRequest(body: string) {
  return new Request("http://localhost/api/webhooks/stripe", {
    method: "POST",
    body,
    headers: { "stripe-signature": "sig_test" },
  });
}

function checkoutCompletedEvent(overrides: {
  sku?: string;
  userId?: string;
  paymentStatus?: string;
  eventId?: string;
  amountTotal?: number | null;
  currency?: string;
}) {
  const {
    sku = "wallet_10",
    userId = "user-1",
    paymentStatus = "paid",
    eventId = "evt_test_1",
    amountTotal,
    currency = "usd",
  } = overrides;

  const item = billingCatalog[sku as keyof typeof billingCatalog];
  const charged = amountTotal ?? item?.amountCents ?? null;

  return {
    id: eventId,
    type: "checkout.session.completed",
    data: {
      object: {
        id: "cs_test_1",
        payment_status: paymentStatus,
        amount_total: charged,
        currency,
        customer: "cus_test_1",
        payment_intent: "pi_test_1",
        metadata: { odesseus_user_id: userId, sku },
      },
    },
  };
}

function chargeRefundedEvent(overrides: { eventId?: string; paymentIntent?: string | null } = {}) {
  const { eventId = "evt_refund_1", paymentIntent = "pi_test_1" } = overrides;
  return {
    id: eventId,
    type: "charge.refunded",
    data: { object: { id: "ch_1", payment_intent: paymentIntent } },
  };
}

/** The odesseus_log_webhook_event RPC calls observed by rpcMock. */
function logCalls() {
  return rpcMock.mock.calls.filter(([fnName]) => fnName === "odesseus_log_webhook_event");
}

function logCallArgs(index = 0) {
  return logCalls()[index]?.[1] ?? null;
}

describe("Stripe webhook delivery observability", () => {
  beforeEach(() => {
    constructEventMock.mockReset();
    insertMock.mockReset();
    fromMock.mockClear();
    rpcMock.mockReset();
    createClientMock.mockClear();
    insertMock.mockResolvedValue({ error: null });
    rpcMock.mockResolvedValue({ data: null, error: null });
  });

  it("records a fulfilled checkout delivery with the event and candidate context", async () => {
    constructEventMock.mockReturnValue(checkoutCompletedEvent({ sku: "wallet_10", userId: "user-1" }));

    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const response = await POST(webhookRequest("{}"));

    expect(response.status).toBe(200);
    expect(logCalls()).toHaveLength(1);
    expect(logCallArgs()).toMatchObject({
      p_stripe_event_id: "evt_test_1",
      p_event_type: "checkout.session.completed",
      p_outcome: "fulfilled",
      p_http_status: 200,
      p_user_id: "user-1",
      p_sku: "wallet_10",
      p_checkout_session_id: "cs_test_1",
    });
  });

  it("records a rejected delivery for a stale legacy 99-cent (app_*) checkout", async () => {
    // Pre-wallet checkout sessions used sku "app_1" at 99 cents. The sellable
    // catalog no longer contains app_* SKUs, so a replay must fail closed
    // without granting anything (stale 99¢/legacy sweep).
    const event = checkoutCompletedEvent({});
    const metadata = event.data.object.metadata as { sku?: string; odesseus_user_id?: string };
    metadata.sku = "app_1";
    event.data.object.amount_total = 99;
    constructEventMock.mockReturnValue(event);

    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const response = await POST(webhookRequest("{}"));

    expect(response.status).toBe(400);
    expect(insertMock).not.toHaveBeenCalled();
    expect(logCallArgs()).toMatchObject({
      p_outcome: "rejected",
      p_http_status: 400,
      p_stripe_event_id: "evt_test_1",
      p_reason: "Invalid checkout metadata.",
    });
  });

  it("records a rejected delivery for invalid checkout metadata", async () => {
    const event = checkoutCompletedEvent({});
    (event.data.object.metadata as { sku?: string }).sku = "not_a_sku";
    constructEventMock.mockReturnValue(event);

    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const response = await POST(webhookRequest("{}"));

    expect(response.status).toBe(400);
    expect(logCallArgs()).toMatchObject({
      p_outcome: "rejected",
      p_http_status: 400,
      p_stripe_event_id: "evt_test_1",
      p_reason: "Invalid checkout metadata.",
    });
  });

  it("records a rejected delivery when the charged amount does not match the catalog", async () => {
    constructEventMock.mockReturnValue(checkoutCompletedEvent({ amountTotal: 999 }));

    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const response = await POST(webhookRequest("{}"));

    expect(response.status).toBe(400);
    expect(logCallArgs()).toMatchObject({
      p_outcome: "rejected",
      p_http_status: 400,
      p_reason: "Checkout amount or currency does not match the catalog.",
    });
  });

  it("records a duplicate delivery on a replayed checkout event", async () => {
    constructEventMock.mockReturnValue(checkoutCompletedEvent({}));
    insertMock.mockResolvedValue({ error: { code: "23505" } });

    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const response = await POST(webhookRequest("{}"));

    expect(response.status).toBe(200);
    expect(logCallArgs()).toMatchObject({
      p_outcome: "duplicate",
      p_http_status: 200,
      p_reason: "Duplicate delivery: purchase already fulfilled.",
    });
  });

  it("records an errored delivery when the billing insert fails", async () => {
    constructEventMock.mockReturnValue(checkoutCompletedEvent({}));
    insertMock.mockResolvedValue({ error: { code: "PGRST301", message: "boom" } });

    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const response = await POST(webhookRequest("{}"));

    expect(response.status).toBe(500);
    expect(logCallArgs()).toMatchObject({
      p_outcome: "errored",
      p_http_status: 500,
      p_reason: "Could not insert billing event.",
    });
  });

  it("records an ignored delivery for an unpaid checkout", async () => {
    constructEventMock.mockReturnValue(checkoutCompletedEvent({ paymentStatus: "unpaid" }));

    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const response = await POST(webhookRequest("{}"));

    expect(response.status).toBe(200);
    expect(logCallArgs()).toMatchObject({
      p_outcome: "ignored",
      p_http_status: 200,
      p_reason: "Checkout session was not paid.",
    });
  });

  it("records an ignored delivery for an event type with no fulfillment path", async () => {
    constructEventMock.mockReturnValue({ id: "evt_ping_1", type: "ping", data: { object: {} } });

    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const response = await POST(webhookRequest("{}"));

    expect(response.status).toBe(200);
    expect(logCallArgs()).toMatchObject({
      p_stripe_event_id: "evt_ping_1",
      p_event_type: "ping",
      p_outcome: "ignored",
      p_http_status: 200,
    });
  });

  it("records an ignored delivery for a refund event, which has no fulfillment path", async () => {
    constructEventMock.mockReturnValue(chargeRefundedEvent());

    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const response = await POST(webhookRequest("{}"));

    expect(response.status).toBe(200);
    expect(logCallArgs()).toMatchObject({
      p_stripe_event_id: "evt_refund_1",
      p_event_type: "charge.refunded",
      p_outcome: "ignored",
      p_http_status: 200,
    });
  });

  it("records a rejected delivery for a missing signature", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const request = new Request("http://localhost/api/webhooks/stripe", { method: "POST", body: "{}" });
    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(logCallArgs()).toMatchObject({
      p_stripe_event_id: null,
      p_event_type: null,
      p_outcome: "rejected",
      p_http_status: 400,
      p_reason: "Missing signature.",
    });
  });

  it("records a rejected delivery for an invalid signature", async () => {
    constructEventMock.mockImplementation(() => {
      throw new Error("Invalid signature");
    });

    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const response = await POST(webhookRequest("{}"));

    expect(response.status).toBe(400);
    expect(logCallArgs()).toMatchObject({
      p_stripe_event_id: null,
      p_event_type: null,
      p_outcome: "rejected",
      p_http_status: 400,
      p_reason: "Invalid signature.",
    });
  });

  it("records an errored delivery when the webhook is not configured", async () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    try {
      const { POST } = await import("@/app/api/webhooks/stripe/route");
      const response = await POST(webhookRequest("{}"));

      expect(response.status).toBe(500);
      expect(logCallArgs()).toMatchObject({
        p_stripe_event_id: null,
        p_event_type: null,
        p_outcome: "errored",
        p_http_status: 500,
        p_reason: "Webhook is not configured.",
      });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});