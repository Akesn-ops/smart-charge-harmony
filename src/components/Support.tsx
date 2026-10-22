import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { BadgeCheck, LifeBuoy, MessageCircle } from "lucide-react";
import { whatsappUrl } from "@/lib/support";
import { useCountry } from "./CountryProvider";

/** WhatsApp help link; "Contact us" (the Help page) when the country has no support number. */
export function WhatsAppHelp({ compact = false, context }: { compact?: boolean; context?: string }) {
  const { t } = useTranslation();
  const { settings } = useCountry();
  const className = compact
    ? "inline-flex min-h-11 items-center gap-1.5 rounded-2xl border border-border bg-surface px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-foreground transition-colors hover:border-primary hover:text-primary"
    : "inline-flex min-h-11 items-center gap-2 rounded-2xl border border-primary/40 px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/10";
  if (!settings?.supportWhatsapp) {
    return (
      <Link to="/support" className={className}>
        <LifeBuoy className="size-4" /> {t("support.contact_us")}
      </Link>
    );
  }
  return (
    <a href={whatsappUrl(context)} target="_blank" rel="noopener noreferrer" className={className}>
      <MessageCircle className="size-4" /> {t("support.whatsapp")}
    </a>
  );
}

/** Shown only when the database says the charger is approved. */
export function VerifiedBadge({ status, className = "" }: { status?: string | null; className?: string }) {
  const { t } = useTranslation();
  if (status !== "approved") return null;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary ${className}`}>
      <BadgeCheck className="size-3.5" /> {t("verify.badge")}
    </span>
  );
}
