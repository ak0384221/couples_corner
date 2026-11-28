// Authorization helper. Always uses getUser(), which asks Supabase Auth to verify
// the token. getSession() only reads the cookie and must not be trusted on the server.
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "./server";

export const getCurrentUser = cache(async function getCurrentUser() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const requireUser = cache(async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();
  const { data: assurance, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw new Error("We could not verify your sign-in assurance. Please try again.");
  if (assurance.currentLevel !== "aal2") {
    redirect(assurance.nextLevel === "aal2" ? "/login?mfa=1" : "/two-factor");
  }
  return user;
});
