import { AppFrame } from "@/components/app-frame";

export default function SettingsLoading() {
  return (
    <AppFrame title="Settings">
      <main className="skeleton-fade space-y-4" aria-label="Loading settings">
        <section className="rounded-card bg-white/60 p-5" aria-hidden="true">
          <div className="ui-skeleton h-5 w-36 rounded-full" />
          <div className="ui-skeleton mt-2 h-4 w-28 rounded-full" />
        </section>
        <section className="rounded-card bg-white/60 p-5" aria-hidden="true">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="ui-skeleton h-5 w-28 rounded-full" />
              <div className="ui-skeleton h-3 w-full rounded-full" />
              <div className="ui-skeleton h-3 w-4/5 rounded-full" />
            </div>
            <div className="ui-skeleton h-10 w-16 shrink-0 rounded-full" />
          </div>
        </section>
        <section className="rounded-card bg-white/60 p-5" aria-hidden="true">
          <div className="ui-skeleton mb-4 h-5 w-40 rounded-full" />
          <div className="ui-skeleton h-3 w-20 rounded-full" />
          <div className="ui-skeleton mt-2 h-11 rounded-field" />
          <div className="ui-skeleton mt-4 h-3 w-24 rounded-full" />
          <div className="ui-skeleton mt-2 h-11 rounded-field" />
          <div className="ui-skeleton mt-4 h-11 rounded-full" />
        </section>
        <section className="rounded-card bg-white/60 p-5" aria-hidden="true">
          <div className="ui-skeleton h-5 w-36 rounded-full" />
          <div className="ui-skeleton mt-2 h-4 w-full rounded-full" />
          <div className="ui-skeleton mt-4 h-11 rounded-full" />
        </section>
        <div className="ui-skeleton h-12 rounded-full" aria-hidden="true" />
        <div className="ui-skeleton h-12 rounded-full" aria-hidden="true" />
      </main>
    </AppFrame>
  );
}
