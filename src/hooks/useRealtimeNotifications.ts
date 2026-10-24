import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Refresh mode-local screens silently; user-opened bell owns event messages. */
export function useRealtimeNotifications(role: "driver" | "host") {
  const qc = useQueryClient();
  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    void supabase.auth.getUser().then(({ data }) => {
      const userId = data.user?.id;
      if (!userId || cancelled) return;
      channel = supabase.channel(`rt-notify-${role}-${userId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () => { void qc.invalidateQueries({ queryKey: ["notifications", userId, role] }); })
        .on("postgres_changes", { event: "*", schema: "public", table: "charger_power_status" }, () => { void qc.invalidateQueries({ queryKey: ["charger-power"] }); })
        .on("postgres_changes", { event: "*", schema: "public", table: "reservations", ...(role === "driver" ? { filter: `driver_id=eq.${userId}` } : {}) }, () => { void qc.invalidateQueries(); })
        .on("postgres_changes", { event: "*", schema: "public", table: "charging_sessions" }, () => { void qc.invalidateQueries(); })
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chargers" }, () => { void qc.invalidateQueries(); })
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "wallet_transactions", filter: `user_id=eq.${userId}` }, () => { void qc.invalidateQueries(); })
        .subscribe();
    });
    return () => { cancelled = true; if (channel) void supabase.removeChannel(channel); };
  }, [role, qc]);
}
