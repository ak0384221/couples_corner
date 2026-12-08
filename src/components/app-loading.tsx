export function AppLoading() {
  return (
    <main className="app-loading skeleton-fade min-h-dvh px-5 pb-28 pt-7" aria-label="Loading Couply">
      <div className="love-header mb-6 flex items-start justify-between gap-3">
        <div className="ui-skeleton h-9 w-40 rounded-full" />
        <div className="ui-skeleton h-[42px] w-[42px] rounded-full" />
      </div>
      <div className="space-y-4" aria-hidden="true">
        <section className="rounded-card bg-white/70 p-5">
          <div className="ui-skeleton h-4 w-44 rounded-full" />
          <div className="ui-skeleton mt-3 h-7 w-56 max-w-full rounded-full" />
          <div className="ui-skeleton mt-4 h-11 w-36 rounded-full" />
        </section>
        <div className="flex items-center justify-between">
          <div className="ui-skeleton h-6 w-28 rounded-full" />
          <div className="ui-skeleton h-4 w-24 rounded-full" />
        </div>
        <section className="rounded-card bg-white/65 p-5">
          <div className="flex justify-between gap-4">
            <div className="flex-1 space-y-3">
              <div className="ui-skeleton h-5 w-40 max-w-full rounded-full" />
              <div className="ui-skeleton h-4 w-48 max-w-full rounded-full" />
              <div className="ui-skeleton h-4 w-32 max-w-full rounded-full" />
            </div>
            <div className="ui-skeleton h-6 w-20 rounded-full" />
          </div>
        </section>
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 4 }, (_, index) => (
            <div className="ui-skeleton h-28 rounded-card" key={index} />
          ))}
        </div>
      </div>
    </main>
  );
}
