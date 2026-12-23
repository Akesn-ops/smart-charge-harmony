import { createFileRoute } from "@tanstack/react-router";
import { getPayment, mpConfig, sellerToken, verifyWebhook } from "@/lib/mercadopago.server";

/* eslint-disable @typescript-eslint/no-explicit-any */

const ok = () => new Response(null, { status: 200 });

// Mercado Pago payment notifications. Only signed notifications are trusted, and the payment's state is
// always read back from Mercado Pago itself, never taken from the notification body.
export const Route = createFileRoute("/api/mp/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const cfg = mpConfig(url.searchParams.get("country"));
        if (!cfg?.webhookSecret) return new Response(null, { status: 404 });
        const body = (await request.json().catch(() => ({}))) as any;
        const type = url.searchParams.get("type") ?? body?.type;
        const dataId = url.searchParams.get("data.id") ?? (body?.data?.id != null ? String(body.data.id) : null);
        if (!(await verifyWebhook(cfg.webhookSecret, request.headers, dataId))) return new Response(null, { status: 401 });
        if (type !== "payment" || !dataId) return ok();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as any;
        const sellerMpId = body?.user_id != null ? Number(body.user_id) : null;
        if (!sellerMpId) return ok();
        const { data: seller } = await db.from("mp_seller_accounts").select("user_id").eq("country", cfg.country).eq("mp_user_id", sellerMpId).maybeSingle();
        if (!seller) return ok();
        try {
          const payment = await getPayment(await sellerToken(db, cfg, seller.user_id), dataId);
          if (payment.reference) {
            await db
              .from("mp_payments")
              .update({ payment_id: dataId, status: payment.status, status_detail: payment.detail, updated_at: new Date().toISOString() })
              .eq("id", payment.reference)
              .eq("seller_id", seller.user_id);
          }
        } catch (error) {
          console.error("[mp] webhook lookup failed", error instanceof Error ? error.message : error);
          // Ask Mercado Pago to retry later.
          return new Response(null, { status: 500 });
        }
        return ok();
      },
    },
  },
});
