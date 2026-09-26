import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const requestTopUp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        amount: z.number().int().min(1000),
        currency: z.string().length(3),
        notes: z.string().max(200).optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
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
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: req, error: rErr } = await supabaseAdmin
      .from("top_up_requests")
      .select("*")
      .eq("id", data.id)
      .single();
    if (rErr || !req) throw new Error("Top-up request not found");
    if (req.status !== "pending") throw new Error("Top-up request is not pending");

    const { data: wallet, error: wErr } = await supabaseAdmin
      .from("wallets")
      .select("balance")
      .eq("user_id", req.user_id)
      .maybeSingle();
    if (wErr) throw new Error(wErr.message);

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

    const { error } = await supabaseAdmin
      .from("top_up_requests")
      .update({ status: "approved" })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
