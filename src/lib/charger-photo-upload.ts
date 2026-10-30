import { supabase } from "@/integrations/supabase/client";

export type UploadedPhoto = { path: string; url: string | null };
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Upload one photo to the private charger-photos bucket under the signed-in user's folder. */
export async function uploadChargerPhoto(file: File, messages: { type: string; generic: string }): Promise<UploadedPhoto> {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error(messages.type);
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error(messages.generic);
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${data.user.id}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from("charger-photos").upload(path, file, { contentType: file.type });
  if (error) throw new Error(error.message);
  return { path, url: URL.createObjectURL(file) };
}
