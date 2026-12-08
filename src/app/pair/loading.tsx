import { AppFrame } from "@/components/app-frame";

export default function PairLoading() {
  return (
    <AppFrame title="Find your partner">
      <main className="skeleton-fade space-y-4" aria-label="Loading pairing">
        <section className="rounded-card bg-white/60 p-5" aria-hidden="true">
          <div className="flex items-center gap-3">
            <div className="ui-skeleton h-16 w-16 shrink-0 rounded-full" />
            <div className="space-y-2">
              <div className="ui-skeleton h-5 w-40 rounded-full" />
              <div className="ui-skeleton h-4 w-28 rounded-full" />
            </div>
          </div>
          <div className="ui-skeleton mt-4 h-4 w-full rounded-full" />
          <div className="ui-skeleton mt-2 h-4 w-4/5 rounded-full" />
          <div className="mt-4 flex gap-2">
            <div className="ui-skeleton h-11 flex-1 rounded-full" />
            <div className="ui-skeleton h-11 w-24 rounded-full" />
          </div>
        </section>
        <section className="rounded-card bg-white/60 p-5" aria-hidden="true">
          <div className="ui-skeleton h-5 w-48 rounded-full" />
          <div className="ui-skeleton mt-2 h-4 w-full rounded-full" />
          <div className="ui-skeleton mt-4 h-3 w-20 rounded-full" />
          <div className="ui-skeleton mt-2 h-11 rounded-field" />
          <div className="ui-skeleton mt-4 h-11 rounded-full" />
        </section>
      </main>
    </AppFrame>
  );
}
