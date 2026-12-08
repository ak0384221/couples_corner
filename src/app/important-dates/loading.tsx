import { AppFrame } from "@/components/app-frame";

export default function ImportantDatesLoading() {
  return (
    <AppFrame title="Important dates" backHref="/">
      <main className="skeleton-fade space-y-5" aria-label="Loading important dates" aria-hidden="true">
        <div className="space-y-2">
          <div className="ui-skeleton h-4 w-full rounded-full" />
          <div className="ui-skeleton h-4 w-4/5 rounded-full" />
        </div>
        <section className="rounded-card bg-white/65 p-5">
          <div className="ui-skeleton mb-4 h-5 w-40 rounded-full" />
          <div className="ui-skeleton h-3 w-28 rounded-full" />
          <div className="ui-skeleton mt-2 h-11 rounded-field" />
          <div className="ui-skeleton mt-4 h-3 w-24 rounded-full" />
          <div className="ui-skeleton mt-2 h-11 rounded-field" />
          <div className="ui-skeleton mt-4 h-11 rounded-full" />
        </section>
        <div className="ui-skeleton h-7 w-36 rounded-full" />
        {Array.from({ length: 3 }, (_, index) => (
          <section className="rounded-card bg-white/60 p-5" key={index}>
            <div className="ui-skeleton h-5 w-40 rounded-full" />
            <div className="ui-skeleton mt-2 h-4 w-52 max-w-full rounded-full" />
          </section>
        ))}
      </main>
    </AppFrame>
  );
}
