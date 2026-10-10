import { useTranslation } from "react-i18next";
import { AlertTriangle } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { friendlyError } from "@/lib/errors";

/** Inline failure state for a query: friendly text, retry and a route to support. */
export function LoadError({ error, onRetry, className = "" }: { error: unknown; onRetry: () => void; className?: string }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className={`rounded-2xl border border-destructive/40 bg-card p-5 text-sm ${className}`}>
      <p className="flex items-start gap-2 font-semibold text-foreground">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
        <span>{t("errors.load_failed")} {friendlyError(error, t)}</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" className="min-h-11" onClick={onRetry}>{t("common.retry")}</Button>
        <Button asChild variant="outline" className="min-h-11"><Link to="/support">{t("common.contact_support")}</Link></Button>
      </div>
    </div>
  );
}
