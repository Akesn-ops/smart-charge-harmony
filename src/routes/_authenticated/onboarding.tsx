import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useServerFn } from "@tanstack/react-start";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { AccountIntentChoices } from "@/components/AccountIntentChoices";
import { useAccountIntent } from "@/hooks/useAccountIntent";
import { useMyRoles } from "@/hooks/useMyRoles";
import { saveAccountIntent } from "@/lib/account-intent.functions";
import { intentDestination, type AccountIntent } from "@/lib/account-intent";
import { APP_NAME } from "@/lib/brand";
import { redirectSearch } from "@/lib/auth-redirect";
import { LoadError } from "@/components/LoadError";
import { friendlyError } from "@/lib/errors";

export const Route = createFileRoute("/_authenticated/onboarding")({
  validateSearch: redirectSearch,
  head: () => ({ meta: [
    { title: `Your account | ${APP_NAME}` },
    { name: "description", content: "Choose charging, hosting or both for your Wasla account." },
    { property: "og:title", content: `Your account | ${APP_NAME}` },
    { property: "og:description", content: "Choose charging, hosting or both for your Wasla account." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Onboarding,
});

function Onboarding() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const account = useAccountIntent();
  const roles = useMyRoles();
  const saveFn = useServerFn(saveAccountIntent);
  const { redirect } = Route.useSearch();
  const isHost = roles.data?.includes("host") ?? false;
  useEffect(() => {
    if (!account.data?.intent || !roles.data) return;
    // Returning people land on Home and go on from there; a link they were following still wins.
    const mode = intentDestination(account.data.intent, isHost);
    const compatible = redirect && (redirect.startsWith(mode === "/app" ? "/app" : "/host") || (redirect.startsWith("/admin") && roles.data.includes("admin")));
    void navigate({ href: compatible ? redirect : "/", replace: true });
  }, [account.data, roles.data, isHost, redirect, navigate]);
  const save = useMutation({
    mutationFn: (intent: AccountIntent) => saveFn({ data: { intent } }),
    onSuccess: async ({ intent }) => {
      await qc.invalidateQueries({ queryKey: ["account-intent"] });
      void navigate({ to: intentDestination(intent, isHost), replace: true });
    },
  });
  return <div className="min-h-screen bg-background">
    <header className="border-b border-border"><div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3"><Logo /><LanguageSwitcher /></div></header>
    <main className="mx-auto max-w-md px-4 py-10 sm:py-16">
      {account.isError || roles.isError ? <LoadError error={account.error ?? roles.error} onRetry={() => { void account.refetch(); void roles.refetch(); }} /> :
        account.isPending || roles.isPending || account.data?.intent ? <p role="status" className="text-center text-muted-foreground">{t("common.loading")}</p> : <>
          <h1 className="mb-7 font-display text-3xl font-bold">{t("account_modes.question")}</h1>
          <AccountIntentChoices disabled={save.isPending} onChoose={intent => save.mutate(intent)} />
          {save.error && <p role="alert" className="form-error mt-4">{friendlyError(save.error, t)}</p>}
        </>}
    </main>
  </div>;
}
