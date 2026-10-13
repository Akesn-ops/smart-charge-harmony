import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ChevronLeft, ChevronRight, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ChargerGallery({ photos, name, available }: { photos: string[]; name: string; available: boolean }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const current = photos[Math.min(index, Math.max(0, photos.length - 1))];
  return <section className="relative isolate aspect-[4/3] w-full overflow-hidden bg-muted sm:aspect-[16/8]" aria-label={t("charger_page.photos")}>
    {current ? <img src={current} decoding="async" width={1200} height={675} alt={`${name} · ${index + 1}`} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center gap-2 text-muted-foreground"><ImageIcon />{t("admin.no_photo")}</div>}
    <div className="absolute inset-x-3 top-3 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
      <Button asChild size="icon" variant="secondary" className="shrink-0 rounded-full border border-border bg-background text-foreground shadow-sm"><Link to="/app" aria-label={t("charger_detail.back")} title={t("charger_detail.back")}><ArrowLeft className="rtl:rotate-180" /></Link></Button>
      <div className="flex min-w-0 flex-col items-end gap-2">
      <span className="inline-flex max-w-full items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground"><span className={`size-2 shrink-0 rounded-full ${available ? "bg-mains" : "bg-muted-foreground"}`} /><span className="min-w-0 break-words">{t(available ? "driver.available" : "charger_detail.unavailable")}</span></span>
      <span dir="ltr" className="rounded-md border border-border bg-background px-2 py-1 text-xs font-semibold text-foreground">{photos.length ? index + 1 : 0}/{photos.length}</span>
      </div>
    </div>
    {photos.length > 1 && <>
      <Button type="button" size="icon" variant="secondary" className="absolute start-3 top-1/2 -translate-y-1/2 rounded-full border border-border bg-background text-foreground" onClick={() => setIndex((i) => (i - 1 + photos.length) % photos.length)} aria-label={t("charger_page.previous_photo")} title={t("charger_page.previous_photo")}><ChevronLeft className="rtl:rotate-180" /></Button>
      <Button type="button" size="icon" variant="secondary" className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full border border-border bg-background text-foreground" onClick={() => setIndex((i) => (i + 1) % photos.length)} aria-label={t("charger_page.next_photo")} title={t("charger_page.next_photo")}><ChevronRight className="rtl:rotate-180" /></Button>
      <div className="absolute bottom-3 inset-x-0 flex justify-center gap-2">{photos.map((_, i) => <Button key={i} size="icon" variant="secondary" onClick={() => setIndex(i)} aria-label={`${t("charger_page.photos")} ${i + 1}`} aria-pressed={index === i} className={`size-11 rounded-full border bg-background text-xs text-foreground ${index === i ? "border-primary ring-2 ring-primary" : "border-border"}`}>{i + 1}</Button>)}</div>
    </>}
  </section>;
}