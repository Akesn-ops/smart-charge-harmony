import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Role = z.enum(["driver", "host"]);

/** Whether the caller already pressed "Tell me when it's ready". Reads only their own row. */
export const getMyWalletInterest = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("wallet_interest").select("role").eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error(error.message);
    return { registered: !!data };
  });

/** Records interest in in-app payments; one row per user, country taken from their profile. */
export const setMyWalletInterest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ role: Role }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin.from("profiles").select("country").eq("id", context.userId).maybeSingle();
    const country = profile?.country && /^[A-Z]{2}$/.test(profile.country) ? profile.country : null;
    const { error } = await supabaseAdmin
      .from("wallet_interest")
      .upsert({ user_id: context.userId, role: data.role, country }, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { registered: true };
  });

/** Admin only: how many people wait for in-app payments, per country and role. */
export const adminWalletInterestCounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || isAdmin !== true) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("wallet_interest").select("role,country").limit(10000);
    if (error) throw new Error(error.message);
    const byCountry: Record<string, { driver: number; host: number }> = {};
    for (const r of data ?? []) {
      const key = r.country ?? "??";
      const row = (byCountry[key] ??= { driver: 0, host: 0 });
      if (r.role === "host") row.host += 1;
      else row.driver += 1;
    }
    return { total: data?.length ?? 0, byCountry };
  });
