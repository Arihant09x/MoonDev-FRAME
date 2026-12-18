import type { VercelRequest, VercelResponse } from "@vercel/node";
import { regenerateArtworkSchema } from "../src/schemas.js";
import { cors, failure, guard, method, providerError, success } from "../src/http.js";
import { generateArtwork } from "../src/geminiImageService.js";
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!cors(req, res) || !method(req, res, "POST") || !guard(req, res)) return;
  const input = regenerateArtworkSchema.safeParse(req.body); if (!input.success) return failure(res, 400, "INVALID_REQUEST", input.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join("; "));
  try {
    const direction = Object.entries({ direction: input.data.newCreativeDirection, style: input.data.visualStyle, mood: input.data.mood, composition: input.data.composition, lighting: input.data.lighting, background: input.data.background, colourPalette: input.data.colourPalette }).filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`).join("\n");
    return success(res, await generateArtwork({ brief: input.data.brief, platform: input.data.platform, style: input.data.visualStyle || "follow the existing visual direction", visualDescription: input.data.existingVisualPrompt, direction, outputFormat: input.data.outputFormat, referenceImage: input.data.referenceImage }));
  } catch (error) { if (error instanceof Error && error.name === "MissingApiKeyError") return failure(res, 503, "MISSING_API_KEY", "Configure Cloudflare Workers AI credentials or a Pollinations API key on the server."); if (error instanceof Error && /Reference image/.test(error.message)) return failure(res, 400, "INVALID_REQUEST", error.message); const e = providerError(error); return failure(res, e.status, e.code, e.message); }
}
