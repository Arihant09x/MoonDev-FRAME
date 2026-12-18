import { platformPresets, type PlatformId } from "./platforms.js";
import sharp from "sharp";
export function imageMetadata(platform: PlatformId) { const preset = platformPresets[platform]; return { aspectRatio: preset.aspectRatio, width: preset.width, height: preset.height, mimeType: preset.mimeType }; }
export async function detectImageMimeType(bytes: Buffer): Promise<"image/png" | "image/jpeg" | "image/webp"> {
  const format = (await sharp(bytes, { limitInputPixels: 40_000_000, failOn: "error" }).metadata()).format;
  if (format === "png") return "image/png";
  if (format === "jpeg") return "image/jpeg";
  if (format === "webp") return "image/webp";
  throw new Error("Image provider returned an unsupported or invalid image");
}
export async function processGeneratedImage(bytes: Buffer, inputMimeType: string, platform: PlatformId, outputFormat: "png" | "jpeg" = "jpeg", maxOutputBytes = 1_500_000) {
  const preset = platformPresets[platform];
  const configuredMaxDimension = Number(process.env.IMAGE_MAX_OUTPUT_DIMENSION || 1536);
  const maxDimension = Math.max(256, Math.min(4096, Number.isFinite(configuredMaxDimension) ? configuredMaxDimension : 1536));
  const scale = Math.min(1, maxDimension / Math.max(preset.width, preset.height));
  let width = Math.max(1, Math.round(preset.width * scale));
  let height = Math.max(1, Math.round(preset.height * scale));
  const source = sharp(bytes, { limitInputPixels: 40_000_000, failOn: "error" });
  const metadata = await source.metadata();
  if (!metadata.width || !metadata.height || !["png", "jpeg", "webp"].includes(metadata.format || "")) throw new Error("Image model returned an unsupported or invalid image");
  if (`image/${metadata.format}` !== inputMimeType) throw new Error("Image model MIME type does not match the image bytes");
  if (metadata.width > 12_000 || metadata.height > 12_000 || metadata.width * metadata.height > 40_000_000) throw new Error("Image model returned dimensions over the processing limit");
  const render = (quality = 90) => {
    const pipeline = sharp(bytes, { limitInputPixels: 40_000_000, failOn: "error" }).rotate().resize(width, height, { fit: "cover", position: sharp.strategy.attention });
    return outputFormat === "jpeg" ? pipeline.flatten({ background: "#ffffff" }).jpeg({ quality, mozjpeg: true }).toBuffer() : pipeline.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
  };
  let processed = await render();
  if (processed.length > maxOutputBytes && outputFormat === "jpeg") {
    while (processed.length > maxOutputBytes) {
      for (const quality of [82, 74, 66, 58, 50, 42]) { processed = await render(quality); if (processed.length <= maxOutputBytes) break; }
      if (processed.length <= maxOutputBytes || Math.max(width, height) <= 256) break;
      const resizeScale = Math.max(256 / Math.max(width, height), 0.8);
      width = Math.max(1, Math.round(width * resizeScale));
      height = Math.max(1, Math.round(height * resizeScale));
    }
  }
  if (processed.length > maxOutputBytes) throw new Error("Processed image exceeds the serverless response size limit");
  return { bytes: processed, width, height, mimeType: outputFormat === "jpeg" ? "image/jpeg" : "image/png", sourceWidth: metadata.width, sourceHeight: metadata.height, exportWidth: width, exportHeight: height, aspectRatio: preset.aspectRatio };
}
/** Read pixel dimensions from common provider image formats without trusting response metadata. */
export function readImageDimensions(bytes: Buffer, mimeType: string): { width: number; height: number } | undefined {
  if (mimeType === "image/png" && bytes.length >= 24 && bytes.toString("ascii", 1, 4) === "PNG") return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (mimeType === "image/jpeg" && bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) { offset++; continue; }
      const marker = bytes[offset + 1]; offset += 2;
      if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) return { height: bytes.readUInt16BE(offset + 3), width: bytes.readUInt16BE(offset + 5) };
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      const segmentLength = bytes.readUInt16BE(offset); if (segmentLength < 2) break; offset += segmentLength;
    }
  }
  if (mimeType === "image/webp" && bytes.length >= 30 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    const kind = bytes.toString("ascii", 12, 16);
    if (kind === "VP8X") return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
  }
  return undefined;
}
export async function validateReference(data: string, mimeType: string) {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(data)) throw new Error("Reference image must be valid base64.");
  const bytes = Buffer.from(data, "base64");
  if (!bytes.length || bytes.length > 7_500_000) throw new Error("Reference image must be a valid image under 7.5 MB.");
  const signatures: Record<string, number[][]> = { "image/png": [[137,80,78,71,13,10,26,10]], "image/jpeg": [[255,216,255]], "image/webp": [[82,73,70,70]] };
  const valid = signatures[mimeType]?.some((sig) => sig.every((v, i) => bytes[i] === v));
  if (!valid) throw new Error("Reference image content does not match its declared image type.");
  try {
    const metadata = await sharp(bytes, { limitInputPixels: 40_000_000, failOn: "error" }).metadata();
    const format = metadata.format;
    if (`image/${format}` !== mimeType || !metadata.width || !metadata.height || metadata.width > 12_000 || metadata.height > 12_000 || metadata.width * metadata.height > 40_000_000) throw new Error();
  } catch { throw new Error("Reference image is invalid or exceeds image dimension limits."); }
  return bytes;
}
