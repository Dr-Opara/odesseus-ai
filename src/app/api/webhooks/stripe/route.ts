import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { billingCatalog, liveSkus, type BillingSku } from "@/lib/billing/catalog";
import { createClient } from "@supabase/supabase-js";
import { logWebhookEvent } from "@/lib/observability/events";
import { enqueueRetryJob, stripeWebhookIdempotencyKey } from "@/lib/retry/service";
import {
  notifyPremiumInterviewPurchased,
  notifyPremiumInterviewRenewal,
} from "@/lib/notifications/live-premium";

export const runtime = "nodejs";

function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !serviceKey) throw new Error("Supabase service credentials are not configured.");
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * The recurring price a subscription is currently charging, per period.
 *
 * Used so `customer.subscription.updated` can see a plan change. A subscription
 * carries its own line items, and each item's `unit_amount` is the plan price
 * regardless of quantity. Null when there is no usable line item.
 */
function subscriptionPeriodUnitAmount(subscription: Stripe.Subscription): number | null {
  const item = subscription.items?.data?.[0];
  // This Stripe API version keeps the amount on the nested price, not on the
  // subscription item itself.
  const amount = item?.price?.unit_amount ?? null;
  return typeof amount === "number" ? amount : null;
}

// invoice.paid is the money-verified Live renewal event: a recurring Live
// plan grants no per-cycle credits, so a paid invoice's only job is to roll
// the membership's period forward. The amount is verified against the
// catalog before the period moves, so a mismatched invoice cannot extend
// anyone's access, and a proration invoice from a mid-cycle plan change is
// ignored rather than treated as a renewal. Any invoice that is not an
// Odesseus Live subscription is ignored.
async function handleInvoicePaid(invoice: Stripe.Invoice, event: Stripe.Event) {
  // In this Stripe API version the subscription that generated the invoice and
  // its metadata snapshot live under invoice.parent.subscription_details.
  const metadata = invoice.parent?.subscription_details?.metadata;
  const charged = invoice.amount_paid ?? invoice.total;
  const currency = invoice.currency ?? "usd";

  const liveTarget = liveSubscriptionTarget(metadata, charged);
  if (!liveTarget) {
    await logWebhookEvent({
      stripeEventId: event.id,
      eventType: event.type,
      outcome: "ignored",
      httpStatus: 200,
      reason: "Invoice is not an Odesseus Live subscription.",
    });
    return NextResponse.json({ received: true });
  }

  if (currency !== "usd") {
    await logWebhookEvent({
      stripeEventId: event.id,
      eventType: event.type,
      outcome: "rejected",
      httpStatus: 400,
      userId: liveTarget.userId,
      sku: liveTarget.sku,
      reason: "Live invoice currency is not USD.",
    });
    return NextResponse.json({ error: "Live invoice currency is not USD." }, { status: 400 });
  }

  const liveSubscriptionId =
    typeof invoice.parent?.subscription_details?.subscription === "string"
      ? invoice.parent.subscription_details.subscription
      : null;

  if (invoice.billing_reason === "subscription_update") {
    await logWebhookEvent({
      stripeEventId: event.id,
      eventType: event.type,
      outcome: "ignored",
      httpStatus: 200,
      userId: liveTarget.userId,
      sku: liveTarget.sku,
      reason: "Live proration invoice from a plan change; the period is not rolled forward.",
    });
    return NextResponse.json({ received: true });
  }

  if (!liveSubscriptionId) {
    await logWebhookEvent({
      stripeEventId: event.id,
      eventType: event.type,
      outcome: "ignored",
      httpStatus: 200,
      userId: liveTarget.userId,
      sku: liveTarget.sku,
      reason: "Live invoice carries no subscription id; nothing to roll forward.",
    });
    return NextResponse.json({ received: true });
  }

  // The paid invoice's own period is the new entitlement window, so no
  // extra Stripe lookup is needed to decide the renewal.
  return syncLiveMembership(
    liveTarget,
    {
      stripeSubscriptionId: liveSubscriptionId,
      stripeCustomerId:
        typeof invoice.customer === "string" ? invoice.customer : null,
      status: "active",
      periodStart: invoice.period_start
        ? new Date(invoice.period_start * 1000)
        : null,
      periodEnd: invoice.period_end ? new Date(invoice.period_end * 1000) : null,
    },
    event,
    { isRenewal: true }
  );
}

// ---------------------------------------------------------------------------
// Odesseus Live subscriptions (monthly / personal annual / share annual)
// ---------------------------------------------------------------------------

const LIVE_PLAN_TYPES = ["monthly", "personal_annual", "share_annual"] as const;
type LivePlanType = (typeof LIVE_PLAN_TYPES)[number];

type LiveSubscriptionTarget = {
  userId: string;
  planType: LivePlanType;
  sku: string;
};

function isLivePlanType(value: unknown): value is LivePlanType {
  return typeof value === "string" && (LIVE_PLAN_TYPES as readonly string[]).includes(value);
}

/**
 * Recognise an Odesseus Live subscription from its Stripe metadata.
 *
 * The plan is taken from `plan_type` (written at checkout from the server-side
 * catalog) and cross-checked against the recurring Live catalog prices, so a
 * metadata value that names a plan we do not sell resolves to nothing rather
 * than to a membership the customer never paid for. Falling back to the amount
 * is what lets a Live subscription still be recognised after an operator edits
 * the price in the Stripe dashboard.
 */
function liveSubscriptionTarget(
  metadata: Stripe.Metadata | null | undefined,
  amountCents?: number | null
): LiveSubscriptionTarget | null {
  const planType = metadata?.plan_type;
  if (!isLivePlanType(planType)) return null;

  const userId = metadata?.odesseus_user_id;
  if (!userId) return null;

  const byPlan = liveSkus.find((sku) => {
    const item = billingCatalog[sku];
    return "planType" in item && item.planType === planType;
  });
  if (!byPlan) return null;

  const item = billingCatalog[byPlan];
  if (amountCents != null && item.amountCents !== amountCents) return null;

  return { userId, planType, sku: byPlan };
}

/** The subscription's current period, which this API version nests per item. */
function liveSubscriptionPeriod(
  subscription: Stripe.Subscription
): { start: Date | null; end: Date | null } {
  const item = subscription.items?.data?.[0] as
    | { current_period_start?: number; current_period_end?: number }
    | undefined;
  if (!item || typeof item.current_period_start !== "number") {
    return { start: null, end: null };
  }
  return {
    start: new Date(item.current_period_start * 1000),
    end:
      typeof item.current_period_end === "number"
        ? new Date(item.current_period_end * 1000)
        : null,
  };
}

type LiveMembershipUpdate = {
  stripeSubscriptionId: string;
  stripeCustomerId: string | null;
  status: string;
  periodStart: Date | null;
  periodEnd: Date | null;
};

/**
 * Roll a Live membership forward (renewal) or change its state (cancel,
 * delinquency). Idempotent by stripe_subscription_id, so a retried webhook
 * converges on the same row instead of granting a second period.
 *
 * The database is the authority here, not the redirect: nothing is treated as
 * granted because a browser came back from Checkout.
 */
async function syncLiveMembership(
  target: LiveSubscriptionTarget,
  update: LiveMembershipUpdate,
  event: Stripe.Event,
  opts?: { isRenewal?: boolean }
) {
  try {
    const supabase = createServiceClient();
    const { error } = await supabase.rpc("odesseus_sync_live_membership", {
      p_stripe_subscription_id: update.stripeSubscriptionId,
      p_user_id: target.userId,
      p_status: update.status,
      p_period_start: update.periodStart?.toISOString() ?? null,
      p_period_end: update.periodEnd?.toISOString() ?? null,
      p_stripe_customer_id: update.stripeCustomerId,
    });
    if (error) throw new Error(error.message);

    await logWebhookEvent({
      stripeEventId: event.id,
      eventType: event.type,
      outcome: "fulfilled",
      httpStatus: 200,
      userId: target.userId,
      sku: target.sku,
      details: {
        status: update.status,
        planType: target.planType,
        periodEnd: update.periodEnd?.toISOString() ?? null,
      },
    });

    // Premium Live wire (2N): only the money-verified invoice.paid path
    // counts as a renewal. Status-only lifecycle syncs stay silent.
    // Best-effort and deduped; never blocks the sync above.
    if (opts?.isRenewal) {
      await notifyPremiumInterviewRenewal(supabase, {
        userId: target.userId,
        stripeSubscriptionId: update.stripeSubscriptionId,
        periodEnd: update.periodEnd?.toISOString() ?? null,
      });
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[ODESSEUS_LIVE] membership sync failed", error);
    await enqueueRetryJob("live_membership_sync", stripeWebhookIdempotencyKey(event.id, event.type), {
      userId: target.userId,
      planType: target.planType,
      status: update.status,
      stripeSubscriptionId: update.stripeSubscriptionId,
      stripeCustomerId: update.stripeCustomerId,
      periodStart: update.periodStart?.toISOString() ?? null,
      periodEnd: update.periodEnd?.toISOString() ?? null,
    }).catch((enqueueErr) => {
      console.error("[ODESSEUS_RETRY] failed to enqueue live_membership_sync", enqueueErr);
    });
    await logWebhookEvent({
      stripeEventId: event.id,
      eventType: event.type,
      outcome: "errored",
      httpStatus: 500,
      userId: target.userId,
      sku: target.sku,
      reason: "Live membership sync failed.",
    });
    return NextResponse.json({ error: "Could not sync Live membership." }, { status: 500 });
  }
}

// Lifecycle events (updated/deleted) sync subscription status only — credits
// are granted exclusively by the money-verified invoice.paid path. A deleted
// subscription is recorded as canceled so the org stops accruing quota.
// Subscription objects in this API version carry no current_period timestamps,
// so status-only sync passes null periods; the RPC's upsert coalesces them with
// the paid period recorded by invoice.paid instead of wiping it.
async function handleSubscriptionLifecycle(
  subscription: Stripe.Subscription,
  eventType: "customer.subscription.updated" | "customer.subscription.deleted",
  event: Stripe.Event
) {
  const liveTarget = liveSubscriptionTarget(
    subscription.metadata,
    subscriptionPeriodUnitAmount(subscription)
  );
  if (!liveTarget) {
    await logWebhookEvent({
      stripeEventId: event.id,
      eventType: event.type,
      outcome: "ignored",
      httpStatus: 200,
      reason: "Subscription is not an Odesseus Live subscription.",
    });
    return NextResponse.json({ received: true });
  }

  // A deleted subscription is recorded as canceled, which still grants access
  // until the paid period ends; anything else keeps Stripe's own status.
  const liveStatus =
    eventType === "customer.subscription.deleted" ? "canceled" : subscription.status;
  const period = liveSubscriptionPeriod(subscription);
  return syncLiveMembership(
    liveTarget,
    {
      stripeSubscriptionId: subscription.id,
      stripeCustomerId:
        typeof subscription.customer === "string" ? subscription.customer : null,
      status: liveStatus,
      periodStart: period.start,
      periodEnd: period.end,
    },
    event
  );
}

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    await logWebhookEvent({
      stripeEventId: null,
      eventType: null,
      outcome: "errored",
      httpStatus: 500,
      reason: "Webhook is not configured.",
    });
    return NextResponse.json({ error: "Webhook is not configured." }, { status: 500 });
  }

  const body = await request.text();
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    await logWebhookEvent({
      stripeEventId: null,
      eventType: null,
      outcome: "rejected",
      httpStatus: 400,
      reason: "Missing signature.",
    });
    return NextResponse.json({ error: "Missing signature." }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature, webhookSecret);
  } catch {
    await logWebhookEvent({
      stripeEventId: null,
      eventType: null,
      outcome: "rejected",
      httpStatus: 400,
      reason: "Invalid signature.",
    });
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  if (event.type === "invoice.paid") {
    return handleInvoicePaid(event.data.object as Stripe.Invoice, event);
  }

  if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    return handleSubscriptionLifecycle(event.data.object as Stripe.Subscription, event.type, event);
  }

  if (event.type !== "checkout.session.completed") {
    await logWebhookEvent({
      stripeEventId: event.id,
      eventType: event.type,
      outcome: "ignored",
      httpStatus: 200,
      reason: "Event type has no fulfillment path.",
    });
    return NextResponse.json({ received: true });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  if (session.payment_status !== "paid") {
    await logWebhookEvent({
      stripeEventId: event.id,
      eventType: event.type,
      outcome: "ignored",
      httpStatus: 200,
      reason: "Checkout session was not paid.",
    });
    return NextResponse.json({ received: true });
  }

  const userId = session.metadata?.odesseus_user_id;
  const sku = session.metadata?.sku as BillingSku | undefined;
  if (!userId || !sku || !billingCatalog[sku]) {
    await logWebhookEvent({
      stripeEventId: event.id,
      eventType: event.type,
      outcome: "rejected",
      httpStatus: 400,
      userId: userId ?? null,
      sku: sku ?? null,
      reason: "Invalid checkout metadata.",
    });
    return NextResponse.json({ error: "Invalid checkout metadata." }, { status: 400 });
  }

  const item = billingCatalog[sku];

  // The checkout session is created by our server with the catalog price and
  // quantity 1 (mode: "payment"), but the webhook is the enforcement point:
  // a session whose charged amount or currency does not match the sellable
  // catalog must fail closed instead of crediting the catalog delta for a
  // different price. Mirrored by tests/integration/stripe-fulfillment.test.ts.
  const charged = session.amount_total;
  const currency = session.currency ?? "usd";
  if (charged !== item.amountCents || currency !== "usd") {
    await logWebhookEvent({
      stripeEventId: event.id,
      eventType: event.type,
      outcome: "rejected",
      httpStatus: 400,
      userId,
      sku,
      reason: "Checkout amount or currency does not match the catalog.",
    });
    return NextResponse.json(
      { error: "Checkout amount or currency does not match the catalog." },
      { status: 400 }
    );
  }

  // A recurring Live plan is fulfilled into a live_memberships row by the
  // billing_events trigger, which needs the subscription id and the paid
  // period to do it. Fetching the period is best-effort: the trigger falls
  // back to the catalog's billing_period_days when it is absent, so a failed
  // lookup must not cost the customer their purchase.
  let liveSubscriptionMetadata: Record<string, string> = {};
  if ("planType" in item) {
    const subscriptionId =
      typeof session.subscription === "string" ? session.subscription : null;
    liveSubscriptionMetadata = { plan_type: item.planType };
    if (subscriptionId) liveSubscriptionMetadata.stripe_subscription_id = subscriptionId;

    if (subscriptionId) {
      try {
        const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
        const period = liveSubscriptionPeriod(subscription);
        if (period.start) {
          liveSubscriptionMetadata.current_period_start = period.start.toISOString();
        }
        if (period.end) {
          liveSubscriptionMetadata.current_period_end = period.end.toISOString();
        }
      } catch (lookupError) {
        // Recorded but not fatal: the catalog period fallback still grants a
        // correctly-bounded membership.
        console.error("[ODESSEUS_LIVE] could not read the subscription period", lookupError);
      }
    }
  }

  const supabase = createServiceClient();
  const { error } = await supabase.from("billing_events").insert({
    stripe_event_id: event.id,
    checkout_session_id: session.id,
    user_id: userId,
    credit_type: item.creditType,
    credit_delta: item.creditDelta,
    sku,
    amount_cents: charged,
    currency,
    stripe_customer_id: typeof session.customer === "string" ? session.customer : null,
    metadata: {
      payment_intent: typeof session.payment_intent === "string" ? session.payment_intent : null,
      ...liveSubscriptionMetadata,
    },
  });

  if (error) {
    if (error.code === "23505") {
      await logWebhookEvent({
        stripeEventId: event.id,
        eventType: event.type,
        outcome: "duplicate",
        httpStatus: 200,
        userId,
        sku,
        reason: "Duplicate delivery: purchase already fulfilled.",
      });
      return NextResponse.json({ received: true, duplicate: true });
    }
    await logWebhookEvent({
      stripeEventId: event.id,
      eventType: event.type,
      outcome: "errored",
      httpStatus: 500,
      userId,
      sku,
      reason: "Could not insert billing event.",
    });
    return NextResponse.json({ error: "Could not fulfill purchase." }, { status: 500 });
  }

  await logWebhookEvent({
    stripeEventId: event.id,
    eventType: event.type,
    outcome: "fulfilled",
    httpStatus: 200,
    userId,
    sku,
    checkoutSessionId: session.id,
    details: { creditType: item.creditType, creditDelta: item.creditDelta },
  });

  // Premium Live wire (2N): a fulfilled Live checkout earns one in-product
  // notice. Best-effort and deduped; never blocks the fulfillment above.
  if (item.creditType === "interview") {
    await notifyPremiumInterviewPurchased(supabase, {
      userId,
      sku,
      stripeEventId: event.id,
    });
  }

  return NextResponse.json({ received: true });
}
