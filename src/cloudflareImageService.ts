import sharp from "sharp";
import { platformPresets, type PlatformId } from "./platforms.js";

type ImageInput = { prompt: string; platform: PlatformId; referenceImage?: { mimeType: "image/png" | "image/jpeg" | "image/webp"; data: string } };

export function mediumImageSize(platform: PlatformId) {
  const preset = platformPresets[platform]; const configuredMaxSide = Number(process.env.IMAGE_MAX_DIMENSION || 512); const maxSide = Math.max(256, Math.min(1536, Number.isFinite(configuredMaxSide) ? configuredMaxSide : 512));
  const scale = Math.min(maxSide / preset.width, maxSide / preset.height);
  const size = (value: number) => Math.max(256, Math.round((value * scale) / 16) * 16);
  return { width: size(preset.width), height: size(preset.height) };
}

function err(message: string, status?: number) { return Object.assign(new Error(message), status ? { status } : {}); }

export async function generateCloudflareImage(input: ImageInput) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID; const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !token) throw err("Cloudflare Workers AI account ID or API token is not configured.");
  const model = process.env.CLOUDFLARE_IMAGE_MODEL || "@cf/black-forest-labs/flux-2-klein-4b";
  const pathModel = model.split("/").map(encodeURIComponent).join("/");
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${pathModel}`;
  const size = mediumImageSize(input.platform); const form = new FormData();
  form.set("prompt", input.prompt.slice(0, 2048)); form.set("width", String(size.width)); form.set("height", String(size.height));
  if (input.referenceImage) {
    const inputBytes = Buffer.from(input.referenceImage.data, "base64");
    const small = await sharp(inputBytes, { limitInputPixels: 40_000_000 }).resize(500, 500, { fit: "inside" }).png().toBuffer();
    form.set("input_image_0", new Blob([new Uint8Array(small)], { type: "image/png" }), "reference.png");
  }
  const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), Number(process.env.API_TIMEOUT_MS || 60_000));
  try {
    const response = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form, signal: controller.signal });
    const contentType = response.headers.get("content-type") || "";
    let bytes: Buffer; let declaredMime = contentType.split(";")[0];
    if (contentType.startsWith("image/")) bytes = Buffer.from(await response.arrayBuffer());
    else {
      const payload = await response.json() as { success?: boolean; result?: { image?: string }; errors?: Array<{ message?: string; code?: number }> };
      if (!response.ok || payload.success === false) throw err(payload.errors?.map((item) => item.message).filter(Boolean).join("; ") || `Cloudflare Workers AI request failed (${response.status})`, response.status);
      if (!payload.result?.image) throw err("Cloudflare Workers AI returned no image.", response.status);
      bytes = Buffer.from(payload.result.image, "base64"); declaredMime = "image/jpeg";
    }
    if (!response.ok) throw err(`Cloudflare Workers AI request failed (${response.status})`, response.status);
    const metadata = await sharp(bytes, { limitInputPixels: 40_000_000 }).metadata();
    const mimeType = metadata.format === "jpeg" ? "image/jpeg" : metadata.format === "png" ? "image/png" : metadata.format === "webp" ? "image/webp" : declaredMime;
    if (!mimeType.startsWith("image/") || !bytes.length) throw err("Cloudflare Workers AI returned an invalid image.");
    return { bytes, mimeType, provider: "cloudflare-workers-ai", model };
  } finally { clearTimeout(timeout); }
}
