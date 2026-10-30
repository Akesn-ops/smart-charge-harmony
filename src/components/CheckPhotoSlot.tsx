import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Camera, RefreshCw, Trash2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { friendlyError } from "@/lib/errors";
import { PHOTO_TYPES, uploadChargerPhoto, type UploadedPhoto } from "@/lib/charger-photo-upload";

/** One labelled photo (e.g. the label plate). Shows what to photograph until a photo is added. */
export function CheckPhotoSlot({ label, hint, icon: Icon, photo, onChange, optional, disabled }: {
  label: string;
  hint: string;
  icon: LucideIcon;
  photo: UploadedPhoto | null;
  onChange: (photo: UploadedPhoto | null) => void;
  optional?: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pick = () => input.current?.click();
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-background">
      {photo?.url
        ? <img src={photo.url} alt={label} loading="lazy" decoding="async" width={320} height={240} className="aspect-[4/3] w-full object-cover" />
        : <button type="button" onClick={pick} disabled={disabled || busy} className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 border-b border-dashed border-border bg-muted px-3 text-center text-muted-foreground">
            <Icon className="size-8" aria-hidden />
            <span className="text-sm">{hint}</span>
          </button>}
      <div className="flex items-center justify-between gap-2 p-2">
        <span className="min-w-0 text-sm font-medium">{label}{optional && <span className="text-muted-foreground"> · {t("host_flow.optional")}</span>}</span>
        <div className="flex shrink-0 gap-1">
          {photo && optional && <Button type="button" variant="ghost" size="icon" disabled={disabled || busy} onClick={() => onChange(null)} aria-label={t("charger_page.remove_photo")} title={t("charger_page.remove_photo")}><Trash2 /></Button>}
          <Button type="button" variant={photo ? "ghost" : "outline"} size={photo ? "icon" : "default"} disabled={disabled || busy} onClick={pick} aria-label={photo ? t("host_flow.replace_photo") : t("host_flow.add_photo")} title={photo ? t("host_flow.replace_photo") : undefined}>
            {photo ? <RefreshCw /> : <><Camera />{busy ? t("common.loading") : t("host_flow.add_photo")}</>}
          </Button>
        </div>
      </div>
      {error && <p role="alert" className="px-2 pb-2 text-sm text-destructive">{error}</p>}
      <input ref={input} hidden type="file" accept={PHOTO_TYPES.join(",")} onChange={async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setBusy(true); setError("");
        try { onChange(await uploadChargerPhoto(file, { type: t("charger_page.photo_type"), generic: t("common.error_generic") })); }
        catch (e) { setError(friendlyError(e, t)); }
        finally { setBusy(false); }
      }} />
    </div>
  );
}
