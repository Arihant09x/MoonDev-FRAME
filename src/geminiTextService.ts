import { copyOutputSchema, platformCopySchemas, type Brief, type CopyOutput } from "./schemas.js";
import { copyPrompt } from "./promptBuilder.js";
import { generateGroqText } from "./groqTextService.js";

export async function generateCopy(brief: Brief): Promise<CopyOutput> {
  if (!process.env.GROQ_API_KEY) { const error = new Error("GROQ_API_KEY is not configured"); error.name = "MissingApiKeyError"; throw error; }
  for (let attempt = 0; attempt < 2; attempt++) {
    const prompt = copyPrompt(brief) + (attempt ? "\nYour prior response was invalid. Return valid JSON and all required fields." : "");
    const raw = await generateGroqText(prompt);
    try {
      const data = copyOutputSchema.parse(JSON.parse(raw) as unknown);
      const requested = new Set<string>(brief.selectedPlatforms);
      for (const platform of brief.selectedPlatforms) {
        if (!data.platforms[platform]) throw new Error(`Missing requested platform: ${platform}`);
        platformCopySchemas[platform].parse(data.platforms[platform]);
      }
      if (Object.keys(data.platforms).some((platform) => !requested.has(platform))) throw new Error("Model returned an unrequested platform");
      return data;
    } catch (error) { if (attempt === 1) throw error; }
  }
  throw new Error("Invalid generated response");
}
