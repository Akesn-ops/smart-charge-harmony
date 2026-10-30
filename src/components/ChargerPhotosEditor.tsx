import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { friendlyError } from "@/lib/errors";

export type EditablePhoto = { path: string; url: string | null };
export function ChargerPhotosEditor({ photos, onChange, disabled, title, help }: { photos: EditablePhoto[]; onChange: (photos: EditablePhoto[]) => void; disabled?: boolean; title?: string; help?: string }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const move = (index: number, delta: number) => {
    const next = [...photos];
    const photo = next[index];
    if (!photo) return;
    next.splice(index, 1); next.splice(index + delta, 0, photo); onChange(next);
  };
  return <section className="space-y-2" aria-label={t("charger_page.photos")}>
    <h2 className="text-sm font-semibold">{title ?? t("charger_page.photos")} · {photos.length}/4</h2>
    <p className="text-xs text-muted-foreground">{help ?? t("charger_page.photo_help")}</p>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {photos.map((photo, index) => <div key={photo.path} className="min-w-0 overflow-hidden rounded-lg border border-border">
        {photo.url && <img src={photo.url} loading="lazy" decoding="async" width={240} height={240} alt={`${t("charger_page.photos")} ${index + 1}`} className="aspect-square w-full object-cover" />}
        <div className="flex justify-center gap-1 p-1">
          <Button type="button" variant="ghost" size="icon" disabled={disabled || uploading || index === 0} onClick={() => move(index, -1)} aria-label={t("charger_page.previous_photo")} title={t("charger_page.previous_photo")}><ArrowLeft className="rtl:rotate-180" /></Button>
          <Button type="button" variant="ghost" size="icon" disabled={disabled || uploading || index === photos.length - 1} onClick={() => move(index, 1)} aria-label={t("charger_page.next_photo")} title={t("charger_page.next_photo")}><ArrowRight className="rtl:rotate-180" /></Button>
          <Button type="button" variant="ghost" size="icon" disabled={disabled || uploading || photos.length === 1} onClick={() => onChange(photos.filter((_, i) => i !== index))} aria-label={t("charger_page.remove_photo")} title={t("charger_page.remove_photo")}><Trash2 /></Button>
        </div>
      </div>)}
    </div>
    <input ref={input} hidden type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={async (event) => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = "";
      if (!files.length) return;
      if (photos.length + files.length > 4) { setError(t("charger_page.photo_limit")); return; }
      setUploading(true); setError("");
      const added: EditablePhoto[] = [];
      try {
        const { data } = await supabase.auth.getUser();
        if (!data.user) throw new Error(t("common.error_generic"));
        for (const file of files) {
          if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error(t("charger_page.photo_type"));
          const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
          const path = `${data.user.id}/${crypto.randomUUID()}.${extension}`;
          const { error: uploadError } = await supabase.storage.from("charger-photos").upload(path, file, { contentType: file.type });
          if (uploadError) throw new Error(uploadError.message);
          added.push({ path, url: URL.createObjectURL(file) });
        }
      } catch (e) { setError(friendlyError(e, t)); }
      finally { if (added.length) onChange([...photos, ...added]); setUploading(false); }
    }} />
    <Button type="button" variant="outline" disabled={disabled || uploading || photos.length === 4} onClick={() => input.current?.click()}><Plus />{uploading ? t("common.loading") : t("charger_page.add_photos")}</Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </section>;
}