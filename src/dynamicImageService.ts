import type { PlatformId } from "./platforms.js";
import { generateCloudflareImage } from "./cloudflareImageService.js";
import { generatePollinationsImage } from "./pollinationsImageService.js";

export async function generateImageWithFallback(input: { prompt: string; platform: PlatformId; referenceImage?: { mimeType: "image/png" | "image/jpeg" | "image/webp"; data: string } }) {
  let primaryError: unknown;
  if (process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN) {
    try { return await generateCloudflareImage(input); } catch (error) { primaryError = error; }
  }
  if (process.env.POLLINATIONS_API_KEY) {
    try { return await generatePollinationsImage(input); }
    catch (fallbackError) {
      if (primaryError) {
        const status = typeof fallbackError === "object" && fallbackError !== null && "status" in fallbackError ? Number((fallbackError as { status?: unknown }).status) : 0;
        throw Object.assign(new Error(`Cloudflare image generation failed and the Pollinations fallback also failed: ${fallbackError instanceof Error ? fallbackError.message : "provider error"}`), status ? { status } : {});
      }
      throw fallbackError;
    }
  }
  if (primaryError) throw primaryError;
  const error = new Error("Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN, or POLLINATIONS_API_KEY, to enable artwork generation."); error.name = "MissingApiKeyError"; throw error;
}
