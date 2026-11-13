import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useRouterState } from "@tanstack/react-router";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/brand";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const KEY = "wasla:install-dismissed";
// Screens where the card would cover the map, the trip plan or a booking/session action.
const QUIET_ROUTES = /^\/(app\/?$|app\/(trip|chargers|reservations|sessions))/;

// The browser offers its install event once; it is kept here so the Account screen can use it after the card is closed.
let savedPrompt: BIPEvent | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); savedPrompt = e as BIPEvent; });
  window.addEventListener("appinstalled", () => { savedPrompt = null; });
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}
function isIosSafari() {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
}

/** "Install the app" row for the Account screen. Hidden when already installed or when this browser cannot install. */
export function InstallAppButton() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<"none" | "prompt" | "ios">("none");
  const [steps, setSteps] = useState(false);
  useEffect(() => {
    if (isStandalone()) return;
    if (isIosSafari()) { setMode("ios"); return; }
    if (savedPrompt) setMode("prompt");
    const onPrompt = (e: Event) => { e.preventDefault(); savedPrompt = e as BIPEvent; setMode("prompt"); };
    const onInstalled = () => setMode("none");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  if (mode === "none") return null;
  const install = async () => {
    if (mode === "ios") { setSteps((v) => !v); return; }
    const prompt = savedPrompt;
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    savedPrompt = null;
    if (outcome === "accepted") { localStorage.setItem(KEY, "installed"); setMode("none"); }
  };
  return (
    <div>
      <Button type="button" variant="outline" className="min-h-12 w-full justify-start gap-3" aria-expanded={mode === "ios" ? steps : undefined} onClick={() => void install()}>
        <Download className="size-4" aria-hidden />
        {t("install.title", { app: APP_NAME })}
      </Button>
      {steps && (
        <ol className="mt-3 space-y-2 text-sm">
          <li className="flex items-center gap-2"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted font-semibold">1</span><span>{t("install.ios_step1")}</span><Share className="size-4 shrink-0 text-primary" aria-hidden /></li>
          <li className="flex items-center gap-2"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted font-semibold">2</span><span>{t("install.ios_step2")}</span><SquarePlus className="size-4 shrink-0 text-primary" aria-hidden /></li>
        </ol>
      )}
    </div>
  );
}

/** Mobile-only "Install" card: native prompt on Android/Chrome, Share → Add to Home Screen steps on iOS Safari. */
export function InstallPrompt() {
  const { t } = useTranslation();
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    let embedded = true;
    try {
      embedded = window.self !== window.top;
    } catch {
      /* treat as embedded */
    }
    if (standalone || embedded || localStorage.getItem(KEY)) return;
    const ua = navigator.userAgent;
    const isIos = /iphone|ipad|ipod/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
    const mobile = /android|iphone|ipad|ipod/i.test(ua);
    if (!mobile) return;
    if (isIos) {
      setIos(true);
      const id = window.setTimeout(() => setShow(true), 2500);
      return () => window.clearTimeout(id);
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      savedPrompt = e as BIPEvent;
      setDeferred(e as BIPEvent);
      setShow(true);
    };
    const onInstalled = () => {
      localStorage.setItem(KEY, "installed");
      setShow(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    localStorage.setItem(KEY, "1");
    setShow(false);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    savedPrompt = null;
    if (outcome === "accepted") localStorage.setItem(KEY, "installed");
    setShow(false);
  };

  if (!show || QUIET_ROUTES.test(pathname)) return null;

  return (
    <div
      role="dialog"
      aria-label={t("install.title", { app: APP_NAME })}
      className="fixed inset-x-0 z-[70] flex justify-center px-3"
      style={{ bottom: "calc(var(--app-bottom-clearance, 0px) + 12px)" }}
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-xl">
        <div className="flex items-start gap-3">
          <img src="/icons/icon-192.png" alt="" className="size-11 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{t("install.title", { app: APP_NAME })}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{t("install.desc")}</p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label={t("install.dismiss")}
            className="-m-2 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {ios ? (
          <ol className="mt-3 space-y-2 text-sm">
            <li className="flex items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted font-semibold">1</span>
              <span>{t("install.ios_step1")}</span>
              <Share className="size-4 shrink-0 text-primary" aria-hidden />
            </li>
            <li className="flex items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted font-semibold">2</span>
              <span>{t("install.ios_step2")}</span>
              <SquarePlus className="size-4 shrink-0 text-primary" aria-hidden />
            </li>
          </ol>
        ) : (
          <div className="mt-3 flex gap-2">
            <Button className="h-11 flex-1" onClick={install}>
              <Download className="size-4" aria-hidden />
              {t("install.install")}
            </Button>
            <Button variant="ghost" className="h-11" onClick={dismiss}>
              {t("install.later")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
