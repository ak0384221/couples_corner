export default function TwoFactorLoading() {
  return (
    <main className="skeleton-fade mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-7 py-12" aria-label="Loading two-factor setup">
      <div aria-hidden="true">
        <div className="ui-skeleton h-9 w-56 max-w-full rounded-full" />
        <div className="ui-skeleton mt-3 h-4 w-full rounded-full" />
        <div className="ui-skeleton mt-2 h-4 w-4/5 rounded-full" />
      </div>
      <div className="ui-skeleton h-12 rounded-full" aria-hidden="true" />
    </main>
  );
}
