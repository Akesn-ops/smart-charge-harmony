import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getChargerDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid(), editing: z.boolean().default(false) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: charger, error } = await context.supabase.from("chargers").select("id,host_id,photo_url,approval_status,visibility").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!charger || (data.editing ? charger.host_id !== context.userId : charger.approval_status !== "approved" || charger.visibility !== "public")) throw new Error("Not authorized");
    const { data: details, error: detailError } = await context.supabase.from("charger_details").select("photo_paths,access_note").eq("charger_id", data.id).maybeSingle();
    if (detailError) throw new Error(detailError.message);
    const paths = details?.photo_paths ?? (charger.photo_url ? [charger.photo_url] : []);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const privatePaths = paths.filter((p) => !/^https?:\/\//.test(p));
    const { data: urls, error: signError } = await supabaseAdmin.storage.from("charger-photos").createSignedUrls(privatePaths, 3600);
    if (privatePaths.length && signError) throw new Error(signError.message);
    const signed = new Map((urls ?? []).map((p) => [p.path, p.signedUrl]));
    const photos = paths.map((path) => ({ path: data.editing ? path : undefined, url: /^https?:\/\//.test(path) ? path : signed.get(path) ?? null }));
    let hostFirstName: string | null = null;
    if (charger.host_id && !data.editing) {
      // Only this visible charger's host first name is returned, never their profile or contact details.
      const { data: host } = await supabaseAdmin.from("profiles").select("full_name").eq("id", charger.host_id).maybeSingle();
      hostFirstName = host?.full_name?.trim().split(/\s+/)[0] ?? null;
    }
    const { data: review, error: reviewError } = await context.supabase.from("reviews").select("rating,comment,created_at").eq("charger_id", data.id).eq("author_role", "driver").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (reviewError) throw new Error(reviewError.message);
    return { photos, accessNote: details?.access_note ?? "", hostFirstName, review };
  });

export const saveChargerDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid(), photoPaths: z.array(z.string().min(1).max(300)).min(1).max(4), accessNote: z.string().trim().max(500) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: charger, error } = await context.supabase.from("chargers").select("id,host_id,photo_url").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!charger || charger.host_id !== context.userId) throw new Error("Not authorized");
    if (new Set(data.photoPaths).size !== data.photoPaths.length) throw new Error("Duplicate photos");
    const { data: old, error: oldError } = await context.supabase.from("charger_details").select("photo_paths").eq("charger_id", data.id).maybeSingle();
    if (oldError) throw new Error(oldError.message);
    const existing = new Set(old?.photo_paths ?? (charger.photo_url ? [charger.photo_url] : []));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    for (const path of data.photoPaths) {
      if (existing.has(path)) continue;
      if (!path.startsWith(`${context.userId}/`) || path.includes("..") || path.includes("://")) throw new Error("Invalid photo");
      const { data: files, error: fileError } = await supabaseAdmin.storage.from("charger-photos").list(context.userId, { search: path.slice(context.userId.length + 1) });
      if (fileError || !files?.some((file) => `${context.userId}/${file.name}` === path)) throw new Error("Upload a photo of the charger first.");
    }
    const first = data.photoPaths[0];
    if (!first) throw new Error("Upload a photo of the charger first.");
    const { error: updateError } = await supabaseAdmin.from("chargers").update({ photo_url: first }).eq("id", data.id).eq("host_id", context.userId);
    if (updateError) throw new Error(updateError.message);
    const { error: detailsError } = await supabaseAdmin.from("charger_details").upsert({ charger_id: data.id, photo_paths: data.photoPaths, access_note: data.accessNote, updated_at: new Date().toISOString() });
    if (detailsError) throw new Error(detailsError.message);
    return { ok: true };
  });