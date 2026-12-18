import { afterEach, describe, expect, it, vi } from "vitest";
import { generateCloudflareImage } from "../src/cloudflareImageService.js";
import { generateImageWithFallback } from "../src/dynamicImageService.js";

const envNames = ["CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_API_TOKEN", "CLOUDFLARE_IMAGE_MODEL", "POLLINATIONS_API_KEY", "POLLINATIONS_IMAGE_MODEL", "POLLINATIONS_API_BASE_URL", "IMAGE_MAX_DIMENSION", "IMAGE_MAX_OUTPUT_DIMENSION", "IMAGE_API_PROVIDER"];
afterEach(() => { vi.unstubAllGlobals(); for (const name of envNames) delete process.env[name]; });

describe("Cloudflare primary and Pollinations image fallback", () => {
  it("sends a medium, platform-shaped request to Workers AI", async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = "test-account"; process.env.CLOUDFLARE_API_TOKEN = "test-cloudflare-token"; process.env.IMAGE_MAX_DIMENSION = "768";
    const { default: sharp } = await import("sharp");
    const png = await sharp({ create: { width: 32, height: 24, channels: 3, background: "#678" } }).png().toBuffer();
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, result: { image: png.toString("base64") } }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", request);
    const generated = await generateCloudflareImage({ prompt: "a medium landscape image", platform: "youtube" });
    expect(request.mock.calls[0][0]).toBe("https://api.cloudflare.com/client/v4/accounts/test-account/ai/run/%40cf/black-forest-labs/flux-2-klein-4b");
    const form = request.mock.calls[0][1].body as FormData;
    expect(form.get("width")).toBe("768"); expect(form.get("height")).toBe("432");
    expect(generated).toMatchObject({ mimeType: "image/png", provider: "cloudflare-workers-ai" });
  });

  it("defaults provider generation to a smaller 512px longest side", async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = "test-account"; process.env.CLOUDFLARE_API_TOKEN = "test-cloudflare-token";
    delete process.env.IMAGE_MAX_DIMENSION;
    const { default: sharp } = await import("sharp");
    const png = await sharp({ create: { width: 32, height: 24, channels: 3, background: "#678" } }).png().toBuffer();
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, result: { image: png.toString("base64") } }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", request);
    await generateCloudflareImage({ prompt: "small image", platform: "youtube" });
    const form = request.mock.calls[0][1].body as FormData;
    expect(form.get("width")).toBe("512"); expect(form.get("height")).toBe("288");
  });

  it("uses configured Cloudflare credentials despite a stale provider setting", async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = "test-account"; process.env.CLOUDFLARE_API_TOKEN = "test-cloudflare-token";
    process.env.IMAGE_API_PROVIDER = "openai";
    const { default: sharp } = await import("sharp");
    const png = await sharp({ create: { width: 32, height: 24, channels: 3, background: "#678" } }).png().toBuffer();
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, result: { image: png.toString("base64") } }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", request);
    const generated = await generateImageWithFallback({ prompt: "cover art", platform: "youtube" });
    expect(request.mock.calls[0][0]).toContain("/ai/run/");
    expect(generated).toMatchObject({ provider: "cloudflare-workers-ai", mimeType: "image/png" });
  });

  it("falls back to Pollinations on Cloudflare quota errors", async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = "test-account"; process.env.CLOUDFLARE_API_TOKEN = "test-cloudflare-token";
    process.env.POLLINATIONS_API_KEY = "test-pollinations-key"; process.env.POLLINATIONS_IMAGE_MODEL = "black-forest-labs/flux.2-klein-4b";
    const { default: sharp } = await import("sharp");
    const jpg = await sharp({ create: { width: 32, height: 24, channels: 3, background: "#678" } }).jpeg().toBuffer();
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: false, errors: [{ message: "quota exceeded" }] }), { status: 429, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ b64_json: jpg.toString("base64") }] }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", request);
    const result = await generateImageWithFallback({ prompt: "cover art", platform: "spotify" });
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1][0]).toBe("https://gen.pollinations.ai/v1/images/generations");
    expect(request.mock.calls[1][1].headers.Authorization).toBe("Bearer test-pollinations-key");
    expect(JSON.parse(request.mock.calls[1][1].body)).toMatchObject({ model: "black-forest-labs/flux.2-klein-4b", width: 512, height: 512, safe: "privacy" });
    expect(result).toMatchObject({ bytes: jpg, mimeType: "image/jpeg", provider: "pollinations" });
  });
});
