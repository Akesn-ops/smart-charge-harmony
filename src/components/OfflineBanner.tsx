import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { WifiOff } from "lucide-react";

/** Shows a fixed notice while the browser reports no connection; hidden on the server render. */
export function OfflineBanner() {
  const { t } = useTranslation();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex justify-center p-3">
      {offline && (
        <p className="pointer-events-auto flex max-w-xl items-center gap-2 rounded-xl border border-border bg-foreground px-4 py-3 text-sm font-medium text-background shadow-lg">
          <WifiOff className="size-4 shrink-0" aria-hidden />
          {t("common.offline")}
        </p>
      )}
    </div>
  );
}
