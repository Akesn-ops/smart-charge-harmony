import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { LifeBuoy } from "lucide-react";
import { supportAssistant } from "@/lib/ai.functions";
import { Button } from "@/components/ui/button";

type Msg = { role: "user" | "assistant"; text: string };

export function SupportAssistant() {
  const { t, i18n } = useTranslation();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [stopped, setStopped] = useState(false);
  const fn = useServerFn(supportAssistant);
  const lang = (["en", "ar", "fr"].includes(i18n.language.slice(0, 2)) ? i18n.language.slice(0, 2) : "ar") as "en" | "ar" | "fr";
  const ask = useMutation({
    mutationFn: (history: Msg[]) => fn({ data: { lang, messages: history.slice(-20) } }),
    onSuccess: (r) => {
      if (r.kind === "answer") setMessages((p) => [...p, { role: "assistant", text: r.text }]);
      else {
        setNotice(t(`assistant.${r.kind}`));
        if (r.kind === "escalated") setStopped(true);
      }
    },
    onError: () => setNotice(t("assistant.unavailable")),
  });
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || ask.isPending || stopped) return;
    const next = [...messages, { role: "user" as const, text }];
    setMessages(next);
    setInput("");
    setNotice(null);
    ask.mutate(next);
  };
  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 font-display text-xl font-extrabold"><LifeBuoy className="size-5 text-primary" /> {t("assistant.title")}</h2>
      <p className="mt-1 text-xs text-muted-foreground">{t("assistant.intro")}</p>
      <div className="mt-4 max-h-80 space-y-2 overflow-y-auto" aria-live="polite">
        {messages.map((m, i) => (
          <div key={i} dir="auto" className={`whitespace-pre-line rounded-xl p-3 text-sm ${m.role === "user" ? "ms-auto max-w-[85%] bg-primary text-primary-foreground" : "max-w-[90%] bg-surface text-foreground"}`}>{m.text}</div>
        ))}
        {ask.isPending && <div className="animate-pulse text-xs text-muted-foreground">{t("assistant.thinking")}</div>}
      </div>
      {notice && (
        <div className="mt-3 rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm">
          {notice}
          {stopped && <Link to="/app/support" className="ms-2 font-semibold text-primary underline">{t("contact.my_requests")}</Link>}
        </div>
      )}
      {stopped ? (
        <Button variant="outline" className="mt-3" onClick={() => { setMessages([]); setNotice(null); setStopped(false); }}>{t("assistant.restart")}</Button>
      ) : (
        <form onSubmit={send} className="mt-3 flex gap-2">
          <input value={input} maxLength={1500} onChange={(e) => setInput(e.target.value)} placeholder={t("assistant.placeholder")} aria-label={t("assistant.placeholder")} className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          <Button type="submit" disabled={ask.isPending || !input.trim()}>{t("assistant.send")}</Button>
        </form>
      )}
    </section>
  );
}
