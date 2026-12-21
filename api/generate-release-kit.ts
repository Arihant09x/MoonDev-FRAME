import type { VercelRequest, VercelResponse } from "@vercel/node";
import { releaseKitSchema } from "../src/schemas.js";
import { cors, failure, guard, method, providerError, success } from "../src/http.js";
import { generateReleaseKit } from "../src/releaseKitService.js";
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!cors(req, res) || !method(req, res, "POST") || !guard(req, res)) return;
  const input = releaseKitSchema.safeParse(req.body); if (!input.success) return failure(res, 400, "INVALID_REQUEST", input.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join("; "));
  if (input.data.includeCopy && !process.env.GROQ_API_KEY && !process.env.GEMINI_API_KEY) return failure(res, 503, "MISSING_API_KEY", "Configure GROQ_API_KEY or GEMINI_API_KEY on the server.");
  const rawKey = req.headers["idempotency-key"];
  const idempotencyKey = Array.isArray(rawKey) ? rawKey[0] : rawKey;
  if (idempotencyKey && !/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) return failure(res, 400, "INVALID_REQUEST", "Idempotency-Key must contain 8 to 128 safe characters.");
  try { return success(res, await generateReleaseKit(input.data, idempotencyKey)); } catch (error) { if (error instanceof Error && error.name === "MissingApiKeyError") return failure(res, 503, "MISSING_API_KEY", "Configure GROQ_API_KEY or GEMINI_API_KEY on the server."); if (error instanceof Error && error.name === "IdempotencyConflictError") return failure(res, 409, "IDEMPOTENCY_CONFLICT", error.message); const e = providerError(error); return failure(res, e.status, e.code, e.message); }
}
