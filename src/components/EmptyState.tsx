import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionTo,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  actionTo?: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center">
      {icon && <div className="mx-auto mb-3 grid size-11 place-items-center rounded-2xl border border-border bg-background text-primary">{icon}</div>}
      <p className="font-display text-base font-extrabold uppercase tracking-tight">{title}</p>
      {description && <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="mt-4 inline-flex items-center justify-center rounded-2xl bg-primary px-4 py-2 font-display text-sm font-extrabold uppercase text-primary-foreground transition-colors hover:bg-primary/90"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
