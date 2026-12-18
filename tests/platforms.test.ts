import { describe, expect, it } from "vitest";
import { platformPresets, platformIds } from "../src/platforms.js";
import { briefSchema, copyOutputSchema, platformCopySchemas } from "../src/schemas.js";
import { imageMetadata, readImageDimensions, validateReference } from "../src/imageProcessingService.js";
import { copyPrompt } from "../src/promptBuilder.js";
import { generateCopy } from "../src/geminiTextService.js";

const brief = { projectName: "Night Drive", releaseType: "music", description: "A reflective synth track about driving home after a long night.", selectedPlatforms: ["youtube", "spotify"] };
describe("release validation and presets", () => {
  it("accepts valid briefs and rejects unsupported platforms", () => {
    expect(briefSchema.safeParse(brief).success).toBe(true);
    expect(briefSchema.safeParse({ ...brief, selectedPlatforms: ["myspace"] }).success).toBe(false);
  });
  it("requires outputs for requested platform keys at the service boundary", () => {
    expect(copyOutputSchema.safeParse({ platforms: { youtube: { titles: ["One"] } } }).success).toBe(true);
    expect(platformCopySchemas.youtube.safeParse({ titles: ["One"], description: "Description", tags: [], hashtags: [], pinnedComment: "Comment" }).success).toBe(false);
    expect(platformCopySchemas.youtube.safeParse({ titles: ["One", "Two", "Three", "Four", "Five"], description: "Description", tags: [], hashtags: [], pinnedComment: "Comment" }).success).toBe(true);
    expect(platformCopySchemas.tiktok.safeParse({ hooks: ["One", "Two", "Three"], caption: "Caption", hashtags: [] }).success).toBe(true);
  });
  it("defines all seven export presets and image ratios", () => {
    expect(platformIds).toHaveLength(7);
    expect(imageMetadata("youtube")).toMatchObject({ aspectRatio: "16:9", width: 3840, height: 2160 });
    expect(imageMetadata("instagram_feed")).toMatchObject({ aspectRatio: "4:5", width: 1080, height: 1350 });
    expect(imageMetadata("spotify")).toMatchObject({ aspectRatio: "1:1", width: 3000, height: 3000 });
  });
  it("checks image bytes against the declared type", async () => {
    await expect(validateReference(Buffer.from("not an image").toString("base64"), "image/png")).rejects.toThrow();
  });
  it("reads native PNG dimensions separately from export presets", () => {
    const png = Buffer.alloc(24); Buffer.from([137,80,78,71]).copy(png, 0); Buffer.from([73,72,68,82]).copy(png, 12); png.writeUInt32BE(1024, 16); png.writeUInt32BE(576, 20);
    expect(readImageDimensions(png, "image/png")).toEqual({ width: 1024, height: 576 });
    expect(imageMetadata("youtube")).toMatchObject({ width: 3840, height: 2160 });
  });
  it("builds per-platform directions without adding unselected platforms", () => {
    const parsed = briefSchema.parse(brief);
    const prompt = copyPrompt(parsed);
    expect(prompt).toContain("youtube"); expect(prompt).toContain("spotify");
    expect(prompt).not.toContain("tiktok");
  });
  it("reports missing Gemini credentials before making provider calls", async () => {
    const old = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try { await expect(generateCopy(briefSchema.parse(brief))).rejects.toMatchObject({ name: "MissingApiKeyError" }); }
    finally { if (old !== undefined) process.env.GEMINI_API_KEY = old; }
  });
});
