import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { BrandKit, Project } from "../types.js";

interface FrameDB extends DBSchema {
  projects: { key: string; value: Project; indexes: { "by-updated": string } };
  media: { key: string; value: Blob };
  settings: { key: string; value: unknown };
}
let database: Promise<IDBPDatabase<FrameDB>> | undefined;
function db() { return database ??= openDB<FrameDB>("frame-studio", 1, { upgrade(instance) { const projects = instance.createObjectStore("projects", { keyPath: "id" }); projects.createIndex("by-updated", "updatedAt"); instance.createObjectStore("media"); instance.createObjectStore("settings"); } }); }
function cleanProject(project: Project): Project { return { ...project, generatedAssets: project.generatedAssets.map(({ imageUrl: _imageUrl, composedUrl: _composedUrl, ...asset }) => asset) }; }
export async function saveProject(project: Project) { const database = await db(); await database.put("projects", cleanProject(project)); }
export async function listProjects() {
  const database = await db(); const projects = (await database.getAllFromIndex("projects", "by-updated")).reverse();
  return Promise.all(projects.map(async (project) => {
    const asset = project.generatedAssets.find((item) => item.status === "completed" && item.mediaKey);
    if (!asset?.mediaKey) return project;
    const blob = await database.get("media", asset.mediaKey); return blob ? { ...project, generatedAssets: project.generatedAssets.map((item) => item.id === asset.id ? { ...item, imageUrl: URL.createObjectURL(blob) } : item) } : project;
  }));
}
export async function readProject(id: string): Promise<Project | null> {
  const database = await db(); const project = await database.get("projects", id); if (!project) return null;
  const assets = await Promise.all(project.generatedAssets.map(async (asset) => {
    const [image, composed] = await Promise.all([asset.mediaKey ? database.get("media", asset.mediaKey) : undefined, asset.composedMediaKey ? database.get("media", asset.composedMediaKey) : undefined]);
    return { ...asset, imageUrl: image ? URL.createObjectURL(image) : undefined, composedUrl: composed ? URL.createObjectURL(composed) : undefined };
  }));
  return { ...project, generatedAssets: assets };
}
export async function putMedia(key: string, blob: Blob) { await (await db()).put("media", blob, key); }
export async function getMedia(key: string) { return (await db()).get("media", key); }
export async function deleteMedia(key: string) { await (await db()).delete("media", key); }
export async function deleteProject(id: string) {
  const database = await db(); const keys = await database.getAllKeys("media"); const tx = database.transaction(["projects", "media"], "readwrite");
  await Promise.all([tx.objectStore("projects").delete(id), ...keys.filter((key) => typeof key === "string" && key.startsWith(`${id}::`)).map((key) => tx.objectStore("media").delete(key))]); await tx.done;
}
export async function readBrandKit(): Promise<BrandKit | null> {
  const database = await db(); const kit = await database.get("settings", "brand-kit") as BrandKit | undefined;
  if (!kit) return null;
  if (!kit?.logoMediaKey) return kit;
  const logo = await database.get("media", kit.logoMediaKey); return { ...kit, logoUrl: logo ? URL.createObjectURL(logo) : undefined };
}
export async function saveBrandKit(kit: BrandKit) { const { logoUrl: _url, ...persisted } = kit; await (await db()).put("settings", persisted, "brand-kit"); }
export async function readSetting<T>(key: string, fallback: T): Promise<T> { return ((await (await db()).get("settings", key)) as T | undefined) ?? fallback; }
export async function saveSetting(key: string, value: unknown) { await (await db()).put("settings", value, key); }
export function dataUrlToBlob(dataUrl: string) { const [header, body] = dataUrl.split(","); const mime = header.match(/data:(.*?);base64/)?.[1] || "application/octet-stream"; const bytes = Uint8Array.from(atob(body || ""), (char) => char.charCodeAt(0)); return new Blob([bytes], { type: mime }); }
export function fileToDataUrl(file: File) { return new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to read image")); reader.onerror = () => reject(new Error("Unable to read image")); reader.readAsDataURL(file); }); }
