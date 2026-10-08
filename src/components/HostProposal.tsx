import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export function HostProposal() {
  const { t } = useTranslation();
  return <section className="mt-6 border-t border-border pt-5">
    <h2 className="font-display text-lg font-bold">{t("solutions.no_charger")}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{t("solutions.installation")}</p>
    <Button asChild className="mt-4 h-auto min-h-10 whitespace-normal text-center">
      <Link to="/support" search={{ category: "solutions", solution: "ev" }}>{t("solutions.proposal")}</Link>
    </Button>
  </section>;
}