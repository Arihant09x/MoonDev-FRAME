import type { Brief } from "./schemas.js";
import { generateTextWithFallback } from "./textGenerationService.js";

export async function regenerateSection(input: { existingContent: Record<string, unknown>; sectionName: string; brief: Brief; newInstructions: string }) {
  const original = input.sectionName.split(".").reduce<unknown>((value, key) => value && typeof value === "object" && Object.hasOwn(value, key) ? (value as Record<string, unknown>)[key] : undefined, input.existingContent);
  if (typeof original !== "string" && !(Array.isArray(original) && original.every((value) => typeof value === "string"))) { const error = new Error("Section does not exist or has an unsupported value type"); error.name = "InvalidSectionError"; throw error; }
  const prompt = `Rewrite only the requested section and return JSON {"sectionName":"...","value":...}. Preserve the output type and structure. Keep every unrelated section untouched; return no other sections. Use only facts in the brief.\nSection path: ${input.sectionName}\nExisting section value: ${JSON.stringify(original)}\nNew direction: ${input.newInstructions}\nBrief: ${JSON.stringify(input.brief)}`;
  return generateTextWithFallback(prompt, (raw) => {
    const parsed = JSON.parse(raw) as { sectionName?: unknown; value?: unknown };
    if (parsed.sectionName !== input.sectionName || (typeof original === "string" && typeof parsed.value !== "string") || (Array.isArray(original) && !(Array.isArray(parsed.value) && parsed.value.every((value) => typeof value === "string")))) throw new Error("Invalid regenerated section");
    return { sectionName: input.sectionName, value: parsed.value };
  });
}
