import { AppFrame } from "@/components/app-frame";

function ChoiceSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="flex flex-wrap gap-2" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className={`ui-skeleton h-9 rounded-full ${index === 0 ? "w-20" : index === 1 ? "w-24" : "w-16"}`} key={index} />
      ))}
    </div>
  );
}

export default function NewDateLoading() {
  return (
    <AppFrame title="Plan our date" backHref="/">
      <main className="skeleton-fade space-y-4" aria-label="Loading date planner">
        <section className="rounded-card bg-white/60 p-5" aria-hidden="true">
          <div className="ui-skeleton h-6 w-52 rounded-full" />
          <div className="ui-skeleton mt-2 h-4 w-44 rounded-full" />
          <div className="ui-skeleton mt-5 h-3 w-16 rounded-full" />
          <div className="mt-2"><ChoiceSkeleton count={4} /></div>
          <div className="ui-skeleton mt-5 h-3 w-32 rounded-full" />
          <div className="mt-2"><ChoiceSkeleton count={3} /></div>
        </section>
        <section className="rounded-card bg-white/60 p-5" aria-hidden="true">
          <div className="ui-skeleton h-6 w-32 rounded-full" />
          <div className="ui-skeleton mt-2 h-4 w-52 rounded-full" />
          <div className="mt-4 space-y-2">
            <div className="ui-skeleton h-10 rounded-field" />
            <div className="ui-skeleton h-10 rounded-field" />
          </div>
          <div className="ui-skeleton mt-4 h-3 w-28 rounded-full" />
          <div className="ui-skeleton mt-2 h-11 rounded-field" />
          <div className="ui-skeleton mt-3 h-11 rounded-field" />
        </section>
        <section className="rounded-card bg-white/60 p-5" aria-hidden="true">
          <div className="ui-skeleton h-6 w-48 rounded-full" />
          <div className="ui-skeleton mt-2 h-4 w-44 rounded-full" />
          <div className="mt-4 space-y-3">
            <div className="ui-skeleton h-11 rounded-field" />
            <div className="ui-skeleton h-11 rounded-field" />
            <div className="ui-skeleton h-3 w-52 rounded-full" />
          </div>
          <div className="ui-skeleton mt-4 h-3 w-24 rounded-full" />
          <div className="mt-2"><ChoiceSkeleton count={4} /></div>
        </section>
        <section className="rounded-card bg-white/60 p-5" aria-hidden="true">
          <div className="ui-skeleton h-6 w-44 rounded-full" />
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index}>
              <div className="ui-skeleton mt-4 h-3 w-36 rounded-full" />
              <div className="mt-2"><ChoiceSkeleton count={3} /></div>
            </div>
          ))}
        </section>
        <div className="ui-skeleton h-12 rounded-full" aria-hidden="true" />
      </main>
    </AppFrame>
  );
}
