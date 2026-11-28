export function photoUrl(path: string): string {
  return `/api/photos/${path.split("/").map(encodeURIComponent).join("/")}`;
}
