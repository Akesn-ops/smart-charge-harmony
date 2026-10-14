import { CalendarCheck, QrCode, Zap, Banknote, Check } from "lucide-react";
import { useTranslation } from "react-i18next";

/** Presentation only: the server remains responsible for all state transitions. */
export function ChargingProgress({ step }: { step: 1 | 2 | 3 | 4 }) {
  const { t } = useTranslation();
  const steps = [
    { icon: CalendarCheck, label: t("charger_detail.book_slot") },
    { icon: QrCode, label: t("reservation.checkin_title") },
    { icon: Zap, label: t("session.charging") },
    { icon: Banknote, label: t("session.go_to_pay") },
  ];
  return <ol className="charging-progress" aria-label={steps[step - 1]?.label}>
    {steps.map(({ icon: Icon, label }, index) => <li key={index} data-state={index + 1 < step ? "done" : index + 1 === step ? "current" : "next"} aria-current={index + 1 === step ? "step" : undefined}>
      <span className="charging-step-icon" title={label}>{index + 1 < step ? <Check aria-hidden="true" /> : <Icon aria-hidden="true" />}</span>
      <span className="charging-step-label">{label}</span>
    </li>)}
  </ol>;
}
