import { createServerFn } from "@tanstack/react-start";
import { requireAdmin } from "./admin-scope";
import { topUpInScope, topUpOwners } from "./topup-scope";
import { z } from "zod";
import { MIN_TOP_UP, roundMoney } from "@/lib/country";

export const MAX_TOP_UP = 5000;
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const requestTopUp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        amount: z
          .number()
          .finite()
          .min(MIN_TOP_UP, `Minimum top-up is $${MIN_TOP_UP}`)
          .max(MAX_TOP_UP, `Maximum top-up is $${MAX_TOP_UP}`)
          .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "At most 2 decimal places")
          .transform((n) => roundMoney(n)),
        currency: z.string().regex(/^[A-Z]{3}$/),
        notes: z.string().max(200).optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { accountCountry } = await import("./countries.server");
    const country = await accountCountry(context.supabase, context.userId);
    if (!country.walletEnabled) throw new Error("In-app wallet is coming soon");
    if (data.currency !== country.currency) throw new Error("Use your account country's currency");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("top_up_requests").insert({
      user_id: context.userId,
      amount: data.amount,
      currency: data.currency,
      notes: data.notes ?? null,
      status: "pending",
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listMyTopUps = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("top_up_requests")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const approveTopUp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const scope = await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: req, error: rErr } = await supabaseAdmin
      .from("top_up_requests")
      .select("*")
      .eq("id", data.id)
      .single();
    if (rErr || !req) throw new Error("Top-up request not found");
    const owners = await topUpOwners(supabaseAdmin, scope, [req.user_id]);
    if (!topUpInScope(scope, owners.get(req.user_id), req.currency)) throw new Error("Not authorized");
    if (req.status !== "pending") throw new Error("Top-up request is not pending");

    const { data: wallet, error: wErr } = await supabaseAdmin
      .from("wallets")
      .select("balance,currency")
      .eq("user_id", req.user_id)
      .maybeSingle();
    if (wErr) throw new Error(wErr.message);
    if (wallet && wallet.currency !== req.currency) throw new Error("Wallet currency differs; no currency conversion is performed");

    // Claim the request first so concurrent approvals cannot both credit the wallet.
    const { data: claimed, error: claimErr } = await supabaseAdmin
      .from("top_up_requests")
      .update({ status: "approved" })
      .eq("id", data.id)
      .eq("status", "pending")
      .select("id");
    if (claimErr) throw new Error(claimErr.message);
    if (!claimed || claimed.length === 0) throw new Error("Top-up request is not pending");

    if (wallet) {
      const { error } = await supabaseAdmin
        .from("wallets")
        .update({ balance: wallet.balance + req.amount, updated_at: new Date().toISOString() })
        .eq("user_id", req.user_id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("wallets").insert({
        user_id: req.user_id,
        balance: req.amount,
        currency: req.currency,
      });
      if (error) throw new Error(error.message);
    }

    await supabaseAdmin.from("wallet_transactions").insert({
      user_id: req.user_id,
      amount: req.amount,
      currency: req.currency,
      description: "Wallet top-up",
      kind: "credit",
    });

    return { ok: true };
  });

export const listPendingTopUps = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let query = supabaseAdmin
      .from("top_up_requests")
      .select("id,user_id,amount,currency,notes,status,created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(200);
    if (scope !== null) {
      // Narrow by currency before the limit, so requests elsewhere cannot crowd out this admin's own.
      const { data: countries, error: countryError } = await supabaseAdmin.from("countries").select("currency").in("code", [...scope]);
      if (countryError) throw new Error(countryError.message);
      query = query.in("currency", (countries ?? []).map((c) => c.currency));
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    const owners = await topUpOwners(supabaseAdmin, scope, rows.map((r) => r.user_id));
    return rows.filter((r) => topUpInScope(scope, owners.get(r.user_id), r.currency));
  });
