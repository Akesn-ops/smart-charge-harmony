import { useTranslation } from "react-i18next";
import { AkesnBrand } from "@/components/brand/AkesnMark";
import { FourVisionMark } from "@/components/brand/FourVisionMark";

/** "A 4Vision and AKESN production": both marks together, same height, for dark footers. */
export function CoBrand({ label }: { label?: string }) {
  const { t } = useTranslation();
  return (
    <div className="opening-cobrand" dir="ltr">
      <span className="opening-cobrand-label">{label ?? t("cobrand.production_by")}</span>
      <span className="opening-cobrand-marks">
        <AkesnBrand />
        <span className="opening-cobrand-divider" aria-hidden />
        <FourVisionMark className="opening-4vision-logo" />
      </span>
    </div>
  );
}
