import type { VercelRequest, VercelResponse } from "@vercel/node";
import { copyRequestSchema } from "../src/schemas.js";
import { cors, failure, guard, method, providerError, success } from "../src/http.js";
import { generateCopy } from "../src/geminiTextService.js";
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!cors(req, res) || !method(req, res, "POST") || !guard(req, res)) return;
  const input = copyRequestSchema.safeParse(req.body); if (!input.success) return failure(res, 400, "INVALID_REQUEST", input.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join("; "));
  try { return success(res, await generateCopy(input.data)); } catch (error) { if (error instanceof Error && error.name === "MissingApiKeyError") return failure(res, 503, "MISSING_API_KEY", "Configure GROQ_API_KEY or GEMINI_API_KEY on the server."); const e = providerError(error); return failure(res, e.status, e.code, e.message); }
}
