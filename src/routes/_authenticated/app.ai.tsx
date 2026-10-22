import { createFileRoute } from "@tanstack/react-router";
import { serviceLang } from "@/lib/languages";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react";
import { chatAssistant } from "@/lib/ai.functions";
import { APP_NAME } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/app/ai")({
  head: () => ({
    meta: [
      { title: `AI charging assistant | ${APP_NAME}` },
      { name: "description", content: "Ask the assistant where and when to charge in your country based on your battery, price, distance and expected demand." },
      { property: "og:title", content: `AI charging assistant | ${APP_NAME}` },
      { property: "og:description", content: "Ask the assistant where and when to charge in your country based on your battery, price, distance and expected demand." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AIChat,
});

type Msg = { role: "user" | "assistant"; text: string };

function AIChat() {
  const { t, i18n } = useTranslation();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");

  const chat = useServerFn(chatAssistant);
  const mutation = useMutation({
    mutationFn: (msg: string) =>
      chat({
        data: {
          message: msg,
          lang: serviceLang(i18n.language),
        },
      }),
    onSuccess: (data) => {
      setMessages((prev) => [...prev, { role: "assistant", text: data.text }]);
    },
  });

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setMessages((prev) => [...prev, { role: "user", text }]);
    setInput("");
    mutation.mutate(text);
  };

  return (
    <div className="bottom-clear mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-6">
      <div className="mb-4">
        <span className="inline-flex items-center gap-2 rounded-lg bg-surface px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
          <Sparkles className="size-3" /> {t("driver.ask_ai")}
        </span>
        <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-tighter">
          {t("driver.ai_intro")}
        </h1>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto">
        {messages.length === 0 && (
          <div className="rounded-2xl border border-primary/30 bg-primary/10 p-4 font-mono text-xs text-primary">
            {t("driver.ai_placeholder")}
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`rounded-2xl border p-3 text-sm ${m.role === "user" ? "border-primary/30 bg-surface text-primary ms-auto max-w-[80%] font-mono" : "border-border bg-card max-w-[85%] text-foreground"}`}
          >
            {m.text}
          </div>
        ))}
        {mutation.isPending && (
          <div className="rounded-2xl border border-border bg-card p-3 font-mono text-xs text-muted-foreground animate-pulse">
            {t("driver.asking")}
          </div>
        )}
      </div>

      <form onSubmit={send} className="mt-4 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t("driver.ai_placeholder")}
          aria-label={t("driver.ai_placeholder")}
          className="flex-1 rounded-2xl border border-border bg-background px-3 py-3 font-mono text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
        />
        <button
          type="submit"
          aria-label={t("driver.send")}
          disabled={mutation.isPending || !input.trim()}
          className="rounded-2xl bg-primary px-5 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
        >
          →
        </button>
      </form>
    </div>
  );
}
