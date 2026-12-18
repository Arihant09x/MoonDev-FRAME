import type { VercelRequest, VercelResponse } from "@vercel/node";

type ErrorCode = "INVALID_REQUEST" | "METHOD_NOT_ALLOWED" | "CORS_DENIED" | "IDEMPOTENCY_CONFLICT" | "MISSING_API_KEY" | "RATE_LIMITED" | "QUOTA_EXCEEDED" | "PAYLOAD_TOO_LARGE" | "GENERATION_FAILED" | "PROVIDER_UNAVAILABLE" | "TIMEOUT" | "INTERNAL_ERROR";
export function success(res: VercelResponse, data: unknown, status = 200) { return res.status(status).json({ success: true, data, error: null }); }
export function failure(res: VercelResponse, status: number, code: ErrorCode, message: string) { return res.status(status).json({ success: false, data: null, error: { code, message } }); }
export function cors(req: VercelRequest, res: VercelResponse): boolean {
  const originHeader = req.headers.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  const allowed = (process.env.CORS_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173").split(",").map((v) => v.trim()).filter(Boolean);
  if (origin && !allowed.includes("*") && !allowed.includes(origin)) { failure(res, 403, "CORS_DENIED", "This origin is not allowed."); return false; }
  if (origin) { res.setHeader("Access-Control-Allow-Origin", allowed.includes("*") ? "*" : origin); if (!allowed.includes("*")) res.setHeader("Vary", "Origin"); }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Max-Age", "600");
  if (req.method === "OPTIONS") { res.status(204).end(); return false; }
  return true;
}
const buckets = new Map<string, { count: number; resetAt: number }>();
export function guard(req: VercelRequest, res: VercelResponse, maxBytes = Number(process.env.MAX_REQUEST_BYTES || 12_000_000)): boolean {
  let size = Number(req.headers["content-length"] || 0);
  if (req.body !== undefined) { try { size = Math.max(size, Buffer.byteLength(JSON.stringify(req.body))); } catch { size = maxBytes + 1; } }
  if (size > maxBytes) { failure(res, 413, "PAYLOAD_TOO_LARGE", "Request body exceeds the allowed size."); return false; }
  const now = Date.now(), windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000), limit = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 20);
  const forwarded = req.headers["x-forwarded-for"];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim() || "unknown";
  const current = buckets.get(ip);
  if (!current || current.resetAt <= now) buckets.set(ip, { count: 1, resetAt: now + windowMs });
  else if (current.count >= limit) { failure(res, 429, "RATE_LIMITED", "Too many requests. Please wait before trying again."); return false; }
  else current.count++;
  if (buckets.size > 5000) for (const [key, value] of buckets) if (value.resetAt <= now) buckets.delete(key);
  return true;
}
export function method(req: VercelRequest, res: VercelResponse, expected: string) { if (req.method !== expected) { res.setHeader("Allow", expected); failure(res, 405, "METHOD_NOT_ALLOWED", `Use ${expected} for this endpoint.`); return false; } return true; }
export function providerError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const status = typeof error === "object" && error !== null && "status" in error ? Number((error as { status?: unknown }).status) : 0;
  if (process.env.FRAME_DEV_API === "1") {
    const safeMessage = [process.env.GEMINI_API_KEY, process.env.GROQ_API_KEY, process.env.CLOUDFLARE_API_TOKEN, process.env.POLLINATIONS_API_KEY, process.env.IMAGE_API_KEY, process.env.OPENAI_API_KEY].filter((key): key is string => Boolean(key)).reduce<string>((safe, key) => safe.replaceAll(key, "[redacted]"), message || "Unknown provider error").replace(/([?&]key=)[^&\s]+/gi, "$1[redacted]").slice(0, 400);
    console.error(`[FRAME local API] ${error instanceof Error ? error.name : "ProviderError"} status=${status || "unknown"}: ${safeMessage}`);
  }
  if (/timeout|timed?\s*out|abort/i.test(message)) return { status: 504, code: "TIMEOUT" as const, message: "The AI provider took too long. Please try again." };
  if ((status === 429 || status === 402 || status === 403) && /quota exceeded|billing|free.?tier.*limit|limit:\s*0|balance|credit/i.test(message)) return { status: 429, code: "QUOTA_EXCEEDED" as const, message: "The configured AI provider has no available quota or balance. Check its billing and limits." };
  if (status === 429 || /429|rate.?limit/i.test(message)) return { status: 429, code: "RATE_LIMITED" as const, message: "The AI provider is busy. Please try again shortly." };
  if (status === 503 || /temporarily unavailable|high demand|overloaded/i.test(message)) return { status: 503, code: "PROVIDER_UNAVAILABLE" as const, message: "The configured AI model is temporarily unavailable. Please try again shortly." };
  if (status === 404 || /404|not found/i.test(message)) return { status: 503, code: "PROVIDER_UNAVAILABLE" as const, message: "The configured AI model is unavailable." };
  return { status: 502, code: "GENERATION_FAILED" as const, message: "Unable to generate the requested content." };
}
