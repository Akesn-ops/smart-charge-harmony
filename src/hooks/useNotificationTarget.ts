import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";

/** Scroll only to a recipient-authorized row already rendered by the destination. */
export function useNotificationTarget(ready: unknown) {
  const search = useRouterState({ select: s => s.location.searchStr });
  useEffect(() => {
    const id = new URLSearchParams(search).get("notification");
    if (!id || !/^[a-f0-9-]{36}$/.test(id)) return;
    const element = document.querySelector(`[data-notification-id="${id}"]`);
    if (!(element instanceof HTMLElement)) return;
    element.scrollIntoView({ block: "center", behavior: "instant" });
    element.classList.add("ring-2", "ring-primary");
    return () => element.classList.remove("ring-2", "ring-primary");
  }, [search, ready]);
}