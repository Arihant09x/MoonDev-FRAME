import { copyOutputSchema, platformCopySchemas, type Brief, type CopyOutput } from "./schemas.js";
import { copyPrompt } from "./promptBuilder.js";
import { generateTextWithFallback } from "./textGenerationService.js";

export async function generateCopy(brief: Brief): Promise<CopyOutput> {
  return generateTextWithFallback(copyPrompt(brief), (raw) => {
    const data = copyOutputSchema.parse(JSON.parse(raw) as unknown);
    const requested = new Set<string>(brief.selectedPlatforms);
    for (const platform of brief.selectedPlatforms) {
      if (!data.platforms[platform]) throw new Error(`Missing requested platform: ${platform}`);
      platformCopySchemas[platform].parse(data.platforms[platform]);
    }
    if (Object.keys(data.platforms).some((platform) => !requested.has(platform))) throw new Error("Model returned an unrequested platform");
    return data;
  });
}
