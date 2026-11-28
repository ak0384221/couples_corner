import "server-only";
import sharp from "sharp";
import { MAX_PHOTO_BYTES } from "@/lib/photo-limits";

export async function normalizeJpeg(file: File, label: string, maxBytes = MAX_PHOTO_BYTES): Promise<Uint8Array> {
  if (file.size === 0) throw new Error(`${label} is missing.`);
  if (file.size > maxBytes) throw new Error(`${label} must be ${Math.floor(maxBytes / 1024)} KB or smaller.`);
  if (file.type !== "image/jpeg") throw new Error(`${label} must be a JPEG image.`);

  try {
    const input = Buffer.from(await file.arrayBuffer());
    const image = sharp(input, { failOn: "error", limitInputPixels: 40_000_000 });
    const metadata = await image.metadata();
    if (metadata.format !== "jpeg") throw new Error("not_jpeg");
    const output = await image.rotate().jpeg({ quality: 90 }).toBuffer();
    if (output.byteLength > maxBytes) throw new Error("too_large");
    return new Uint8Array(output);
  } catch (error) {
    if (error instanceof Error && error.message === "too_large") {
      throw new Error(`${label} must be ${Math.floor(maxBytes / 1024)} KB or smaller.`);
    }
    if (error instanceof Error && error.message === "not_jpeg") {
      throw new Error(`${label} must be a valid JPEG image.`);
    }
    if (error instanceof Error && error.message.startsWith(label)) throw error;
    throw new Error(`${label} must be a valid JPEG image.`);
  }
}
