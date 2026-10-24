import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ACCOUNT_INTENTS } from "./account-intent";

export const getAccountIntent = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("account_intents").select("intent")
      .eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error("Account unavailable");
    return { intent: z.enum(ACCOUNT_INTENTS).nullable().parse(data?.intent ?? null) };
  });

export const saveAccountIntent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ intent: z.enum(ACCOUNT_INTENTS) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("account_intents").upsert({
      user_id: context.userId, intent: data.intent, updated_at: new Date().toISOString(),
    });
    if (error) throw new Error("Could not save account choice");
    return { intent: data.intent };
  });