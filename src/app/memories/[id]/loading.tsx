import { AppFrame } from "@/components/app-frame";

export default function AlbumLoading() {
  return (
    <AppFrame title="Memory album" backHref="/memories">
      <main className="skeleton-fade space-y-4" aria-label="Loading memory album">
        <div className="flex items-center justify-between gap-3 border-b border-line pb-3" aria-hidden="true">
          <div className="space-y-2">
            <div className="ui-skeleton h-5 w-36 rounded-full" />
            <div className="ui-skeleton h-4 w-24 rounded-full" />
          </div>
          <div className="ui-skeleton h-10 w-10 rounded-full" />
        </div>
        <section className="rounded-card bg-white/60 p-5" aria-hidden="true">
          <div className="ui-skeleton h-5 w-36 rounded-full" />
          <div className="ui-skeleton mt-2 h-4 w-52 max-w-full rounded-full" />
          <div className="ui-skeleton mt-4 h-12 rounded-field" />
        </section>
        <div className="grid grid-cols-2 gap-2" aria-hidden="true">
          {Array.from({ length: 6 }, (_, index) => (
            <div className="ui-skeleton aspect-square rounded-card" key={index} />
          ))}
        </div>
      </main>
    </AppFrame>
  );
}
