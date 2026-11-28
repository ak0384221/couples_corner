import { getCurrentUser } from "@/lib/supabase/auth";
import { TwoFactorSetup } from "@/components/two-factor-setup";
import { redirect } from "next/navigation";

export default async function TwoFactorPage() {
  if (!await getCurrentUser()) redirect("/login");
  return <TwoFactorSetup />;
}
