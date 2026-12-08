import { AppFrame } from "@/components/app-frame";
import { ProfileFormSkeleton } from "@/components/profile-form-skeleton";

export default function ProfileSetupLoading() {
  return (
    <AppFrame title="Make your profile">
      <main className="skeleton-fade" aria-label="Loading profile setup">
        <ProfileFormSkeleton showIntro />
      </main>
    </AppFrame>
  );
}
