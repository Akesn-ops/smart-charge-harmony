import { createFileRoute } from "@tanstack/react-router";
import { exchangeCode, mpConfig, saveGrant } from "@/lib/mercadopago.server";
import { MP_OAUTH_CALLBACK_PATH } from "@/lib/mercadopago";

/* eslint-disable @typescript-eslint/no-explicit-any */

const STATE_MAX_AGE_MS = 15 * 60_000;

function back(origin: string, result: "connected" | "error") {
  return Response.redirect(`${origin}/host/earnings?mp=${result}`, 302);
}

// Mercado Pago sends the host here after they authorise Wasla (Split de Pagos 1:1, OAuth).
export const Route = createFileRoute("/api/mp/oauth-callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        if (!code || !state) return back(url.origin, "error");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as any;
        // One use only: the state is deleted as it is read.
        const { data: row } = await db.from("mp_oauth_states").delete().eq("state", state).select("user_id,country,created_at").maybeSingle();
        if (!row || Date.now() - Date.parse(row.created_at) > STATE_MAX_AGE_MS) return back(url.origin, "error");
        const cfg = mpConfig(row.country);
        if (!cfg) return back(url.origin, "error");
        try {
          const grant = await exchangeCode(cfg, code, `${url.origin}${MP_OAUTH_CALLBACK_PATH}`);
          await saveGrant(db, cfg, row.user_id, grant);
          return back(url.origin, "connected");
        } catch (error) {
          console.error("[mp] oauth exchange failed", error instanceof Error ? error.message : error);
          return back(url.origin, "error");
        }
      },
    },
  },
});
