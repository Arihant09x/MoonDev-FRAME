import type { VercelRequest, VercelResponse } from "@vercel/node";
import { regenerateSectionSchema } from "../src/schemas.js";
import { cors, failure, guard, method, providerError, success } from "../src/http.js";
import { regenerateSection } from "../src/regenerationService.js";
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!cors(req, res) || !method(req, res, "POST") || !guard(req, res)) return;
  const input = regenerateSectionSchema.safeParse(req.body); if (!input.success) return failure(res, 400, "INVALID_REQUEST", input.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join("; "));
  try { return success(res, await regenerateSection(input.data)); } catch (error) { if (error instanceof Error && error.name === "MissingApiKeyError") return failure(res, 503, "MISSING_API_KEY", "Configure GROQ_API_KEY or GEMINI_API_KEY on the server."); if (error instanceof Error && error.name === "InvalidSectionError") return failure(res, 400, "INVALID_REQUEST", error.message); const e = providerError(error); return failure(res, e.status, e.code, e.message); }
}
