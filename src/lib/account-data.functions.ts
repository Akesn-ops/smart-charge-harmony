import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import en from "@/i18n/locales/en.json";
import fr from "@/i18n/locales/fr.json";
import ar from "@/i18n/locales/ar.json";
import es from "@/i18n/locales/es.json";

/** Confirmation words accepted for account deletion, one per UI language. */
export const DELETE_CONFIRM_WORDS = [en, fr, ar, es].map((l) => l.your_data.confirm_word);

/** Reservations that are still running or about to run block deletion so nobody is left mid-booking. */
const BUSY_RESERVATION = ["confirmed", "active"];
/** Sessions not yet settled block deletion so payment can still be completed by both sides. */
const BUSY_SESSION = ["active", "stopped", "awaiting_payment"];

async function ownChargerIds(client: SupabaseClient<Database>, userId: string) {
  const { data, error } = await client.from("chargers").select("id").eq("host_id", userId);
  if (error) throw new Error(error.message);
  return ((data ?? []) as { id: string }[]).map((c) => c.id);
}

/**
 * Returns every row that belongs to the caller as one JSON document. Reads go through the
 * caller's own client (RLS) and are additionally filtered by the caller's id, so other people's
 * rows — e.g. bookings drivers made at the caller's chargers — are never included.
 */
export const exportMyData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const read = async <T>(
      label: string,
      query: PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
    ) => {
      const { data, error } = await query;
      if (error) {
        console.error(`data export: ${label} skipped:`, error.message);
        return [] as T[];
      }
      return data ?? [];
    };
    const chargerIds = await ownChargerIds(supabase, userId);
    const [
      profile,
      roles,
      chargers,
      chargerDetails,
      favorites,
      bookings,
      sessions,
      payments,
      wallets,
      walletTransactions,
      topUps,
      supportRequests,
      reviews,
      notifications,
    ] = await Promise.all([
      read("profile", supabase.from("profiles").select("*").eq("id", userId)),
      read("roles", supabase.from("user_roles").select("role,created_at").eq("user_id", userId)),
      read("chargers", supabase.from("chargers").select("*").eq("host_id", userId)),
      chargerIds.length
        ? read(
            "charger details",
            supabase.from("charger_details").select("*").in("charger_id", chargerIds),
          )
        : Promise.resolve([]),
      read("favorites", supabase.from("favorites").select("*").eq("driver_id", userId)),
      read(
        "bookings",
        supabase.from("reservations").select("*").eq("driver_id", userId).order("start_at"),
      ),
      read(
        "sessions",
        supabase.from("charging_sessions").select("*").eq("driver_id", userId).order("started_at"),
      ),
      read(
        "payments",
        supabase.from("payments").select("*").eq("user_id", userId).order("created_at"),
      ),
      read("wallets", supabase.from("wallets").select("*").eq("user_id", userId)),
      read(
        "wallet transactions",
        supabase.from("wallet_transactions").select("*").eq("user_id", userId).order("created_at"),
      ),
      read(
        "top-ups",
        supabase.from("top_up_requests").select("*").eq("user_id", userId).order("created_at"),
      ),
      read(
        "support requests",
        supabase.from("support_requests").select("*").eq("user_id", userId).order("created_at"),
      ),
      read(
        "reviews",
        supabase
          .from("reviews")
          .select("*")
          .or(`author_id.eq.${userId},driver_id.eq.${userId}`)
          .order("created_at"),
      ),
      read(
        "notifications",
        supabase.from("notifications").select("*").eq("user_id", userId).order("created_at"),
      ),
    ]);
    const requestIds = (supportRequests as { id: string }[]).map((r) => r.id);
    // Replies on the caller's own requests; staff identities are left out.
    const supportReplies = requestIds.length
      ? await read(
          "support replies",
          supabase
            .from("support_replies")
            .select("id,request_id,body,is_admin,created_at")
            .in("request_id", requestIds)
            .order("created_at"),
        )
      : [];
    // Growth tables have no browser grants; read them server-side, filtered strictly by the caller's id.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [accountIntent, referralCodes, signupAttribution] = await Promise.all([
      read("account intent", supabaseAdmin.from("account_intents").select("intent,updated_at").eq("user_id", userId)),
      read(
        "referral codes",
        supabaseAdmin.from("referral_codes").select("code,created_at").eq("user_id", userId),
      ),
      read(
        "signup attribution",
        supabaseAdmin
          .from("signup_attribution")
          .select(
            "ref_code,utm_source,utm_medium,utm_campaign,landing_path,first_seen_at,created_at",
          )
          .eq("user_id", userId),
      ),
    ]);
    return {
      exported_at: new Date().toISOString(),
      user_id: userId,
      email: context.claims?.email ?? null,
      profile: profile[0] ?? null,
      roles,
      chargers,
      charger_details: chargerDetails,
      favorites,
      bookings,
      charging_sessions: sessions,
      payments,
      wallets,
      wallet_transactions: walletTransactions,
      top_up_requests: topUps,
      support_requests: supportRequests,
      support_replies: supportReplies,
      reviews,
      notifications,
      referral_codes: referralCodes,
      signup_attribution: signupAttribution,
      account_intent: accountIntent[0] ?? null,
    };
  });

/**
 * Closes the caller's account without destroying money records. Personal details, photos,
 * favourites, support conversations and review text are removed; chargers are unpublished;
 * settled sessions, payments, wallet rows and payouts stay untouched for accounting. The auth
 * user is soft-deleted only, because hard deletion would cascade into those records.
 */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z.object({ confirm: z.string().trim().min(1).max(40) }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const typed = data.confirm.toLocaleUpperCase();
    if (!DELETE_CONFIRM_WORDS.some((w) => w.toLocaleUpperCase() === typed))
      throw new Error("Confirmation word does not match");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const fail = (label: string, error: { message: string } | null) => {
      if (error) throw new Error(`${label}: ${error.message}`);
    };

    const chargerIds = await ownChargerIds(supabaseAdmin, userId);
    const nowIso = new Date().toISOString();

    // 1) Refuse while a booking or session is running, as driver or at the caller's chargers.
    const asDriver = await supabaseAdmin
      .from("reservations")
      .select("id", { count: "exact", head: true })
      .eq("driver_id", userId)
      .in("status", BUSY_RESERVATION)
      .gt("end_at", nowIso);
    fail("bookings", asDriver.error);
    const driverSessions = await supabaseAdmin
      .from("charging_sessions")
      .select("id", { count: "exact", head: true })
      .eq("driver_id", userId)
      .in("status", BUSY_SESSION);
    fail("sessions", driverSessions.error);
    let hostBusy = 0;
    if (chargerIds.length) {
      const asHost = await supabaseAdmin
        .from("reservations")
        .select("id", { count: "exact", head: true })
        .in("charger_id", chargerIds)
        .in("status", BUSY_RESERVATION)
        .gt("end_at", nowIso);
      fail("bookings", asHost.error);
      const hostSessions = await supabaseAdmin
        .from("charging_sessions")
        .select("id", { count: "exact", head: true })
        .in("charger_id", chargerIds)
        .in("status", BUSY_SESSION);
      fail("sessions", hostSessions.error);
      hostBusy = (asHost.count ?? 0) + (hostSessions.count ?? 0);
    }
    if ((asDriver.count ?? 0) + (driverSessions.count ?? 0) + hostBusy > 0)
      throw new Error("account_busy");

    // 2) Clear personal profile details; the row and country stay for settled records.
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("avatar_url")
      .eq("id", userId)
      .maybeSingle();
    fail(
      "profile",
      (
        await supabaseAdmin
          .from("profiles")
          .update({
            full_name: null,
            avatar_url: null,
            vehicle_make: null,
            vehicle_model: null,
            vehicle_battery_kwh: null,
            vehicle_connector: null,
          })
          .eq("id", userId)
      ).error,
    );

    // 3) Photos: the avatar folder and every charger photo under the caller's folder.
    const removeFolder = async (bucket: string, extra: string[]) => {
      const paths = new Set(extra.filter((p) => p.startsWith(`${userId}/`) && !p.includes("..")));
      const { data: files, error } = await supabaseAdmin.storage
        .from(bucket)
        .list(userId, { limit: 1000 });
      if (error) console.error(`account deletion: listing ${bucket} failed:`, error.message);
      for (const f of files ?? []) paths.add(`${userId}/${f.name}`);
      const all = [...paths];
      for (let i = 0; i < all.length; i += 100) {
        const { error: removeError } = await supabaseAdmin.storage
          .from(bucket)
          .remove(all.slice(i, i + 100));
        if (removeError)
          console.error(`account deletion: removing from ${bucket} failed:`, removeError.message);
      }
    };
    const avatarPath =
      profile?.avatar_url && !profile.avatar_url.includes("://") ? [profile.avatar_url] : [];
    await removeFolder("avatars", avatarPath);
    let chargerPhotos: string[] = [];
    if (chargerIds.length) {
      const [{ data: details }, { data: listed }] = await Promise.all([
        supabaseAdmin.from("charger_details").select("photo_paths").in("charger_id", chargerIds),
        supabaseAdmin.from("chargers").select("photo_url").in("id", chargerIds),
      ]);
      chargerPhotos = [
        ...(details ?? []).flatMap((d) => d.photo_paths),
        ...(listed ?? []).flatMap((c) => (c.photo_url ? [c.photo_url] : [])),
      ];
    }
    await removeFolder("charger-photos", chargerPhotos);

    // 4) Favourites.
    fail(
      "favorites",
      (await supabaseAdmin.from("favorites").delete().eq("driver_id", userId)).error,
    );

    // 5) Cancel open future bookings the caller made, and pending requests at their chargers.
    fail(
      "bookings",
      (
        await supabaseAdmin
          .from("reservations")
          .update({ status: "cancelled", cancelled_by: userId })
          .eq("driver_id", userId)
          .eq("status", "pending")
          .gt("end_at", nowIso)
      ).error,
    );
    if (chargerIds.length) {
      fail(
        "bookings",
        (
          await supabaseAdmin
            .from("reservations")
            .update({ status: "cancelled", cancelled_by: userId })
            .in("charger_id", chargerIds)
            .eq("status", "pending")
            .gt("end_at", nowIso)
        ).error,
      );
    }

    // 6) Support conversations.
    const { data: requests, error: requestError } = await supabaseAdmin
      .from("support_requests")
      .select("id")
      .eq("user_id", userId);
    fail("support", requestError);
    const requestIds = (requests ?? []).map((r) => r.id);
    if (requestIds.length) {
      fail(
        "support",
        (await supabaseAdmin.from("support_replies").delete().in("request_id", requestIds)).error,
      );
      fail(
        "support",
        (await supabaseAdmin.from("support_requests").delete().in("id", requestIds)).error,
      );
    }

    // 7) Reviews keep their rating; free text could identify the author, so it is removed.
    fail(
      "reviews",
      (
        await supabaseAdmin
          .from("reviews")
          .update({ comment: null })
          .or(`author_id.eq.${userId},driver_id.eq.${userId}`)
      ).error,
    );

    // 8) Chargers are unpublished, never deleted (sessions and payments point at them).
    if (chargerIds.length) {
      fail(
        "chargers",
        (
          await supabaseAdmin
            .from("chargers")
            .update({ visibility: "private", is_available: false, photo_url: null })
            .in("id", chargerIds)
        ).error,
      );
      fail(
        "chargers",
        (
          await supabaseAdmin
            .from("charger_details")
            .update({ photo_paths: [], access_note: "" })
            .in("charger_id", chargerIds)
        ).error,
      );
    }

    // 9) Personal notifications.
    const notificationsResult = await supabaseAdmin
      .from("notifications")
      .delete()
      .eq("user_id", userId);
    if (notificationsResult.error)
      console.error("account deletion: notifications kept:", notificationsResult.error.message);

    // 10) Invite code and signup attribution.
    fail(
      "referrals",
      (await supabaseAdmin.from("referral_codes").delete().eq("user_id", userId)).error,
    );
    fail(
      "referrals",
      (await supabaseAdmin.from("signup_attribution").delete().eq("user_id", userId)).error,
    );

    fail("account intent", (await supabaseAdmin.from("account_intents").delete().eq("user_id", userId)).error);

    // 11) Soft delete only: a hard delete would cascade into money records.
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId, true);
    fail("account", authError);

    // 12) Deletion log holds the date only.
    const { error: logError } = await supabaseAdmin.from("account_deletions").insert({});
    if (logError) console.error("account deletion log failed:", logError.message);
    return { ok: true };
  });

/** Admin-only deletion log: dates and counts, no identities. */
export const getAccountDeletionLog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || isAdmin !== true) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const days = new Map<string, number>();
    for (let page = 0; page < 50; page++) {
      const { data, error } = await supabaseAdmin
        .from("account_deletions")
        .select("deleted_on")
        .order("deleted_on", { ascending: false })
        .range(page * 1000, page * 1000 + 999);
      if (error) throw new Error(error.message);
      for (const row of data ?? []) days.set(row.deleted_on, (days.get(row.deleted_on) ?? 0) + 1);
      if (!data || data.length < 1000) break;
    }
    const byDay = [...days.entries()].map(([date, count]) => ({ date, count }));
    return { total: byDay.reduce((a, d) => a + d.count, 0), byDay };
  });
