import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAccountIntent } from "@/hooks/useAccountIntent";
import { useMyRoles } from "@/hooks/useMyRoles";
import { AccountIntentChoices } from "@/components/AccountIntentChoices";
import { saveAccountIntent } from "@/lib/account-intent.functions";
import { intentDestination, type AccountIntent } from "@/lib/account-intent";
import { APP_NAME } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { YourDataSection } from "@/components/YourDataSection";
import { LoadError } from "@/components/LoadError";
import { friendlyError } from "@/lib/errors";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [
    { title: `Account | ${APP_NAME}` },
    { name: "description", content: "Manage your Wasla account and choose charging, hosting or both." },
    { property: "og:title", content: `Account | ${APP_NAME}` },
    { property: "og:description", content: "Manage your Wasla account and choose charging, hosting or both." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: AccountPage,
});

function AccountPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const account = useAccountIntent();
  const roles = useMyRoles();
  const fn = useServerFn(saveAccountIntent);
  const save = useMutation({ mutationFn: (intent: AccountIntent) => fn({ data: { intent } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["account-intent"] }),
  });
  const intent = account.data?.intent;
  const isHost = roles.data?.includes("host") ?? false;
  return <div className="min-h-screen bg-background">
    <header className="border-b border-border"><div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4"><Logo /><LanguageSwitcher /></div></header>
    <main className="account-screen mx-auto w-full max-w-md space-y-6 px-4 py-8">
      <h1 className="font-display text-3xl font-bold">{t("account_modes.account")}</h1>
      {account.isError ? <LoadError error={account.error} onRetry={() => void account.refetch()} /> : account.isPending ? <p role="status">{t("common.loading")}</p> :
        <AccountIntentChoices value={intent} disabled={save.isPending} onChoose={value => save.mutate(value)} />}
      {save.error && <p role="alert" className="form-error">{friendlyError(save.error, t)}</p>}
      {intent && <Button asChild className="min-h-12 w-full"><Link to={intentDestination(intent, isHost)}>{t(intent === "driver" ? "nav.switch_to_driver" : isHost ? "nav.switch_to_host" : "account_modes.first_charger")}</Link></Button>}
      {intent === "both" && <Button asChild variant="outline" className="min-h-12 w-full"><Link to="/app">{t("nav.switch_to_driver")}</Link></Button>}
      {intent !== "host" && <Button asChild variant="outline" className="min-h-12 w-full"><Link to="/app/profile">{t("profile.title")}</Link></Button>}
      <YourDataSection />
    </main>
  </div>;
}