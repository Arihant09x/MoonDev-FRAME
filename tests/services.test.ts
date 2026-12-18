import { beforeEach, describe, expect, it, vi } from "vitest";
import { briefSchema } from "../src/schemas.js";

const { imageGenerator } = vi.hoisted(() => ({ imageGenerator: vi.fn() }));
vi.mock("../src/groqTextService.js", () => ({ generateGroqText: vi.fn() }));
vi.mock("../src/dynamicImageService.js", () => ({ generateImageWithFallback: imageGenerator }));

import { generateCopy } from "../src/geminiTextService.js";
import { generateGroqText } from "../src/groqTextService.js";
import { regenerateSection } from "../src/regenerationService.js";
import { generateReleaseKit } from "../src/releaseKitService.js";
import { generateArtwork } from "../src/geminiImageService.js";

const brief = briefSchema.parse({ projectName: "Night Drive", releaseType: "music", description: "A reflective synth track about driving home after a long night.", selectedPlatforms: ["youtube", "tiktok"] });
const validCopy = { platforms: {
  youtube: { titles: ["A", "B", "C", "D", "E"], description: "Video description", tags: ["synth"], hashtags: ["#synth"], pinnedComment: "Thanks for listening" },
  tiktok: { hooks: ["Wait", "Listen", "Remember"], caption: "Night drive mood", hashtags: ["#music"] }
} };

describe("AI services with mocked provider responses", () => {
  beforeEach(() => { vi.clearAllMocks(); process.env.GROQ_API_KEY = "test-groq-key"; process.env.IMAGE_API_PROVIDER = "cloudflare"; });

  it("validates platform JSON and returns five YouTube titles", async () => {
    vi.mocked(generateGroqText).mockResolvedValueOnce(JSON.stringify(validCopy));
    const result = await generateCopy(brief);
    expect(result.platforms.youtube!.titles).toHaveLength(5);
    expect(generateGroqText).toHaveBeenCalledTimes(1);
  });

  it("retries malformed structured output once, but does not retry provider failures", async () => {
    vi.mocked(generateGroqText).mockResolvedValueOnce("{broken").mockResolvedValueOnce(JSON.stringify(validCopy));
    await expect(generateCopy(brief)).resolves.toMatchObject({ platforms: { youtube: { titles: ["A", "B", "C", "D", "E"] } } });
    expect(generateGroqText).toHaveBeenCalledTimes(2);
    vi.mocked(generateGroqText).mockReset().mockRejectedValueOnce(new Error("provider unavailable"));
    await expect(generateCopy(brief)).rejects.toThrow("provider unavailable");
    expect(generateGroqText).toHaveBeenCalledTimes(1);
  });

  it("uses Groq as the only text provider", async () => {
    vi.mocked(generateGroqText).mockResolvedValueOnce(JSON.stringify(validCopy));
    await expect(generateCopy(brief)).resolves.toMatchObject({ platforms: { youtube: { titles: ["A", "B", "C", "D", "E"] } } });
    expect(generateGroqText).toHaveBeenCalledTimes(1);
  });

  it("regenerates one existing section while returning only its path and replacement", async () => {
    vi.mocked(generateGroqText).mockResolvedValueOnce(JSON.stringify({ sectionName: "platforms.youtube.titles", value: ["F", "G", "H", "I", "J"] }));
    const result = await regenerateSection({ existingContent: validCopy, sectionName: "platforms.youtube.titles", brief, newInstructions: "Make them more concise" });
    expect(result).toEqual({ sectionName: "platforms.youtube.titles", value: ["F", "G", "H", "I", "J"] });
    await expect(regenerateSection({ existingContent: validCopy, sectionName: "missing", brief, newInstructions: "" })).rejects.toMatchObject({ name: "InvalidSectionError" });
  });

  it("returns partial release kits with independent asset results", async () => {
    // The first artwork is mocked at the provider level with a valid in-memory PNG fixture below.
    const { default: sharp } = await import("sharp");
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#567" } }).png().toBuffer();
    vi.mocked(generateGroqText).mockResolvedValueOnce(JSON.stringify(validCopy));
    imageGenerator.mockResolvedValueOnce({ bytes: png, mimeType: "image/png", provider: "cloudflare-workers-ai", model: "test-model" }).mockRejectedValueOnce(new Error("second asset failed"));
    const kit = await generateReleaseKit({ brief, includeCopy: true, artworkPlatforms: ["youtube", "tiktok"], artworkStyle: "cinematic", visualDescription: "city at night" });
    expect(kit.status).toBe("partial");
    expect(kit.generatedAssets.map((asset) => asset.status)).toEqual(["completed", "failed"]);
    expect(kit.generatedAssets[0].imageData).toMatch(/^data:image\/jpeg;base64,/);
    expect(kit.generatedAssets[1]).not.toHaveProperty("imageData");
    expect(kit.generation.failedAssets).toBe(1);
  });

  it("deduplicates same-key kit retries within a serverless instance", async () => {
    const { default: sharp } = await import("sharp");
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#567" } }).png().toBuffer();
    vi.mocked(generateGroqText).mockResolvedValueOnce(JSON.stringify(validCopy));
    imageGenerator.mockResolvedValueOnce({ bytes: png, mimeType: "image/png", provider: "cloudflare-workers-ai", model: "test-model" });
    const input = { brief, includeCopy: true, artworkPlatforms: ["youtube"] as Array<"youtube">, artworkStyle: "cinematic", visualDescription: "city at night" };
    const [first, repeated] = await Promise.all([generateReleaseKit(input, "kit-request-123"), generateReleaseKit(input, "kit-request-123")]);
    expect(first.id).toBe(repeated.id);
    expect(imageGenerator).toHaveBeenCalledTimes(1);
    await expect(generateReleaseKit({ ...input, visualDescription: "different request" }, "kit-request-123")).rejects.toMatchObject({ name: "IdempotencyConflictError" });
    expect(imageGenerator).toHaveBeenCalledTimes(1);
  });

  it("fails before provider calls if the key is missing", async () => {
    delete process.env.GROQ_API_KEY;
    await expect(generateCopy(brief)).rejects.toMatchObject({ name: "MissingApiKeyError" });
    expect(generateGroqText).not.toHaveBeenCalled();
  });
});
