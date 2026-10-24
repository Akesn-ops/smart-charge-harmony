import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { deleteMyAccount, exportMyData } from "@/lib/account-data.functions";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";

/** Profile section: download a copy of the caller's own data, or close the account. */
export function YourDataSection() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const exportFn = useServerFn(exportMyData);
  const deleteFn = useServerFn(deleteMyAccount);
  const [typed, setTyped] = useState("");
  const word = t("your_data.confirm_word");
  const matches = typed.trim().toLocaleUpperCase() === word.toLocaleUpperCase();

  const download = useMutation({
    mutationFn: () => exportFn(),
    onSuccess: (data) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${APP_NAME.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-my-data-${data.exported_at.slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(t("your_data.downloaded"));
    },
    onError: (err) => toast.error(friendlyError(err, t)),
  });

  const remove = useMutation({
    mutationFn: () => deleteFn({ data: { confirm: typed.trim() } }),
    onSuccess: async () => {
      toast.success(t("your_data.deleted"));
      await supabase.auth.signOut({ scope: "local" });
      qc.clear();
      void navigate({ to: "/" });
    },
    onError: (err) => toast.error(friendlyError(err, t)),
  });

  return (
    <section
      className="mt-6 space-y-4 border-t border-border py-6"
      aria-labelledby="your-data-title"
    >
      <h2 id="your-data-title" className="font-sans text-lg font-semibold">
        {t("your_data.title")}
      </h2>
      <details className="text-sm text-muted-foreground"><summary className="min-h-11 cursor-pointer py-3 font-medium">{t("admin_space.help")}</summary><p>{t("your_data.download_body")}</p></details>
      <Button
        type="button"
        variant="outline"
        onClick={() => download.mutate()}
        disabled={download.isPending}
        className="w-full rounded-2xl"
      >
        <Download /> {download.isPending ? t("your_data.downloading") : t("your_data.download")}
      </Button>

      <details className="border-t border-border pt-4">
        <summary className="min-h-11 cursor-pointer py-3 font-sans font-semibold text-destructive">
          {t("your_data.delete_title")}
        </summary>
        <div className="space-y-3 pb-4">
        <p className="text-sm leading-relaxed">{t("your_data.delete_warning")}</p>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold">
            {t("your_data.confirm_label", { word })}
          </span>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm focus:outline-none focus:border-destructive"
          />
        </label>
        <Button
          type="button"
          variant="destructive"
          onClick={() => remove.mutate()}
          disabled={!matches || remove.isPending}
          className="w-full rounded-2xl"
        >
          <Trash2 /> {remove.isPending ? t("your_data.deleting") : t("your_data.delete")}
        </Button>
        </div>
      </details>
      <Link to="/legal" className="inline-block text-sm font-semibold text-primary underline">
        {t("your_data.privacy_link")}
      </Link>
    </section>
  );
}
