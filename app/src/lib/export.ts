import JSZip from "jszip";
import type { Project } from "../types.js";
import { dataUrlToBlob } from "./db.js";

export function safeFilename(value: string) { return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "frame-release"; }
export function downloadBlob(blob: Blob, filename: string) { const href = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = href; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(href), 1200); }
export function downloadDataUrl(dataUrl: string, filename: string) { downloadBlob(dataUrlToBlob(dataUrl), filename); }
function printable(value: unknown): string { return Array.isArray(value) ? value.map(String).join("\n") : String(value ?? ""); }
export async function exportProjectZip(project: Project) {
  const zip = new JSZip(); const root = safeFilename(project.projectName); const base = zip.folder(root)!; const art = base.folder("artwork")!; const contentFolder = base.folder("content")!; const platforms = project.generatedContent.platforms as Record<string, Record<string, unknown>> | undefined;
  for (const asset of project.generatedAssets) {
    const imageUrl = asset.composedUrl || asset.imageUrl;
    if (asset.status !== "completed" || !imageUrl) continue;
    const blob = await fetch(imageUrl).then((response) => { if (!response.ok) throw new Error("Could not read artwork"); return response.blob(); }); const filename = `${asset.platform}.${blob.type === "image/jpeg" ? "jpg" : "png"}`; art.file(filename, blob);
  }
  for (const [platform, sections] of Object.entries(platforms || {})) {
    const body = Object.entries(sections).map(([key, value]) => `${key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`).toUpperCase()}\n${printable(value)}`).join("\n\n");
    contentFolder.file(`${platform}-content.txt`, `${project.projectName}\n${project.creatorName}\n\n${body}\n`);
  }
  const metadata = { id: project.id, projectName: project.projectName, releaseType: project.releaseType, description: project.description, genre: project.genre, mood: project.mood, language: project.language, audience: project.audience, creatorName: project.creatorName, selectedPlatforms: project.selectedPlatforms, generatedAssets: project.generatedAssets.filter((asset) => asset.status === "completed").map(({ imageUrl: _url, composedUrl: _composed, ...asset }) => asset), createdAt: project.createdAt, updatedAt: project.updatedAt };
  base.file("release-metadata.json", JSON.stringify(metadata, null, 2));
  return zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 5 } });
}
