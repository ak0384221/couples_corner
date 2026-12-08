import { AppFrame } from "@/components/app-frame";
import { Card } from "@/components/ui";

export function NotificationsLoading() {
  return (
    <AppFrame title="Notifications" backHref="/">
      <div className="skeleton-fade space-y-3" aria-label="Loading notifications">
        {Array.from({ length: 3 }, (_, index) => (
          <Card className="flex gap-3 p-5" key={index}>
            <div className="ui-skeleton mt-1 h-3 w-3 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1">
              <div className="ui-skeleton h-4 w-full rounded-full" />
              <div className="ui-skeleton mt-2 h-3 w-36 rounded-full" />
              <div className="mt-4 flex justify-between">
                <div className="ui-skeleton h-4 w-16 rounded-full" />
                <div className="ui-skeleton h-3 w-20 rounded-full" />
              </div>
            </div>
          </Card>
        ))}
      </div>
    </AppFrame>
  );
}
