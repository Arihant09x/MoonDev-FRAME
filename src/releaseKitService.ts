import { createHash, randomUUID } from "node:crypto";
import { generateCopy } from "./geminiTextService.js";
import { generateArtwork } from "./geminiImageService.js";
import type { Brief } from "./schemas.js";
import type { PlatformId } from "./platforms.js";

type ReleaseKitInput = { brief: Brief; includeCopy: boolean; artworkPlatforms: PlatformId[]; artworkStyle: string; visualDescription: string };
async function createReleaseKit(input: ReleaseKitInput) {
  const now = new Date().toISOString();
  const project = { id: randomUUID(), ...input.brief, selectedPlatforms: input.brief.selectedPlatforms, generatedContent: {} as Record<string, unknown>, generatedAssets: [] as Array<Record<string, unknown>>, createdAt: now, updatedAt: now };
  let copyStatus: "not_requested" | "completed" | "failed" = "not_requested";
  if (input.includeCopy) {
    try { project.generatedContent = await generateCopy(input.brief) as unknown as Record<string, unknown>; copyStatus = "completed"; }
    catch { project.generatedContent = {}; copyStatus = "failed"; }
  }
  // This plan is per asset so one provider failure never discards another asset's result.
  project.generatedAssets = await Promise.all(input.artworkPlatforms.map(async (platform) => {
    const assetId = randomUUID();
    try {
      const perAssetLimit = Math.floor(2_500_000 / Math.max(1, input.artworkPlatforms.length));
      const artwork = await generateArtwork({ brief: input.brief, platform, style: input.artworkStyle, visualDescription: input.visualDescription, outputFormat: "jpeg", maxOutputBytes: perAssetLimit });
      if (!artwork.imageData) throw new Error("Artwork call did not return an asset");
      return { id: assetId, platform, status: "completed", ...artwork, createdAt: new Date().toISOString() };
    }
    catch { return { id: assetId, platform, status: "failed", createdAt: new Date().toISOString(), error: "Artwork generation failed" }; }
  }));
  const taskStatuses = [...(input.includeCopy ? [copyStatus] : []), ...project.generatedAssets.map((asset) => asset.status)];
  const succeeded = taskStatuses.filter((status) => status === "completed").length;
  const status = succeeded === taskStatuses.length ? "completed" : succeeded > 0 ? "partial" : "failed";
  return { ...project, status, generation: { copyStatus, requestedAssets: input.artworkPlatforms.length, completedAssets: succeeded - (copyStatus === "completed" ? 1 : 0), failedAssets: project.generatedAssets.filter((asset) => asset.status === "failed").length } };
}

const idempotencyCache = new Map<string, { fingerprint: string; expiresAt: number; result: Promise<Awaited<ReturnType<typeof createReleaseKit>>> }>();
export async function generateReleaseKit(input: ReleaseKitInput, idempotencyKey?: string) {
  if (!idempotencyKey) return createReleaseKit(input);
  const fingerprint = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const existing = idempotencyCache.get(idempotencyKey);
  if (existing && existing.expiresAt > Date.now()) {
    if (existing.fingerprint !== fingerprint) { const error = new Error("Idempotency key was already used for a different request."); error.name = "IdempotencyConflictError"; throw error; }
    return existing.result;
  }
  for (const [key, value] of idempotencyCache) if (value.expiresAt <= Date.now()) idempotencyCache.delete(key);
  while (idempotencyCache.size >= 8) idempotencyCache.delete(idempotencyCache.keys().next().value!);
  const result = createReleaseKit(input);
  const entry = { fingerprint, expiresAt: Date.now() + 15 * 60_000, result };
  idempotencyCache.set(idempotencyKey, entry);
  try { return await result; } catch (error) { if (idempotencyCache.get(idempotencyKey) === entry) idempotencyCache.delete(idempotencyKey); throw error; }
}
