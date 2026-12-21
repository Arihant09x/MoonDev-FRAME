import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/geminiTextService.js", () => ({ generateCopy: vi.fn() }));
vi.mock("../src/geminiImageService.js", () => ({ generateArtwork: vi.fn() }));
vi.mock("../src/regenerationService.js", () => ({ regenerateSection: vi.fn() }));
vi.mock("../src/releaseKitService.js", () => ({ generateReleaseKit: vi.fn() }));

import health from "../api/health.js";
import copy from "../api/generate-copy.js";
import artwork from "../api/generate-artwork.js";
import releaseKit from "../api/generate-release-kit.js";
import section from "../api/regenerate-section.js";
import regenerateArtwork from "../api/regenerate-artwork.js";
import { generateCopy } from "../src/geminiTextService.js";
import { generateArtwork } from "../src/geminiImageService.js";
import { regenerateSection } from "../src/regenerationService.js";
import { generateReleaseKit } from "../src/releaseKitService.js";
import { guard, providerError } from "../src/http.js";
import type { VercelRequest, VercelResponse } from "@vercel/node";

let serial = 0;
function request(method: string, body: unknown = {}, origin = "http://localhost:5173") {
  return { method, body, headers: { origin, "content-length": String(Buffer.byteLength(JSON.stringify(body))), "x-forwarded-for": `198.51.100.${++serial}` } } as unknown as VercelRequest;
}
function response() {
  const result: { statusCode: number; headers: Record<string, unknown>; body?: unknown } = { statusCode: 200, headers: {} };
  const res = {
    status(code: number) { result.statusCode = code; return this; },
    json(body: unknown) { result.body = body; return this; },
    end() { return this; },
    setHeader(key: string, value: unknown) { result.headers[key] = value; return this; }
  };
  return { res: res as unknown as VercelResponse, result };
}
const brief = { projectName: "Night Drive", releaseType: "music", description: "Reflective synth music for the late drive home.", selectedPlatforms: ["youtube"] };

describe("Vercel HTTP handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks(); process.env.CORS_ORIGIN = "http://localhost:5173"; process.env.GEMINI_API_KEY = "test-key"; delete process.env.RATE_LIMIT_MAX_REQUESTS;
    vi.mocked(generateCopy).mockResolvedValue({ platforms: {} } as never);
    vi.mocked(generateArtwork).mockResolvedValue({ imageData: "data:image/png;base64,AA==" } as never);
    vi.mocked(regenerateSection).mockResolvedValue({ sectionName: "title", value: "new" } as never);
    vi.mocked(generateReleaseKit).mockResolvedValue({ id: "kit", generatedAssets: [] } as never);
  });

  it("serves health, CORS preflight and rejects other methods", async () => {
    const healthRes = response(); health(request("GET"), healthRes.res);
    expect(healthRes.result.statusCode).toBe(200);
    expect(healthRes.result.body).toMatchObject({ success: true, data: { status: "ok", providers: { textProvider: "gemini", textModel: "gemini-3.5-flash-lite", fallbackTextModel: "openai/gpt-oss-20b", imageProvider: "cloudflare", imageFallback: "pollinations", imageMaxDimension: 512, imageMaxOutputDimension: 1536, imageMaxOutputBytes: 1_500_000 } } });
    const optionsRes = response(); copy(request("OPTIONS"), optionsRes.res);
    expect(optionsRes.result.statusCode).toBe(204);
    expect(optionsRes.result.headers["Access-Control-Allow-Methods"]).toContain("POST");
    const wrongMethod = response(); await copy(request("GET"), wrongMethod.res);
    expect(wrongMethod.result.statusCode).toBe(405);
    expect(wrongMethod.result.body).toMatchObject({ success: false, error: { code: "METHOD_NOT_ALLOWED" } });
  });

  it("rejects invalid bodies and unapproved CORS origins", async () => {
    const invalid = response(); await copy(request("POST", {}), invalid.res);
    expect(invalid.result.statusCode).toBe(400);
    expect(invalid.result.body).toMatchObject({ success: false, data: null, error: { code: "INVALID_REQUEST" } });
    const denied = response(); await copy(request("POST", brief, "https://evil.example"), denied.res);
    expect(denied.result.statusCode).toBe(403);
    expect(denied.result.body).toMatchObject({ error: { code: "CORS_DENIED" } });
  });

  it("returns consistent envelopes for all six endpoint contracts", async () => {
    const calls: Array<[Function, string, unknown]> = [
      [copy, "POST", brief],
      [artwork, "POST", { brief, platform: "youtube" }],
      [releaseKit, "POST", { brief }],
      [section, "POST", { existingContent: { title: "old" }, sectionName: "title", brief }],
      [regenerateArtwork, "POST", { existingVisualPrompt: "night city", platform: "youtube", newCreativeDirection: "more hopeful" }]
    ];
    for (const [handler, method, body] of calls) {
      const res = response(); await handler(request(method, body), res.res);
      expect(res.result.statusCode).toBe(200);
      expect(res.result.body).toMatchObject({ success: true, error: null });
    }
  });

  it("rejects malformed idempotency headers before generation", async () => {
    const req = request("POST", { brief }); req.headers["idempotency-key"] = "short";
    const res = response(); await releaseKit(req, res.res);
    expect(res.result.statusCode).toBe(400);
    expect(generateReleaseKit).not.toHaveBeenCalled();
  });

  it("limits request bodies before generation", async () => {
    process.env.MAX_REQUEST_BYTES = "16";
    const res = response(); await copy(request("POST", brief), res.res);
    expect(res.result.statusCode).toBe(413);
    expect(generateCopy).not.toHaveBeenCalled();
    delete process.env.MAX_REQUEST_BYTES;
  });

  it("maps provider errors to safe error messages and statuses", async () => {
    vi.mocked(generateCopy).mockRejectedValueOnce(new Error("provider secret: request timed out"));
    const res = response(); await copy(request("POST", brief), res.res);
    expect(res.result.statusCode).toBe(504);
    expect(res.result.body).toMatchObject({ success: false, error: { code: "TIMEOUT", message: "The AI provider took too long. Please try again." } });
    expect(JSON.stringify(res.result.body)).not.toContain("provider secret");
  });

  it("reports Gemini quota exhaustion instead of a generic generation failure", async () => {
    vi.mocked(generateCopy).mockRejectedValueOnce(Object.assign(new Error("Quota exceeded for free tier; limit: 0"), { status: 429 }));
    const res = response(); await copy(request("POST", brief), res.res);
    expect(res.result.statusCode).toBe(429);
    expect(res.result.body).toMatchObject({ success: false, error: { code: "QUOTA_EXCEEDED", message: "The configured AI provider has no available quota or balance. Check its billing and limits." } });
  });

  it("returns a configuration error when the key is absent", async () => {
    vi.mocked(generateCopy).mockRejectedValueOnce(Object.assign(new Error("missing"), { name: "MissingApiKeyError" }));
    const res = response(); await copy(request("POST", brief), res.res);
    expect(res.result.statusCode).toBe(503);
    expect(res.result.body).toMatchObject({ error: { code: "MISSING_API_KEY" } });
  });

  it("rejects release-kit generation without a provider key instead of reporting fake asset failures", async () => {
    delete process.env.GEMINI_API_KEY;
    const res = response(); await releaseKit(request("POST", { brief }), res.res);
    expect(res.result.statusCode).toBe(503);
    expect(res.result.body).toMatchObject({ error: { code: "MISSING_API_KEY" } });
    expect(generateReleaseKit).not.toHaveBeenCalled();
  });

  it("rate limits repeated requests by client address", () => {
    process.env.RATE_LIMIT_MAX_REQUESTS = "1";
    const req = request("POST", {}); req.headers["x-forwarded-for"] = "203.0.113.250";
    const first = response(); const second = response();
    expect(guard(req, first.res)).toBe(true);
    expect(guard(req, second.res)).toBe(false);
    expect(second.result.statusCode).toBe(429);
    process.env.RATE_LIMIT_MAX_REQUESTS = "20";
  });

  it("surfaces Gemini quota and availability errors with actionable status codes", () => {
    const quota = Object.assign(new Error("Quota exceeded for free tier; limit: 0"), { status: 429 });
    const busy = Object.assign(new Error("This model is currently experiencing high demand"), { status: 503 });
    expect(providerError(quota)).toMatchObject({ status: 429, code: "QUOTA_EXCEEDED" });
    expect(providerError(busy)).toMatchObject({ status: 503, code: "PROVIDER_UNAVAILABLE" });
  });

  it("passes individual visual change controls into artwork regeneration", async () => {
    const res = response();
    await regenerateArtwork(request("POST", { existingVisualPrompt: "night city", platform: "youtube", newCreativeDirection: "more hopeful", visualStyle: "grainy film", mood: "optimistic", composition: "subject on right", lighting: "dawn rim light", background: "empty highway", colourPalette: "amber and teal" }), res.res);
    expect(res.result.statusCode).toBe(200);
    expect(generateArtwork).toHaveBeenCalledWith(expect.objectContaining({ style: "grainy film", direction: expect.stringContaining("lighting: dawn rim light") }));
  });
});
