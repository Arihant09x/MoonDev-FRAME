import type { PlatformId } from "./platforms.js";
import type { Brief } from "./schemas.js";
import { artworkPrompt } from "./promptBuilder.js";
import { imageMetadata, processGeneratedImage, validateReference } from "./imageProcessingService.js";
import { generateImageWithFallback } from "./dynamicImageService.js";

export async function generateArtwork(input: { brief?: Brief; platform: PlatformId; style: string; visualDescription: string; direction?: string; outputFormat?: "png" | "jpeg"; maxOutputBytes?: number; referenceImage?: { mimeType: "image/png" | "image/jpeg" | "image/webp"; data: string } }) {
  const metadata = imageMetadata(input.platform);
  const prompt = artworkPrompt({ brief: input.brief, platform: input.platform, style: input.style, visualDescription: input.visualDescription, direction: input.direction });
  const referenceImage = input.referenceImage ? { ...input.referenceImage, data: (await validateReference(input.referenceImage.data, input.referenceImage.mimeType)).toString("base64") } : undefined;
  const generated = await generateImageWithFallback({ prompt, platform: input.platform, referenceImage });
  const processed = await processGeneratedImage(generated.bytes, generated.mimeType, input.platform, input.outputFormat || "jpeg", input.maxOutputBytes || 1_500_000);
  return { imageData: `data:${processed.mimeType};base64,${processed.bytes.toString("base64")}`, width: processed.width, height: processed.height, sourceWidth: processed.sourceWidth, sourceHeight: processed.sourceHeight, exportWidth: processed.exportWidth, exportHeight: processed.exportHeight, aspectRatio: processed.aspectRatio, mimeType: processed.mimeType, generatedPrompt: prompt, generation: { provider: generated.provider, model: generated.model, requestedWidth: metadata.width, requestedHeight: metadata.height, quality: "medium" } };
}
