import { Card } from "@/components/ui";

export function ProfileFormSkeleton({ showIntro = false }: { showIntro?: boolean }) {
  return (
    <Card>
      {showIntro ? (
        <div className="mb-5 space-y-2" aria-hidden="true">
          <div className="ui-skeleton h-4 w-full rounded-full" />
          <div className="ui-skeleton h-4 w-4/5 rounded-full" />
        </div>
      ) : null}
      <div className="space-y-4" aria-hidden="true">
        <div className="flex items-center gap-3">
          <div className="ui-skeleton h-16 w-16 shrink-0 rounded-full" />
          <div className="ui-skeleton h-4 w-40 rounded-full" />
        </div>
        <div>
          <div className="ui-skeleton mb-2 h-3 w-24 rounded-full" />
          <div className="ui-skeleton h-11 rounded-field" />
        </div>
        <div>
          <div className="ui-skeleton mb-2 h-3 w-36 rounded-full" />
          <div className="ui-skeleton h-11 rounded-field" />
        </div>
        <div>
          <div className="ui-skeleton mb-2 h-3 w-28 rounded-full" />
          <div className="ui-skeleton h-24 rounded-field" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="ui-skeleton h-16 rounded-field" />
          <div className="ui-skeleton h-16 rounded-field" />
        </div>
        <div>
          <div className="ui-skeleton mb-2 h-3 w-44 rounded-full" />
          <div className="ui-skeleton h-11 rounded-field" />
        </div>
        <div className="ui-skeleton h-12 rounded-full" />
      </div>
    </Card>
  );
}
