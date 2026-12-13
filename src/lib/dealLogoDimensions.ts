import sharp from "sharp";
import { join } from "node:path";

// Server-side only. Preserve the source ratio while CSS controls the display size.
const measured = new Map<string, Promise<{ width: number; height: number }>>();
export function logoDimensions(src: string) {
  if (!/^\/logos\/(banks|partners)\/[\w.-]+\.(svg|webp|png|jpe?g)$/i.test(src))
    throw new Error("Expected a registered local deal logo: " + src);
  const hit = measured.get(src);
  if (hit) return hit;
  const result = sharp(join(process.cwd(), "public", src)).metadata().then(({ width, height }) => {
    if (!width || !height) throw new Error("Missing logo dimensions: " + src);
    return { width, height };
  });
  measured.set(src, result);
  return result;
}
