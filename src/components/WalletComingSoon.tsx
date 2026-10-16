import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Wallet } from "lucide-react";
import { getMyWalletInterest, setMyWalletInterest } from "@/lib/wallet-interest.functions";
import { friendlyError } from "@/lib/errors";
import { supabase } from "@/integrations/supabase/client";

/** Shown instead of the wallet while the user's country has in-app payments off. No balances or amounts. */
export function WalletComingSoon({ role }: { role: "driver" | "host" }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const getFn = useServerFn(getMyWalletInterest);
  const setFn = useServerFn(setMyWalletInterest);
  // The key carries the user id so switching accounts never shows another user's state.
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  const interestKey = ["wallet-interest", userId] as const;
  const interest = useQuery({ queryKey: interestKey, queryFn: () => getFn(), enabled: userId !== null });
  const notify = useMutation({
    mutationFn: () => setFn({ data: { role } }),
    onSuccess: () => qc.setQueryData(interestKey, { registered: true }),
    onError: (err) => toast.error(friendlyError(err, t)),
  });
  const registered = interest.data?.registered === true || notify.isSuccess;
  const benefits = [1, 2, 3].map((n) => t(`wallet_soon.${role}_${n}`));

  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-6">
      <div className="flex items-center gap-2">
        <Wallet className="size-5 text-primary" strokeWidth={2.5} />
        <h2 className="font-display text-xl font-extrabold uppercase">{t("wallet_soon.title")}</h2>
      </div>
      <ul className="mt-4 list-disc space-y-2 ps-5 text-sm">
        {benefits.map((b) => <li key={b}>{b}</li>)}
      </ul>
      <p className="mt-4 text-sm text-muted-foreground">
        {t("wallet_soon.today")} <Link to="/legal" className="underline">{t("wallet_soon.how")}</Link>
      </p>
      {registered ? (
        <p role="status" className="mt-4 text-sm font-semibold text-success">{t("wallet_soon.thanks")}</p>
      ) : (
        <button
          type="button"
          onClick={() => notify.mutate()}
          disabled={notify.isPending || interest.isPending}
          className="mt-4 min-h-11 rounded-2xl bg-primary px-4 py-2 font-display font-extrabold uppercase text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          {t("wallet_soon.notify")}
        </button>
      )}
    </section>
  );
}
