import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const submitReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        session_id: z.string().uuid(),
        rating: z.number().int().min(1).max(5),
        comment: z.string().max(500).optional(),
        author_role: z.enum(["driver", "host"]),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: s, error } = await supabase
      .from("charging_sessions")
      .select("id,charger_id,driver_id,chargers(host_id)")
      .eq("id", data.session_id)
      .single();
    if (error || !s) throw new Error("Session not found");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hostId = (s.chargers as any)?.host_id as string;
    if (data.author_role === "driver" && s.driver_id !== userId) throw new Error("Not authorized to review this session");
    if (data.author_role === "host" && hostId !== userId) throw new Error("Not authorized to review this session");
    const target = data.author_role === "driver" ? hostId : s.driver_id;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: iErr } = await supabaseAdmin.from("reviews").insert({
      charger_id: s.charger_id,
      driver_id: s.driver_id,
      author_id: userId,
      author_role: data.author_role,
      target_user_id: target,
      session_id: s.id,
      rating: data.rating,
      comment: data.comment ?? null,
    });
    if (iErr) throw new Error(iErr.message);
    return { ok: true };
  });
