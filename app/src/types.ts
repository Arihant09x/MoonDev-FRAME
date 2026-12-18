import type { Brief } from "../../src/schemas.js";
import type { PlatformId } from "../../src/platforms.js";

export type BrandKit = NonNullable<Brief["brandKit"]> & { id?: string; logoMediaKey?: string; logoUrl?: string };
export type AssetStatus = "pending" | "generating" | "completed" | "failed";
export type AssetVariation = { id: string; mediaKey: string; createdAt: string; mimeType: string; width: number; height: number };
export type ArtworkAsset = {
  id: string; platform: PlatformId; status: AssetStatus; attemptStatus?: AssetStatus; createdAt: string; mediaKey?: string; composedMediaKey?: string;
  imageUrl?: string; composedUrl?: string; width?: number; height?: number; mimeType?: string; generatedPrompt?: string;
  error?: string; variations?: AssetVariation[]; selectedVariationId?: string;
  editor?: { title: string; subtitle: string; creator: string; fontFamily: string; fontSize: number; fontWeight: "normal" | "bold"; color: string; align: "left" | "center" | "right"; x: number; y: number; subtitleY: number; creatorY: number; shadow: boolean; logoMediaKey?: string; logoX?: number; logoY?: number };
};
export type Project = {
  id: string; projectName: string; releaseType: Brief["releaseType"]; projectFormat?: "music" | "film" | "youtube_video"; description: string; genre: string; mood: string;
  language: string; audience: string; tone: string; creatorName: string; selectedPlatforms: PlatformId[]; brandKit?: Brief["brandKit"];
  generatedContent: Record<string, unknown>; generatedAssets: ArtworkAsset[]; status: "draft" | "pending" | "generating" | "completed" | "partial" | "failed";
  generation: { copyStatus: AssetStatus | "not_requested"; requestedAssets: number; completedAssets: number; failedAssets: number };
  createdAt: string; updatedAt: string; lastOpenedAt?: string; errors?: { copy?: string };
};
