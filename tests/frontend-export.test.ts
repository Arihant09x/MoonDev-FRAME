import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { exportProjectZip, safeFilename } from "../app/src/lib/export.js";
import type { Project } from "../app/src/types.js";

const project: Project = {
  id: "release-1", projectName: "Night Drive / Vol. 1", releaseType: "music", description: "A reflective night drive through the city.", genre: "synth pop", mood: "reflective", language: "English", audience: "listeners", tone: "natural", creatorName: "Mira", selectedPlatforms: ["youtube", "spotify"], generatedContent: { platforms: { youtube: { titles: ["Night Drive"] } } },
  generatedAssets: [
    { id: "ready", platform: "youtube", status: "completed", createdAt: "2026-01-01", width: 1280, height: 720, imageUrl: "data:image/png;base64,aGVsbG8=" },
    { id: "edited", platform: "spotify", status: "completed", createdAt: "2026-01-01", width: 3000, height: 3000, imageUrl: "data:image/png;base64,b3JpZ2luYWw=", composedUrl: "data:image/png;base64,ZWRpdGVk" },
    { id: "failed", platform: "instagram_feed", status: "failed", createdAt: "2026-01-01", error: "provider unavailable" }
  ],
  generation: { copyStatus: "completed", requestedAssets: 3, completedAssets: 2, failedAssets: 1 }, createdAt: "2026-01-01", updatedAt: "2026-01-02", status: "partial"
};

describe("release kit export", () => {
  it("creates safe readable folder names", () => {
    expect(safeFilename("Night Drive / Vol. 1")).toBe("night-drive-vol-1");
    expect(safeFilename("✨")).toBe("frame-release");
  });

  it("exports completed and composed artwork, copy, and metadata while excluding failed art", async () => {
    const blob = await exportProjectZip(project);
    const zip = await JSZip.loadAsync(blob);
    const paths = Object.keys(zip.files);
    expect(paths).toContain("night-drive-vol-1/artwork/youtube.png");
    expect(paths).toContain("night-drive-vol-1/artwork/spotify.png");
    expect(paths).not.toContain("night-drive-vol-1/artwork/instagram_feed.png");
    expect(await zip.file("night-drive-vol-1/artwork/spotify.png")!.async("base64")).toBe("ZWRpdGVk");
    expect(await zip.file("night-drive-vol-1/content/youtube-content.txt")!.async("string")).toContain("Night Drive");
    expect(paths).toContain("night-drive-vol-1/release-metadata.json");
  });
});
