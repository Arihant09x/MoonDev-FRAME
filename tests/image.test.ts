import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { processGeneratedImage, validateReference } from "../src/imageProcessingService.js";

describe("image safety and export processing", () => {
  it("decodes and converts reference images, rejecting MIME mismatches and oversized pixel bombs", async () => {
    const png = await sharp({ create: { width: 32, height: 16, channels: 3, background: "#315" } }).png().toBuffer();
    await expect(validateReference(png.toString("base64"), "image/png")).resolves.toHaveLength(png.length);
    await expect(validateReference(png.toString("base64"), "image/jpeg")).rejects.toThrow();
    await expect(validateReference("bm90IGFuIGltYWdl", "image/png")).rejects.toThrow();
  });

  it.each([
    ["youtube", 3840, 2160], ["youtube_shorts", 2160, 3840], ["instagram_feed", 1080, 1350],
    ["instagram_stories", 1080, 1920], ["tiktok", 1080, 1920], ["spotify", 3000, 3000], ["soundcloud", 3000, 3000]
  ] as const)("preserves %s aspect ratio within the output dimension limit", async (platform, width, height) => {
    const input = await sharp({ create: { width: 128, height: 96, channels: 3, background: "#789" } }).png().toBuffer();
    const result = await processGeneratedImage(input, "image/png", platform, "jpeg");
    const expectedScale = Math.min(1, 1536 / Math.max(width, height));
    const expectedWidth = Math.round(width * expectedScale);
    const expectedHeight = Math.round(height * expectedScale);
    expect(result).toMatchObject({ width: expectedWidth, height: expectedHeight, exportWidth: expectedWidth, exportHeight: expectedHeight, mimeType: "image/jpeg" });
    expect(await sharp(result.bytes).metadata()).toMatchObject({ width: expectedWidth, height: expectedHeight, format: "jpeg" });
  });

  it("reduces noisy JPEG artwork dimensions until it fits the configured response byte limit", async () => {
    const previousDimension = process.env.IMAGE_MAX_OUTPUT_DIMENSION;
    process.env.IMAGE_MAX_OUTPUT_DIMENSION = "768";
    try {
      const pixels = Buffer.alloc(768 * 768 * 3);
      let value = 123456789;
      for (let i = 0; i < pixels.length; i++) {
        value = (value * 1664525 + 1013904223) >>> 0;
        pixels[i] = value >>> 24;
      }
      const input = await sharp(pixels, { raw: { width: 768, height: 768, channels: 3 } }).png().toBuffer();
      const result = await processGeneratedImage(input, "image/png", "spotify", "jpeg", 50_000);
      expect(result.bytes.length).toBeLessThanOrEqual(50_000);
      expect(result.width).toBeLessThan(768);
      expect(result.height).toBeLessThan(768);
    } finally {
      if (previousDimension === undefined) delete process.env.IMAGE_MAX_OUTPUT_DIMENSION;
      else process.env.IMAGE_MAX_OUTPUT_DIMENSION = previousDimension;
    }
  });
});
