import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Preview only: do not route new plan selections to the legacy checkout.
export async function GET(request: NextRequest) {
  const plan = request.nextUrl.searchParams.get("plan");
  if (request.nextUrl.searchParams.get("action") !== "interview" || (plan !== "single" && plan !== "monthly")) return NextResponse.redirect(new URL("/pricing", request.url));
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return NextResponse.redirect(new URL(data?.claims?.sub ? "/interviews" : "/signup", request.url));
}
