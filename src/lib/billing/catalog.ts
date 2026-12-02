// Candidate billing surface for the current pricing contract.
//
// Apply submissions are wallet debits at a per-mode rate — Standard Apply
// 39¢ and Smart Apply 99¢ per verified successful submission — never a
// checkout SKU. Candidates preload a monetary wallet through the wallet_*
// top-up SKUs below; the debit is applied server-side by the atomic
// finalization RPC only after the submission is verified as successful.
//
// The two apply rates are mirrored by the USD_US reference prices in
// pricing_prices, which is what the finalization RPC actually reads. A static
// test pins this file to those rows so the advertised rate and the charged
// rate can never drift.
//
// Odesseus Live is NOT advertised on the public marketing site. These SKUs
// exist for the authenticated interview workflow: live_single is a one-time
// session purchase, and the three *_monthly / *_annual SKUs are recurring
// entitlements fulfilled into a live_memberships row.

export const applyRates = {
  standard: {
    label: "Standard Apply",
    description: "One verified successful submission across supported job boards and employer career sites",
    amountCents: 39,
    creditType: "standard_apply" as const,
  },
  smart: {
    label: "Smart Apply",
    description: "One verified successful submission with deeper automation for multi-page applications",
    amountCents: 99,
    creditType: "smart_apply" as const,
  },
} as const;

export type ApplyMode = keyof typeof applyRates;

export type BillingSku = keyof typeof billingCatalog;

export const billingCatalog = {
  wallet_10: { label: "Wallet top-up — $10", description: "Add $10 to your wallet for Standard and Smart Apply submissions", amountCents: 1000, creditType: "wallet_topup" as const, creditDelta: 1000 },
  wallet_20: { label: "Wallet top-up — $20", description: "Add $20 to your wallet for Standard and Smart Apply submissions", amountCents: 2000, creditType: "wallet_topup" as const, creditDelta: 2000 },
  wallet_50: { label: "Wallet top-up — $50", description: "Add $50 to your wallet for Standard and Smart Apply submissions", amountCents: 5000, creditType: "wallet_topup" as const, creditDelta: 5000 },
  // Every Live SKU records credit_type "interview": that is the only
  // non-wallet value billing_events_credit_type_check admits, and live_single
  // genuinely is a discrete-pass grant. The recurring plans keep the same
  // value only to satisfy that CHECK plus billing_events_credit_delta_check —
  // odesseus_private.fulfill_billing_event branches on the product key for
  // those and writes a live_memberships row instead of a credit transaction,
  // so their creditDelta is never applied to interview_passes.
  live_single: { label: "Live — single interview", description: "One Odesseus Live interview session", amountCents: 1499, creditType: "interview" as const, creditDelta: 1, billing: "one_time" as const },
  live_monthly: { label: "Live — monthly", description: "Personal Live access, billed monthly", amountCents: 1999, creditType: "interview" as const, creditDelta: 1, billing: "recurring" as const, planType: "monthly" as const },
  live_personal_annual: { label: "Live — personal annual", description: "Personal Live access for 12 months", amountCents: 9900, creditType: "interview" as const, creditDelta: 1, billing: "recurring" as const, planType: "personal_annual" as const },
  live_share_annual: { label: "Live Share — annual", description: "Personal Live access for 12 months, plus secure Guest Live Access links you can share", amountCents: 49900, creditType: "interview" as const, creditDelta: 1, billing: "recurring" as const, planType: "share_annual" as const },
} as const;

/** Live SKUs, in the order the interview workflow presents them. */
export const liveSkus = [
  "live_single",
  "live_monthly",
  "live_personal_annual",
  "live_share_annual",
] as const satisfies readonly BillingSku[];

export type LiveSku = (typeof liveSkus)[number];

/*
 * There is deliberately no guest allowance constant here.
 *
 * An earlier `LIVE_SHARE_GUEST_LIMIT = 10` existed and was load-bearing: the
 * database refused an eleventh activation, and this was the TypeScript mirror of
 * `live_memberships.guest_limit` so the UI and the enforcement could be checked
 * against each other. The approved Live Share model has no guest cap, so there
 * is no ceiling to mirror and nothing for a static test to pin.
 *
 * What authorizes guest link generation is the entitlement, not a number:
 *
 *   canGenerateGuestLinks(row) => row.has_access
 *                                  && row.is_owner
 *                                  && row.plan === 'share_annual'
 *
 * and the per-token rate limits in the token-scoped guest routes are abuse
 * protection, not a commercial quota. If a guest allowance is ever reintroduced,
 * it needs a product decision and a database enforcement point -- not a constant
 * in this file that the UI happens to display.
 */

/**
 * Fair-use ceiling for time-boxed Live access.
 *
 * The authoritative values are the fair_use_sessions / fair_use_window_days
 * entries in pricing_products.metadata, copied onto live_memberships at grant
 * time. These are the mirror used for display and for pre-flight checks only;
 * the database never reads this constant.
 */
export const LIVE_FAIR_USE = {
  sessions: 20,
  windowDays: 30,
} as const;

