import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getMyReferralCode } from "@/lib/referrals.functions";
import { whatsappShareUrl } from "@/lib/share-links";

export { chargerShareUrl, inviteUrl, whatsappShareUrl } from "@/lib/share-links";

/** The signed-in user's share code, created on first use and cached for the session. */
export function useMyReferralCode() {
  const fn = useServerFn(getMyReferralCode);
  return useQuery({
    queryKey: ["my-referral-code"],
    queryFn: () => fn(),
    staleTime: Infinity,
    select: (r) => r.code,
  });
}

/**
 * A share link with copy and WhatsApp buttons. `message` is the WhatsApp text; the URL is
 * appended when the message does not already contain it.
 */
export function ShareLink({
  url,
  message,
  label,
}: {
  url: string;
  message: string;
  label?: string;
}) {
  const { t } = useTranslation();
  const text = message.includes(url) ? message : `${message} ${url}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("share.link_copied"));
    } catch {
      toast.error(t("share.share_failed"));
    }
  };
  return (
    <div className="space-y-2">
      {label && (
        <span className="block font-mono text-[10px] font-bold uppercase text-muted-foreground">
          {label}
        </span>
      )}
      <input
        readOnly
        value={url}
        dir="ltr"
        aria-label={label ?? t("referral.link")}
        onFocus={(e) => e.currentTarget.select()}
        className="w-full rounded-xl border border-border bg-muted px-3 py-2 font-mono text-xs text-muted-foreground"
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => void copy()}>
          <Copy className="size-4" />
          {t("referral.copy")}
        </Button>
        <Button asChild variant="outline" size="sm">
          <a href={whatsappShareUrl(text)} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="size-4" />
            {t("referral.whatsapp")}
          </a>
        </Button>
      </div>
    </div>
  );
}
