import { notFound } from "next/navigation";
import { ProfileForm } from "@/components/profile-form";
import { AppFrame } from "@/components/app-frame";
import { Card, ErrorMessage } from "@/components/ui";
import { requireUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/text";
import { photoUrl } from "@/lib/photo-url";

export default async function EditProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ cleanup?: string }>;
}) {
  const params = await searchParams;
  const user = await requireUser();
  const supabase = await createClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("name, username, bio, birth_day, birth_month, birth_year, photo_path")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Could not load your profile: ${error.message}`);
  if (!profile) notFound();
  return (
    <AppFrame title="Edit my profile" backHref="/profile">
      <Card>
        {params.cleanup === "failed" ? <ErrorMessage>{t.settings.avatarCleanupFailed}</ErrorMessage> : null}
        <ProfileForm profile={profile} avatarUrl={profile.photo_path ? photoUrl(profile.photo_path) : null} editing />
      </Card>
    </AppFrame>
  );
}
