import type { PlatformId } from "./platforms.js";
import { mediumImageSize } from "./cloudflareImageService.js";
import { detectImageMimeType } from "./imageProcessingService.js";

type ImageInput = { prompt: string; platform: PlatformId; referenceImage?: { mimeType: "image/png" | "image/jpeg" | "image/webp"; data: string } };
function err(message: string, status?: number) { return Object.assign(new Error(message), status ? { status } : {}); }

export async function generatePollinationsImage(input: ImageInput) {
  const key = process.env.POLLINATIONS_API_KEY;
  if (!key) throw err("POLLINATIONS_API_KEY is not configured.");
  const base = (process.env.POLLINATIONS_API_BASE_URL || "https://gen.pollinations.ai").replace(/\/+$/, "");
  const model = process.env.POLLINATIONS_IMAGE_MODEL || "black-forest-labs/flux.2-klein-4b";
  const url = `${base}/v1/images/${input.referenceImage ? "edits" : "generations"}`;
  const size = mediumImageSize(input.platform);
  const body: Record<string, unknown> = { model, prompt: input.prompt, width: size.width, height: size.height, n: 1, response_format: "b64_json", safe: "privacy", seed: Math.floor(Math.random() * 2_147_483_647) };
  if (input.referenceImage) body.image = `data:${input.referenceImage.mimeType};base64,${input.referenceImage.data}`;
  const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), Number(process.env.API_TIMEOUT_MS || 60_000));
  try {
    const response = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Pollinations-Safe": "privacy" }, body: JSON.stringify(body), signal: controller.signal });
    const contentType = response.headers.get("content-type") || "";
    if (contentType.startsWith("image/")) {
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!response.ok) throw err(`Pollinations image request failed (${response.status})`, response.status);
      return { bytes, mimeType: await detectImageMimeType(bytes), provider: "pollinations", model };
    }
    const payload = await response.json() as { data?: Array<{ b64_json?: string; url?: string }>; error?: { message?: string } };
    if (!response.ok) throw err(payload.error?.message || `Pollinations image request failed (${response.status})`, response.status);
    const item = payload.data?.[0];
    if (item?.b64_json) {
      const bytes = Buffer.from(item.b64_json, "base64");
      return { bytes, mimeType: await detectImageMimeType(bytes), provider: "pollinations", model };
    }
    if (item?.url) {
      const download = await fetch(item.url, { signal: controller.signal });
      if (!download.ok) throw err("Could not download the Pollinations image result.", download.status);
      const bytes = Buffer.from(await download.arrayBuffer());
      return { bytes, mimeType: await detectImageMimeType(bytes), provider: "pollinations", model };
    }
    throw err("Pollinations returned no image data.");
  } finally { clearTimeout(timeout); }
}
