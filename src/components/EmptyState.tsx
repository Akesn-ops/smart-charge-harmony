import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

/** Friendly placeholder for a list with nothing in it: icon, the line of text, one full-width action. */
export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  compact,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-dashed border-border bg-card/50 text-center ${
        compact ? "px-4 py-6" : "px-5 py-8"
      } ${className ?? ""}`}
    >
      {icon && (
        <div
          aria-hidden="true"
          className={`mx-auto grid shrink-0 place-items-center rounded-full bg-primary/10 text-primary ${
            compact ? "size-11" : "size-14"
          }`}
        >
          {icon}
        </div>
      )}
      <p
        className={`font-display font-extrabold uppercase tracking-tight ${
          icon ? (compact ? "mt-3" : "mt-4") : ""
        } ${compact ? "text-sm" : "text-base"}`}
      >
        {title}
      </p>
      {description && <p className="mx-auto mt-1.5 max-w-xs text-sm text-muted-foreground">{description}</p>}
      {actionLabel && actionTo && (
        <Button asChild className="mt-4 min-h-12 w-full rounded-xl font-display text-sm font-extrabold uppercase">
          <Link to={actionTo}>{actionLabel}</Link>
        </Button>
      )}
      {actionLabel && !actionTo && onAction && (
        <Button
          type="button"
          onClick={onAction}
          className="mt-4 min-h-12 w-full rounded-xl font-display text-sm font-extrabold uppercase"
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
