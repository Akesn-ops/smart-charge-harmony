import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Star } from "lucide-react";
import { submitReview } from "@/lib/reviews.functions";

export function ReviewForm({
  sessionId,
  authorRole,
  onDone,
}: {
  sessionId: string;
  authorRole: "driver" | "host";
  onDone?: () => void;
}) {
  const { t } = useTranslation();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const fn = useServerFn(submitReview);
  const m = useMutation({
    mutationFn: () => fn({ data: { session_id: sessionId, rating, comment, author_role: authorRole } }),
    onSuccess: () => onDone?.(),
  });

  return (
    <div className="brut rounded-2xl bg-card p-4">
      <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        {authorRole === "driver" ? t("review.rate_host") : t("review.rate_driver")}
      </div>
      <div className="mt-3 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            onClick={() => setRating(n)}
            className={`grid size-9 place-items-center rounded-xl border-2 border-ink ${n <= rating ? "bg-electric text-ink" : "bg-background"}`}
            aria-label={t("review.stars_label", { n })}
          >
            <Star className="size-4" fill={n <= rating ? "currentColor" : "none"} strokeWidth={2.5} />
          </button>
        ))}
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder={t("review.comment_placeholder")}
        className="brut mt-3 block w-full rounded-2xl bg-background p-3 font-mono text-sm"
        rows={3}
      />
      <button
        onClick={() => m.mutate()}
        disabled={m.isPending || m.isSuccess}
        className="brut mt-3 w-full rounded-2xl bg-electric px-4 py-2 font-display font-extrabold uppercase text-ink disabled:opacity-60"
      >
        {m.isSuccess ? t("review.sent") : m.isPending ? t("review.sending") : t("review.submit")}
      </button>
      {m.error && <p className="mt-2 font-mono text-xs text-destructive">{(m.error as Error).message}</p>}
    </div>
  );
}
