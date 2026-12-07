import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { restrictToScope, requireAdmin } from "./admin-scope";
export const listAdminPaymentSessions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Regional admins see only sessions on chargers of their countries.
    const scope = await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await restrictToScope(
      supabaseAdmin.from("charging_sessions").select(scope === null ? "id,payment_method,final_cost,currency,status,created_at,chargers(name)" : "id,payment_method,final_cost,currency,status,created_at,chargers!inner(name,country)").eq("status", "settled"),
      scope,
      "chargers.country",
    ).order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as { id: string; payment_method: string | null; final_cost: number | null; currency: string; status: string; created_at: string; chargers: { name: string } | null }[];
  });
