import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PATH_MAX, REF_CODE_RE, UTM_MAX } from "@/lib/attribution";

const CODE_LENGTH = 8;
const CODE_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
/** A campaign touch recorded slightly after account creation still counts (clock skew, slow redirects). */
const SIGNUP_GRACE_MS = 15 * 60_000;

function randomCode() {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  // 256 % 36 bias is negligible for share codes; uniqueness is enforced by the database.
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

/** Returns the caller's personal share code, creating it on first use. */
export const getMyReferralCode = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const existing = async () => {
      const { data, error } = await supabaseAdmin
        .from("referral_codes")
        .select("code")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data?.code ?? null;
    };
    const found = await existing();
    if (found) return { code: found };
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = randomCode();
      const { error } = await supabaseAdmin
        .from("referral_codes")
        .insert({ user_id: context.userId, code });
      if (!error) return { code };
      if (error.code !== "23505") throw new Error(error.message);
      // Unique clash: either another request created this user's code, or the code is taken.
      const raced = await existing();
      if (raced) return { code: raced };
    }
    throw new Error("Could not create a share code. Try again.");
  });

const optionalText = z
  .string()
  .trim()
  .max(UTM_MAX)
  .nullable()
  .optional()
  .transform((v) => (v ? v : null));

const attributionSchema = z.object({
  utm_source: optionalText,
  utm_medium: optionalText,
  utm_campaign: optionalText,
  ref_code: z
    .string()
    .trim()
    .toLowerCase()
    .nullable()
    .optional()
    .transform((v) => (v && REF_CODE_RE.test(v) ? v : null)),
  landing_path: z
    .string()
    .trim()
    .max(PATH_MAX)
    .nullable()
    .optional()
    .transform((v) => (v && v.startsWith("/") ? v : null)),
  first_seen_at: z.string().datetime(),
});

/**
 * Stores the browser's first campaign touch for the caller once. Only touches seen before the
 * account was created count; an existing row is never overwritten. Safe to call repeatedly.
 */
export const recordSignupAttribution = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => attributionSchema.parse(raw))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserById(
      context.userId,
    );
    if (userError || !userData.user) throw new Error("Not authorized");
    const createdMs = Date.parse(userData.user.created_at);
    const seenMs = Math.min(Date.parse(data.first_seen_at), Date.now());
    if (!Number.isFinite(createdMs) || seenMs > createdMs + SIGNUP_GRACE_MS)
      return { stored: false };

    let ref = data.ref_code;
    if (ref) {
      const { data: owner } = await supabaseAdmin
        .from("referral_codes")
        .select("user_id")
        .eq("code", ref)
        .maybeSingle();
      if (owner?.user_id === context.userId) ref = null;
    }
    if (!data.utm_source && !data.utm_medium && !data.utm_campaign && !ref)
      return { stored: false };

    const { error } = await supabaseAdmin.from("signup_attribution").upsert(
      {
        user_id: context.userId,
        utm_source: data.utm_source,
        utm_medium: data.utm_medium,
        utm_campaign: data.utm_campaign,
        ref_code: ref,
        landing_path: data.landing_path,
        first_seen_at: new Date(seenMs).toISOString(),
      },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
    if (error) throw new Error(error.message);
    return { stored: true };
  });
