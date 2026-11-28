import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ExplorePost } from "@/lib/explore-categories";
export type { ExploreCategory, ExplorePost } from "@/lib/explore-categories";

export async function getExplorePosts(): Promise<ExplorePost[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_explore_posts");

  if (error) throw new Error(`Could not load Explore posts: ${error.message}`);
  return data ?? [];
}
