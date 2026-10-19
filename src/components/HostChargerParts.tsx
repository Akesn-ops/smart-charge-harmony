import { useTranslation } from "react-i18next";
import { formatDate } from "@/lib/format-date";

/** One approval chip per charger: approved / pending / rejected. */
export function ApprovalChip({ status }: { status: string }) {
  const { t } = useTranslation();
  const cls = status === "approved" ? "bg-success/15 text-success" : status === "rejected" ? "bg-destructive/15 text-destructive" : "bg-warning/15 text-warning";
  return <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold ${cls}`}>{t(`verify.status_${status}`)}</span>;
}

/** Groups rows by local calendar day (newest order kept from the input). */
export function groupByDay<T>(rows: T[], dateOf: (row: T) => string) {
  const groups: { key: string; label: string; rows: T[] }[] = [];
  const todayKey = new Date().toDateString();
  for (const row of rows) {
    const d = new Date(dateOf(row));
    const key = d.toDateString();
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = { key, label: key === todayKey ? "" : formatDate(d), rows: [] };
      groups.push(g);
    }
    g.rows.push(row);
  }
  return groups;
}

export function DayHeading({ label }: { label: string }) {
  const { t } = useTranslation();
  return <h2 className="sticky top-0 z-10 bg-background/95 py-2 text-sm font-semibold text-muted-foreground backdrop-blur">{label || t("admin_overview.today")}</h2>;
}
