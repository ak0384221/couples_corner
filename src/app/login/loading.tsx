import { Heart } from "@/components/heart";

export default function LoginLoading() {
  return (
    <main className="skeleton-fade flex min-h-dvh flex-col justify-center gap-5 px-7 py-12" aria-label="Loading sign in">
      <div className="flex flex-col items-center text-center" aria-hidden="true">
        <div className="login-heart-rings"><Heart size={48} /></div>
        <div className="ui-skeleton mt-4 h-9 w-48 rounded-full" />
        <div className="ui-skeleton mt-3 h-4 w-56 max-w-full rounded-full" />
      </div>
      <div className="space-y-4" aria-hidden="true">
        <div>
          <div className="ui-skeleton mb-2 h-3 w-14 rounded-full" />
          <div className="ui-skeleton h-12 rounded-field" />
        </div>
        <div>
          <div className="ui-skeleton mb-2 h-3 w-20 rounded-full" />
          <div className="ui-skeleton h-12 rounded-field" />
        </div>
        <div className="ui-skeleton h-12 rounded-full" />
      </div>
      <div className="ui-skeleton mx-auto h-4 w-56 max-w-full rounded-full" aria-hidden="true" />
    </main>
  );
}
