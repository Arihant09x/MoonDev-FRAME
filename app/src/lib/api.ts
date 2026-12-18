import type { Brief } from "../../../src/schemas.js";
import type { PlatformId } from "../../../src/platforms.js";

export type ApiResult<T> =
  | { success: true; data: T; error: null }
  | { success: false; data: null; error: { code: string; message: string } };
export class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
const configuredApiBase = ((import.meta as ImportMeta & { env?: { VITE_API_BASE_URL?: string } }).env?.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
let apiBase = configuredApiBase;
export function getConfiguredApiBase() { return configuredApiBase; }
export function setApiBase(value: string) {
  apiBase = value.trim().replace(/\/+$/, "") || configuredApiBase;
}
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });
  let result: ApiResult<T>;
  try {
    result = (await response.json()) as ApiResult<T>;
  } catch {
    throw new ApiError(
      "The server returned an unreadable response.",
      "INVALID_RESPONSE",
      response.status,
    );
  }
  if (!response.ok || !result.success)
    throw new ApiError(
      result.success
        ? "Request failed."
        : result.error?.message || "Request failed.",
      result.success
        ? "REQUEST_FAILED"
        : result.error?.code || "REQUEST_FAILED",
      response.status,
    );
  return result.data;
}
export function generateCopy(brief: Brief) {
  return api<{ platforms: Record<string, Record<string, string | string[]>> }>(
    "/api/generate-copy",
    { method: "POST", body: JSON.stringify(brief) },
  );
}
export function generateArtwork(input: {
  brief: Brief;
  platform: PlatformId;
  artworkStyle: string;
  visualDescription: string;
  referenceImage?: {
    mimeType: "image/png" | "image/jpeg" | "image/webp";
    data: string;
  };
}) {
  return api<{
    imageData: string;
    width: number;
    height: number;
    mimeType: string;
    generatedPrompt: string;
  }>("/api/generate-artwork", { method: "POST", body: JSON.stringify(input) });
}
export function regenerateSection(input: {
  existingContent: Record<string, unknown>;
  sectionName: string;
  brief: Brief;
  newInstructions: string;
}) {
  return api<{ sectionName: string; value: string | string[] }>(
    "/api/regenerate-section",
    { method: "POST", body: JSON.stringify(input) },
  );
}
export function regenerateArtwork(input: {
  existingVisualPrompt: string;
  platform: PlatformId;
  newCreativeDirection: string;
  brief: Brief;
  referenceImage?: {
    mimeType: "image/png" | "image/jpeg" | "image/webp";
    data: string;
  };
}) {
  return api<{
    imageData: string;
    width: number;
    height: number;
    mimeType: string;
    generatedPrompt: string;
  }>("/api/regenerate-artwork", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
export function health() {
  return api<{
    status: string;
    providers: {
      gemini: boolean;
      groq: boolean;
      textProvider: string;
      imageConfigured: boolean;
      primaryImageConfigured: boolean;
      fallbackImageConfigured: boolean;
      imageProvider: string;
      imageFallback: string;
      imageEndpoint: string;
      textModel: string;
      fallbackTextModel: string;
      imageModel: string;
      fallbackImageModel: string;
      imageMaxDimension: number;
      imageMaxOutputDimension: number;
      imageMaxOutputBytes: number;
    };
    timestamp: string;
  }>("/api/health");
}
