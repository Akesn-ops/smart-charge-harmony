import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Printer, Zap } from "lucide-react";
import { getHostChargerSticker } from "@/lib/host-kit.functions";
import { whatsappDisplay } from "@/lib/host-kit";
import { QrCode } from "@/components/QrCode";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/brand";
import { SUPPORTED_LANGS, isRTL } from "@/i18n";

export const Route = createFileRoute("/_authenticated/host/chargers/$id/sticker")({
  head: () => ({
    meta: [
      { title: `Charger sticker | ${APP_NAME}` },
      { name: "description", content: "Print an A6 check-in sticker for your charger." },
      { property: "og:title", content: `Charger sticker | ${APP_NAME}` },
      { property: "og:description", content: "Print an A6 check-in sticker for your charger." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StickerPage,
});

// A6 page; everything except the sticker is hidden when printing.
const PRINT_CSS = `
@page { size: A6 portrait; margin: 0; }
@media print {
  html, body { background: #fff !important; margin: 0 !important; }
  body * { visibility: hidden !important; }
  #charger-sticker, #charger-sticker * { visibility: visible !important; }
  #charger-sticker { position: fixed !important; inset: 0 !important; margin: 0 !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; }
}
#charger-sticker { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
`;

function StickerPage() {
  const { t, i18n } = useTranslation();
  const { id } = Route.useParams();
  const stickerFn = useServerFn(getHostChargerSticker);
  const { data: s, error } = useQuery({
    queryKey: ["host-charger-sticker", id],
    queryFn: () => stickerFn({ data: { id } }),
    retry: false,
  });

  if (error) return <div className="p-10 text-center font-mono text-xs text-destructive">{t("qr_page.not_yours")}</div>;
  if (!s) return <div className="p-10 text-center font-mono text-xs text-muted-foreground">{t("common.loading")}</div>;

  const supported = SUPPORTED_LANGS as readonly string[];
  const languages = s.languages.filter((l) => supported.includes(l));
  const steps = (languages.length ? languages : [i18n.language]).map((lang) => {
    const tl = i18n.getFixedT(lang);
    return { lang, items: [tl("host_kit.sticker_scan"), tl("host_kit.sticker_book"), tl("host_kit.sticker_pay")], help: tl("host_kit.sticker_help") };
  });
  const compact = steps.length > 2;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center px-4 py-8">
      <style>{PRINT_CSS}</style>
      <div className="mb-4 flex w-full max-w-[105mm] flex-wrap items-center justify-between gap-2">
        <Link to="/host" className="font-mono text-[10px] font-bold uppercase text-primary">
          <span aria-hidden className="inline-block rtl:-scale-x-100">←</span> {t("host.dashboard_title")}
        </Link>
        <Button type="button" size="sm" onClick={() => window.print()}>
          <Printer className="size-4" /> {t("host_kit.print")}
        </Button>
      </div>
      <p className="mb-4 max-w-[105mm] text-center text-xs text-muted-foreground">{t("host_kit.print_hint")}</p>

      <article
        id="charger-sticker"
        className="flex h-[148mm] w-[105mm] flex-col overflow-hidden rounded-xl border border-border bg-white text-[var(--brand-charcoal)] shadow-lg"
        dir="ltr"
      >
        <header className="flex items-center gap-[3mm] bg-[var(--brand-charcoal)] px-[6mm] py-[4mm] text-white">
          <span className="grid size-[10mm] shrink-0 place-items-center rounded-[2mm] bg-[var(--brand-cyan)]">
            <Zap className="size-[6mm] text-[var(--brand-charcoal)]" strokeWidth={3} aria-hidden />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-display text-[16pt] font-extrabold">{APP_NAME}</span>
            <span className="text-[7pt] font-medium opacity-80">by AKESN</span>
          </span>
        </header>

        <div className="flex flex-col items-center px-[6mm] pt-[4mm]">
          <QrCode value={s.qr_code} size={640} className="!h-[62mm] !w-[62mm] !rounded-none !p-0" />
          <h1 className="mt-[2mm] line-clamp-2 text-center font-display text-[13pt] font-extrabold uppercase leading-tight">{s.name}</h1>
        </div>

        <div className={`mt-[2mm] flex-1 px-[5mm] ${compact ? "space-y-[1.2mm]" : "space-y-[2mm]"}`}>
          {steps.map((block) => (
            <ol
              key={block.lang}
              lang={block.lang}
              dir={isRTL(block.lang) ? "rtl" : "ltr"}
              className={`flex justify-between gap-[2mm] border-t border-[var(--brand-charcoal)]/15 pt-[1.2mm] ${compact ? "text-[7pt]" : "text-[8pt]"} leading-tight`}
            >
              {block.items.map((item, i) => (
                <li key={i} className="flex flex-1 items-start gap-[1.2mm]">
                  <span className="grid size-[4mm] shrink-0 place-items-center rounded-full bg-[var(--brand-cyan)] text-[6.5pt] font-bold text-[var(--brand-charcoal)]">{i + 1}</span>
                  <span className="font-semibold">{item}</span>
                </li>
              ))}
            </ol>
          ))}
        </div>

        {s.supportWhatsapp && (
          <footer className="mt-[2mm] flex items-center justify-between gap-[2mm] bg-[var(--brand-cyan)] px-[6mm] py-[2.5mm] text-[var(--brand-charcoal)]">
            <span dir="auto" className="text-[7pt] font-semibold">{steps.map((b) => b.help).filter((v, i, a) => a.indexOf(v) === i).join(" · ")}</span>
            <span className="font-mono text-[10pt] font-bold">{whatsappDisplay(s.supportWhatsapp)}</span>
          </footer>
        )}
      </article>
    </main>
  );
}
