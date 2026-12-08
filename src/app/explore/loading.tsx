import { AppFrame } from "@/components/app-frame";

export default function ExploreLoading() {
  return (
    <AppFrame title="Explore">
      <main className="explore-page skeleton-fade" aria-label="Loading Explore">
        <div className="mb-5 space-y-2" aria-hidden="true">
          <div className="ui-skeleton h-4 w-full rounded-full" />
          <div className="ui-skeleton h-4 w-4/5 rounded-full" />
        </div>
        <div className="ui-skeleton mb-5 h-14 rounded-card" aria-hidden="true" />
        <div className="mb-4 space-y-2" aria-hidden="true">
          <div className="ui-skeleton h-3 w-24 rounded-full" />
          <div className="ui-skeleton h-12 rounded-field" />
        </div>
        <div className="space-y-4" aria-hidden="true">
          {Array.from({ length: 3 }, (_, index) => (
            <article className="rounded-card bg-white/60 p-5" key={index}>
              <div className="ui-skeleton h-4 w-full rounded-full" />
              <div className="ui-skeleton mt-2 h-4 w-11/12 rounded-full" />
              <div className="ui-skeleton mt-2 h-4 w-3/4 rounded-full" />
              <div className="ui-skeleton mt-4 h-3 w-28 rounded-full" />
            </article>
          ))}
        </div>
      </main>
    </AppFrame>
  );
}
