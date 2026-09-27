import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { getHostChargerLocation, updateChargerLocation } from "@/lib/chargers.functions";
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
  useEffect(() => {
    if (q.data && !loc) setLoc({ address: q.data.address, latitude: q.data.latitude, longitude: q.data.longitude });
  }, [q.data, loc]);

  const save = useMutation({
    mutationFn: () => {
      if (!loc) throw new Error("not_ready");
      if (isCityCentre(loc.latitude, loc.longitude)) throw new Error(t("host.form.pin_required"));
      return saveFn({ data: { id, ...loc } });
    },
    onSuccess: () => {
      toast.success(t("host.form.location_saved"));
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
          <LocationPicker value={loc} onChange={setLoc} />
          <button
            type="submit"
            disabled={save.isPending}
            className="w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {save.isPending ? t("host.form.saving") : t("host.form.save_location")}
          </button>
        </form>
      )}
    </main>
  );
}
