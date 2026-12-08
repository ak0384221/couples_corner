import { AppFrame } from "@/components/app-frame";
import { ProfileFormSkeleton } from "@/components/profile-form-skeleton";

export default function EditProfileLoading() {
  return (
    <AppFrame title="Edit my profile" backHref="/profile">
      <main className="skeleton-fade" aria-label="Loading profile form">
        <ProfileFormSkeleton />
      </main>
    </AppFrame>
  );
}
