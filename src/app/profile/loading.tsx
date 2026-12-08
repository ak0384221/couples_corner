import { AppFrame } from "@/components/app-frame";
import { CoupleFogHeart } from "@/components/couple-fog-heart";
import { Card } from "@/components/ui";

export default function ProfileLoading() {
  return (
    <AppFrame title="Profile" className="profile-page-frame">
      <div className="skeleton-fade space-y-4" aria-label="Loading profile">
        <Card className="love-profile-card text-center">
          <CoupleFogHeart me={null} partner={null} showEmptyAvatars className="profile-couple-visual" />
          <div className="profile-couple-title space-y-2" aria-hidden="true">
            <div className="ui-skeleton mx-auto h-7 w-48 max-w-full rounded-full" />
            <div className="ui-skeleton mx-auto h-4 w-56 max-w-full rounded-full" />
            <div className="ui-skeleton mx-auto mt-4 h-4 w-40 rounded-full" />
          </div>
        </Card>
        <div className="profile-stats grid grid-cols-3 gap-2">
          {Array.from({ length: 3 }, (_, index) => (
            <Card className="h-28 px-2 py-4 text-center" key={index}>
              <div className="ui-skeleton mx-auto h-6 w-12 rounded-full" />
              <div className="ui-skeleton mx-auto mt-3 h-3 w-16 rounded-full" />
            </Card>
          ))}
        </div>
        <div className="ui-skeleton h-12 rounded-full" />
        <div className="ui-skeleton mx-auto h-4 w-24 rounded-full" />
      </div>
    </AppFrame>
  );
}
