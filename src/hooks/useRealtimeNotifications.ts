import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatUsd } from "@/lib/country";

type Role = "driver" | "host";

/**
 * Subscribes to Postgres change events (RLS-scoped) and surfaces toasts for:
 * - reservation status changes (confirmed / rejected / cancelled) + new host requests
 * - payments received (driver debit + host payout via wallet_transactions)
 * - charger status changes (availability / price)
 * Also invalidates react-query caches so open screens refresh instantly.
 */
export function useRealtimeNotifications(role: Role) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const start = async () => {
      const { data } = await supabase.auth.getUser();
      const userId = data.user?.id;
      if (!userId || cancelled) return;

      const refresh = () => {
        void queryClient.invalidateQueries();
      };

      channel = supabase
        .channel(`rt-notify-${role}-${userId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "charger_power_status" }, () => {
          void queryClient.invalidateQueries({ queryKey: ["charger-power"] });
        })
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "reservations" },
          (payload) => {
            const row = payload.new as { driver_id?: string };
            refresh();
            if (role === "host" && row.driver_id !== userId) {
              toast.info(t("realtime.reservation_new"));
            }
          },
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "reservations" },
          (payload) => {
            const next = payload.new as { status?: string; driver_id?: string };
            const prev = payload.old as { status?: string } | null;
            refresh();
            if (next.status === prev?.status) return;
            if (role === "driver" && next.driver_id !== userId) return;
            if (next.status === "confirmed") toast.success(t("realtime.reservation_confirmed"));
            else if (next.status === "rejected") toast.error(t("realtime.reservation_rejected"));
            else if (next.status === "cancelled") toast.warning(t("realtime.reservation_cancelled"));
            else if (next.status === "completed") toast.success(t("realtime.reservation_completed"));
          },
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "payments", filter: `user_id=eq.${userId}` },
          (payload) => {
            const row = payload.new as { status?: string; amount?: number; currency?: string };
            refresh();
            if (row.status === "succeeded") {
              toast.success(
                t("realtime.payment_received", {
                  amount: formatUsd(Number(row.amount ?? 0)),
                  currency: row.currency ?? "USD",
                }),
              );
            }
          },
        )
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "wallet_transactions",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const row = payload.new as { kind?: string; amount?: number; currency?: string };
            refresh();
            if (role === "host" && row.kind === "credit") {
              toast.success(
                t("realtime.payout_received", {
                  amount: formatUsd(Number(row.amount ?? 0)),
                  currency: row.currency ?? "USD",
                }),
              );
            }
          },
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "chargers" },
          async (payload) => {
            const next = payload.new as {
              id?: string;
              host_id?: string | null;
              name?: string;
              is_available?: boolean;
              price_per_kwh?: number;
            };
            const prev = payload.old as {
              is_available?: boolean;
              price_per_kwh?: number;
            } | null;
            refresh();
            // Toasts only for chargers the user hosts or has an open booking at.
            if (next.host_id !== userId) {
              if (!next.id) return;
              const { data: booked } = await supabase
                .from("reservations")
                .select("id")
                .eq("driver_id", userId)
                .eq("charger_id", next.id)
                .in("status", ["pending", "confirmed"])
                .limit(1);
              if (cancelled || !booked?.length) return;
            }
            const name = next.name ?? "";
            if (prev && next.is_available !== prev.is_available) {
              if (next.is_available) toast.success(t("realtime.charger_available", { name }));
              else toast.warning(t("realtime.charger_unavailable", { name }));
            } else if (prev && Number(next.price_per_kwh) !== Number(prev.price_per_kwh)) {
              toast.info(
                t("realtime.charger_price", {
                  name,
                  price: formatUsd(Number(next.price_per_kwh ?? 0)),
                }),
              );
            }
          },
        )
        .subscribe();
    };

    void start();

    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [role, queryClient, t]);
}
