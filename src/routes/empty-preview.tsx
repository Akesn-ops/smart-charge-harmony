import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { CalendarClock, Inbox, SearchX } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";

// TEMPORARY preview screen used only to check the empty states on a phone; deleted right after the check.
export const Route = createFileRoute("/empty-preview")({
  validateSearch: (search: Record<string, unknown>) => ({
    lang: search.lang === "ar" || search.lang === "fr" ? (search.lang as string) : "en",
    theme: search.theme === "dark" ? "dark" : "light",
  }),
  component: EmptyPreview,
});

function EmptyPreview() {
  const { lang, theme } = Route.useSearch();
  const { t, i18n } = useTranslation();

  useEffect(() => {
    void i18n.changeLanguage(lang);
  }, [lang, i18n]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.classList.toggle("light", theme !== "dark");
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [theme, lang]);

  return (
    <main dir={lang === "ar" ? "rtl" : "ltr"} className="mx-auto w-full max-w-[375px] space-y-4 px-3 py-6">
      <EmptyState
        compact
        icon={<SearchX className="size-5" strokeWidth={2.2} />}
        title={t("driver.no_results")}
        actionLabel={t("common.clear")}
        onAction={() => {}}
      />
      <EmptyState
        icon={<CalendarClock className="size-6" strokeWidth={2.2} />}
        title={t("empty.no_reservations_title")}
        description={t("empty.no_reservations_desc")}
        actionLabel={t("empty.explore_action")}
        actionTo="/app"
      />
      <EmptyState
        icon={<Inbox className="size-6" strokeWidth={2.2} />}
        title={t("contact.none_yet")}
        actionLabel={t("contact.new_request")}
        actionTo="/support"
      />
    </main>
  );
}
