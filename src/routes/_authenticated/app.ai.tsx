import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react";
import { chatAssistant } from "@/lib/ai.functions";

export const Route = createFileRoute("/_authenticated/app/ai")({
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
          lang: (i18n.language.slice(0, 2) as "es" | "en" | "ar") ?? "es",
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
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-6">
      <div className="mb-4">
        <span className="inline-flex items-center gap-2 bg-ink px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-electric">
          <Sparkles className="size-3" /> {t("driver.ask_ai")}
        </span>
        <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-tighter">
          {t("driver.ai_intro")}
        </h1>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto">
        {messages.length === 0 && (
          <div className="brut bg-electric p-4 font-mono text-xs text-ink">
            {t("driver.ai_placeholder")}
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`brut p-3 text-sm ${m.role === "user" ? "bg-ink text-electric ms-auto max-w-[80%] font-mono" : "bg-card max-w-[85%]"}`}
          >
            {m.text}
          </div>
        ))}
        {mutation.isPending && (
          <div className="brut bg-card p-3 font-mono text-xs text-muted-foreground animate-pulse">
            {t("driver.asking")}
          </div>
        )}
      </div>

      <form onSubmit={send} className="mt-4 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t("driver.ai_placeholder")}
          className="brut flex-1 bg-background px-3 py-3 font-mono text-sm focus:outline-none focus:bg-electric/20"
        />
        <button
          type="submit"
          disabled={mutation.isPending || !input.trim()}
          className="brut bg-electric px-5 font-display font-extrabold uppercase text-ink disabled:opacity-50"
        >
          →
        </button>
      </form>
    </div>
  );
}
