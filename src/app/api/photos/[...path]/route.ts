import { requireUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  await requireUser();
  const { path } = await params;
  const objectPath = path.join("/");
  const allowed =
    new RegExp(`^avatars/${uuid}/${uuid}\\.jpg$`).test(objectPath) ||
    new RegExp(`^${uuid}/albums/${uuid}\\.jpg$`).test(objectPath);
  if (!allowed) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: image, error } = await supabase.storage.from("photos").download(objectPath);
  if (error || !image) {
    if (error) console.error("Authorized photo download failed.", error);
    return new Response("Not found", { status: 404 });
  }

  return new Response(image.stream(), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
