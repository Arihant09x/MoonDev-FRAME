import type { VercelRequest, VercelResponse } from "@vercel/node";
import { artworkRequestSchema } from "../src/schemas.js";
import { cors, failure, guard, method, providerError, success } from "../src/http.js";
import { generateArtwork } from "../src/geminiImageService.js";
import { platformPresets } from "../src/platforms.js";
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!cors(req, res) || !method(req, res, "POST") || !guard(req, res)) return;
  const input = artworkRequestSchema.safeParse(req.body); if (!input.success) return failure(res, 400, "INVALID_REQUEST", input.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join("; "));
  if (input.data.aspectRatio && input.data.aspectRatio !== platformPresets[input.data.platform].aspectRatio) return failure(res, 400, "INVALID_REQUEST", `Platform ${input.data.platform} requires aspect ratio ${platformPresets[input.data.platform].aspectRatio}.`);
  try { return success(res, await generateArtwork({ brief: input.data.brief, platform: input.data.platform, style: input.data.artworkStyle, visualDescription: input.data.visualDescription, outputFormat: input.data.outputFormat, referenceImage: input.data.referenceImage })); } catch (error) { if (error instanceof Error && error.name === "MissingApiKeyError") return failure(res, 503, "MISSING_API_KEY", "Configure Cloudflare Workers AI credentials or a Pollinations API key on the server."); if (error instanceof Error && /Reference image/.test(error.message)) return failure(res, 400, "INVALID_REQUEST", error.message); const e = providerError(error); return failure(res, e.status, e.code, e.message); }
}
