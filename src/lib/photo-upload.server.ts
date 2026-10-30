import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** A photo path must be the caller's own, already uploaded file in the private charger-photos bucket. */
export async function assertOwnUpload(userId: string, path: string) {
  if (!path.startsWith(`${userId}/`) || path.includes("..") || path.includes("://")) throw new Error("Invalid photo");
  const { data: files, error } = await supabaseAdmin.storage.from("charger-photos").list(userId, { search: path.slice(userId.length + 1) });
  if (error || !files?.some((file) => `${userId}/${file.name}` === path)) throw new Error("Upload a photo of the charger first.");
}

/** Short-lived signed links for private photo paths; full URLs pass through. */
export async function signPaths(paths: (string | null | undefined)[]) {
  const priv = [...new Set(paths.filter((p): p is string => !!p && !/^https?:\/\//.test(p)))];
  const map = new Map<string, string>();
  if (priv.length) {
    const { data } = await supabaseAdmin.storage.from("charger-photos").createSignedUrls(priv, 3600);
    for (const d of data ?? []) if (d.path && d.signedUrl) map.set(d.path, d.signedUrl);
  }
  return (path: string | null | undefined) => (!path ? null : /^https?:\/\//.test(path) ? path : map.get(path) ?? null);
}
