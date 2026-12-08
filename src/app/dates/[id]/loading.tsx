import { AppFrame } from "@/components/app-frame";

export default function DateDetailLoading() {
  return (
    <AppFrame title="Our date" backHref="/">
      <main className="skeleton-fade space-y-4" aria-label="Loading date details">
        <section className="rounded-card bg-white/65 p-5 text-center" aria-hidden="true">
          <div className="ui-skeleton mx-auto h-12 w-12 rounded-full" />
          <div className="ui-skeleton mx-auto mt-3 h-6 w-40 rounded-full" />
          <div className="ui-skeleton mx-auto mt-2 h-4 w-56 max-w-full rounded-full" />
          <div className="ui-skeleton mx-auto mt-4 h-6 w-24 rounded-full" />
        </section>
        <section className="rounded-card bg-white/60 p-5" aria-hidden="true">
          {Array.from({ length: 6 }, (_, index) => (
            <div className="flex justify-between gap-4 border-b border-line py-3 last:border-0" key={index}>
              <div className="ui-skeleton h-4 w-24 rounded-full" />
              <div className="ui-skeleton h-4 w-32 rounded-full" />
            </div>
          ))}
          <div className="ui-skeleton mt-4 h-11 rounded-full" />
        </section>
        <section className="rounded-card bg-white/60 p-5" aria-hidden="true">
          <div className="ui-skeleton h-4 w-44 rounded-full" />
          <div className="ui-skeleton mt-4 h-11 rounded-full" />
          <div className="ui-skeleton mt-3 h-11 rounded-full" />
        </section>
      </main>
    </AppFrame>
  );
}
