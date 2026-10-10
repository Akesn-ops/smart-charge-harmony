import { Skeleton } from "@/components/ui/skeleton";

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="h-6 w-20" />
        </div>
      ))}
    </div>
  );
}

export function PanelSkeleton() {
  return (
    <div className="rounded-2xl border border-border bg-card p-6" aria-hidden>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-4 h-8 w-3/5" />
      <Skeleton className="mt-2 h-3 w-4/5" />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-16 rounded-xl" />
        ))}
      </div>
      <Skeleton className="mt-6 h-40 rounded-2xl" />
    </div>
  );
}

/** Placeholder shown while the map bundle and tiles load. */
export function MapSkeleton({ label }: { label: string }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-surface" role="status">
      <span className="sr-only">{label}</span>
      <Skeleton className="absolute inset-0 rounded-none opacity-60" />
      <div className="absolute inset-x-6 top-1/3 flex justify-center gap-6" aria-hidden>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-7 w-16 rounded-full" />
        ))}
      </div>
    </div>
  );
}

/** Charger page layout placeholder: gallery, title, facts and actions. */
export function DetailSkeleton({ label }: { label: string }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6" role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden>
        <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
        <Skeleton className="mt-5 h-7 w-3/5" />
        <Skeleton className="mt-2 h-4 w-2/5" />
        <div className="mt-5 grid grid-cols-3 gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
        <Skeleton className="mt-5 h-24 w-full rounded-2xl" />
        <Skeleton className="mt-5 h-11 w-full rounded-xl" />
      </div>
    </main>
  );
}
