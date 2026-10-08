import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getHostChargerLocation, updateChargerLocation, resubmitCharger } from "@/lib/chargers.functions";
import { isCityCentre } from "@/lib/country";
import LocationPicker, { type PickedLocation } from "@/components/LocationPicker";

export const Route = createFileRoute("/_authenticated/host/chargers/$id/edit")({
  head: () => ({
    meta: [
      { title: "Edit charger location | ChargeLink Lebanon" },
      { name: "description", content: "Correct the exact address and map position of a charger you host in Lebanon." },
      { property: "og:title", content: "Edit charger location | ChargeLink Lebanon" },
      { property: "og:description", content: "Move your charger's pin to its exact spot so drivers find it." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EditChargerLocation,
});

function EditChargerLocation() {
  const { id } = Route.useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const getFn = useServerFn(getHostChargerLocation);
  const saveFn = useServerFn(updateChargerLocation);
  const q = useQuery({ queryKey: ["host-charger-location", id], queryFn: () => getFn({ data: { id } }), retry: false });
  const [loc, setLoc] = useState<PickedLocation | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const resubmitFn = useServerFn(resubmitCharger);
  const rejected = q.data?.approval_status === "rejected";
  useEffect(() => {
    if (q.data && !loc) setLoc({ address: q.data.address, latitude: q.data.latitude, longitude: q.data.longitude });
  }, [q.data, loc]);

  const save = useMutation({
    mutationFn: async () => {
      if (!loc) throw new Error("not_ready");
      if (isCityCentre(loc.latitude, loc.longitude)) throw new Error(t("host.form.pin_required"));
      await saveFn({ data: { id, ...loc } });
      if (rejected) {
        let photo_path: string | undefined;
        if (photo) {
          const { data: u } = await supabase.auth.getUser();
          if (!u.user) throw new Error("Not signed in");
          const ext = (photo.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
          photo_path = `${u.user.id}/${crypto.randomUUID()}.${ext}`;
          const up = await supabase.storage.from("charger-photos").upload(photo_path, photo, { contentType: photo.type });
          if (up.error) throw new Error(up.error.message);
        }
        await resubmitFn({ data: { id, photo_path } });
      }
    },
    onSuccess: () => {
      toast.success(rejected ? t("verify.resubmitted") : t("host.form.location_saved"));
      void qc.invalidateQueries();
      void navigate({ to: "/host" });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
      <h1 className="font-display text-3xl font-extrabold uppercase tracking-tighter">{t("host.form.edit_location")}</h1>
      {q.data && <p className="mt-1 text-sm text-muted-foreground">{q.data.name} · {q.data.city}</p>}
      {q.isError && <p className="mt-6 font-mono text-xs text-destructive">{(q.error as Error).message}</p>}
      {loc && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-6"
        >
          {rejected && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3">
              <p className="text-sm font-semibold text-destructive">{t("verify.status_rejected")}</p>
              {q.data?.rejection_reason && <p className="mt-1 text-sm text-destructive">{t("verify.reason")}: {q.data.rejection_reason}</p>}
              <p className="mt-1 text-xs text-muted-foreground">{t("verify.fix_hint")}</p>
            </div>
          )}
          <LocationPicker value={loc} onChange={setLoc} />
          {rejected && (
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-muted-foreground">{t("verify.photo_label")}</label>
              {q.data?.photo_url && !photo && <img src={q.data.photo_url} alt={q.data.name} className="mb-2 h-32 w-full rounded-xl object-cover" />}
              <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} className="block w-full text-sm" />
            </div>
          )}
          <button
            type="submit"
            disabled={save.isPending}
            className="w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {save.isPending ? t("host.form.saving") : rejected ? t("verify.fix_resubmit") : t("host.form.save_location")}
          </button>
        </form>
      )}
    </main>
  );
}
