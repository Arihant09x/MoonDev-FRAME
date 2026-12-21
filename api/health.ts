import type { VercelRequest, VercelResponse } from "@vercel/node";
import { cors, success, method } from "../src/http.js";
export default function handler(req: VercelRequest, res: VercelResponse) {
  if (!cors(req, res) || !method(req, res, "GET")) return;
  const imageProvider = "cloudflare";
  const primaryImageConfigured = Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
  const fallbackImageConfigured = Boolean(process.env.POLLINATIONS_API_KEY);
  const imageConfigured = primaryImageConfigured || fallbackImageConfigured;
  return success(res, { status: "ok", providers: { gemini: Boolean(process.env.GEMINI_API_KEY), groq: Boolean(process.env.GROQ_API_KEY), textProvider: "gemini", imageConfigured, primaryImageConfigured, fallbackImageConfigured, imageProvider, imageFallback: "pollinations", imageEndpoint: "https://api.cloudflare.com/client/v4/accounts/{accountId}/ai/run/{model}", textModel: process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash-lite", fallbackTextModel: process.env.GROQ_TEXT_MODEL || "openai/gpt-oss-20b", imageModel: process.env.CLOUDFLARE_IMAGE_MODEL || "@cf/black-forest-labs/flux-2-klein-4b", fallbackImageModel: process.env.POLLINATIONS_IMAGE_MODEL || "black-forest-labs/flux.2-klein-4b", imageMaxDimension: Number(process.env.IMAGE_MAX_DIMENSION || 512), imageMaxOutputDimension: Number(process.env.IMAGE_MAX_OUTPUT_DIMENSION || 1536), imageMaxOutputBytes: 1_500_000 }, timestamp: new Date().toISOString() });
}
