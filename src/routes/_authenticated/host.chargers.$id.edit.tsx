import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ChargerPhotosEditor, type EditablePhoto } from "@/components/ChargerPhotosEditor";
import { getChargerDetails, saveChargerDetails } from "@/lib/charger-details.functions";
import { PaymentMethodsEditor } from "@/components/PaymentMethods";
import { ChargerHoursEditor } from "@/components/OpeningHours";
import { Button } from "@/components/ui/button";
import { CheckPhotoSlot } from "@/components/CheckPhotoSlot";
import { ConnectorPicker } from "@/components/ConnectorPicker";
import { getMyChargerChecks, saveChargerChecks } from "@/lib/charger-checks.functions";
import type { UploadedPhoto } from "@/lib/charger-photo-upload";
import { Tag, Zap } from "lucide-react";
import { getHostChargerLocation, updateChargerLocation, updateChargerBasics, resubmitCharger } from "@/lib/chargers.functions";
import type { Database } from "@/integrations/supabase/types";

type ConnectorType = Database["public"]["Enums"]["connector_type"];
import { isCityCentre } from "@/lib/country";
import LocationPicker, { type PickedLocation } from "@/components/LocationPicker";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";

export const Route = createFileRoute("/_authenticated/host/chargers/$id/edit")({
  head: () => ({
    meta: [
      { title: `Edit charger photos and access | ${APP_NAME}` },
      { name: "description", content: "Update private charger photos, access directions and the exact map position of your charger in your country." },
      { property: "og:title", content: `Edit charger photos and access | ${APP_NAME}` },
      { property: "og:description", content: "Manage your charger gallery, access note and map position." },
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
  const [photos, setPhotos] = useState<EditablePhoto[] | null>(null);
  const [accessNote, setAccessNote] = useState("");
  const detailsFn = useServerFn(getChargerDetails);
  const saveDetailsFn = useServerFn(saveChargerDetails);
  const details = useQuery({ queryKey: ["charger-details-edit", id], queryFn: () => detailsFn({ data: { id, editing: true } }), retry: false });
  useEffect(() => {
    if (details.data && photos === null) {
      setPhotos(details.data.photos.flatMap((p) => p.path ? [{ path: p.path, url: p.url }] : []));
      setAccessNote(details.data.accessNote);
    }
  }, [details.data, photos]);
  const checksFn = useServerFn(getMyChargerChecks);
  const saveChecksFn = useServerFn(saveChargerChecks);
  const checks = useQuery({ queryKey: ["charger-checks", id], queryFn: () => checksFn({ data: { id } }), retry: false });
  const [plate, setPlate] = useState<UploadedPhoto | null | undefined>(undefined);
  const [powerPhoto, setPowerPhoto] = useState<UploadedPhoto | null>(null);
  useEffect(() => {
    if (checks.data && plate === undefined) {
      setPlate(checks.data.plate);
      setPowerPhoto(checks.data.power);
    }
  }, [checks.data, plate]);
  const formReady = !!loc && photos !== null;
  useEffect(() => {
    // Checklist links point at sections that render after loading; scroll once they exist.
    const target = formReady ? window.location.hash.slice(1) : "";
    if (target) document.getElementById(target)?.scrollIntoView({ block: "start" });
  }, [formReady]);
  const resubmitFn = useServerFn(resubmitCharger);
  const basicsFn = useServerFn(updateChargerBasics);
  const rejected = q.data?.approval_status === "rejected";
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [connector, setConnector] = useState<ConnectorType>("type2");
  const [powerKw, setPowerKw] = useState(1);
  const [price, setPrice] = useState(0.01);
  useEffect(() => {
    if (q.data && !loc) {
      setLoc({ address: q.data.address, latitude: q.data.latitude, longitude: q.data.longitude });
      setName(q.data.name);
      setDescription(q.data.description ?? "");
      setConnector(q.data.connector);
      setPowerKw(q.data.power_kw);
      setPrice(q.data.price_per_kwh);
    }
  }, [q.data, loc]);

  const save = useMutation({
    mutationFn: async () => {
      if (!loc) throw new Error("not_ready");
      if (isCityCentre(loc.latitude, loc.longitude)) throw new Error(t("host.form.pin_required"));
      await basicsFn({ data: { id, name, description, connector, power_kw: powerKw, price_per_kwh: price } });
      await saveFn({ data: { id, ...loc } });
      if (!photos?.length) throw new Error(t("verify.photo_required"));
      await saveDetailsFn({ data: { id, photoPaths: photos.map((p) => p.path), accessNote } });
      if (plate) await saveChecksFn({ data: { id, platePath: plate.path, powerPath: powerPhoto?.path ?? null } });
      else if (rejected) throw new Error(t("host_flow.err_plate_photo"));
      if (rejected) await resubmitFn({ data: { id } });
    },
    onSuccess: () => {
      toast.success(rejected ? t("verify.resubmitted") : t("host.form.location_saved"));
      void qc.invalidateQueries();
      void navigate({ to: "/host" });
    },
    onError: (e) => toast.error(friendlyError(e, t)),
  });

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
      <h1 className="font-display text-2xl font-bold sm:text-3xl">{t("host.form.edit_location")}</h1>
      {q.data && <p className="mt-1 text-sm text-muted-foreground">{q.data.name} · {q.data.city}</p>}
      {q.isError && <p className="mt-6 text-sm text-destructive">{friendlyError(q.error, t)}</p>}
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
          <label className="block space-y-1">
            <span className="text-sm font-semibold">{t("host.form.name")}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} className="w-full rounded-xl border border-border bg-background px-3 py-2 text-base focus:outline-none focus:border-primary" />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold">{t("host.form.description")}</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} className="w-full rounded-xl border border-border bg-background px-3 py-2 text-base focus:outline-none focus:border-primary" />
          </label>
          <div className="space-y-1">
            <span className="text-sm font-semibold">{t("host.form.connector")}</span>
            <ConnectorPicker value={connector} onChange={setConnector} disabled={save.isPending} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-sm font-semibold">{t("host.form.power")}</span>
              <input type="number" min={1} value={powerKw} onChange={(e) => setPowerKw(Number(e.target.value))} required className="w-full rounded-xl border border-border bg-background px-3 py-2 text-base focus:outline-none focus:border-primary" />
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">{t("host.form.price")}</span>
              <input type="number" min={0.01} step={0.01} value={price} onChange={(e) => setPrice(Number(e.target.value))} required className="w-full rounded-xl border border-border bg-background px-3 py-2 text-base focus:outline-none focus:border-primary" />
            </label>
          </div>
          <PaymentMethodsEditor chargerId={id} />
          <LocationPicker value={loc} onChange={setLoc} />
          {details.isError && <p role="alert" className="text-sm text-destructive">{t("common.error_generic")}</p>}
          <div id="charger-photos" className="scroll-mt-24">{photos && <ChargerPhotosEditor photos={photos} onChange={setPhotos} disabled={save.isPending || !photos?.length} title={t("host_flow.photos_public")} help={t("host_flow.photos_public_help")} />}</div>
          {plate !== undefined && <section id="check-photos" className="scroll-mt-24 space-y-2" aria-label={t("host_flow.photos_check")}>
            <h2 className="text-sm font-semibold">{t("host_flow.photos_check")}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <CheckPhotoSlot label={t("host_flow.plate_label")} hint={t("host_flow.plate_hint")} icon={Tag} photo={plate} onChange={setPlate} disabled={save.isPending} />
              <CheckPhotoSlot label={t("host_flow.power_label")} hint={t("host_flow.power_hint")} icon={Zap} photo={powerPhoto} onChange={setPowerPhoto} optional disabled={save.isPending} />
            </div>
          </section>}
          <label id="access-note" className="block scroll-mt-24 space-y-1">
            <span className="text-sm font-semibold">{t("charger_page.access_note")}</span>
            <textarea value={accessNote} onChange={(e) => setAccessNote(e.target.value)} maxLength={500} rows={3} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
            <span className="block text-xs text-muted-foreground">{t("charger_page.access_help")}</span>
          </label>
          <Button
            type="submit"
            disabled={save.isPending || !photos?.length}
            className="w-full rounded-2xl bg-primary py-3 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {save.isPending ? t("host.form.saving") : rejected ? t("verify.fix_resubmit") : t("host.form.save_location")}
          </Button>
        </form>
      )}
      {q.data && <ChargerHoursEditor chargerId={id} />}
    </main>
  );
}
