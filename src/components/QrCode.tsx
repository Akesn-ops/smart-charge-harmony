import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useTranslation } from "react-i18next";

export function QrCode({ value, size = 220, className = "" }: { value: string; size?: number; className?: string }) {
  const { t } = useTranslation();
  const [url, setUrl] = useState<string>("");
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(value, {
      width: size,
      margin: 1,
      color: { dark: "#0c2340", light: "#ffffff" },
    })
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setUrl(""));
    return () => {
      alive = false;
    };
  }, [value, size]);
  if (!url) {
    return (
      <div
        className="grid place-items-center rounded-xl border border-border bg-muted font-mono text-[10px] uppercase text-muted-foreground"
        style={{ width: size, height: size }}
        role="status"
      >
        {t("common.generating")}
      </div>
    );
  }
  return <img src={url} alt={t("common.qr_alt")} width={size} height={size} className={`rounded-xl bg-white p-2 ${className}`} />;
}
