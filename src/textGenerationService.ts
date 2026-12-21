import { generateGeminiText } from "./geminiTextProvider.js";
import { generateGroqText } from "./groqTextService.js";

type TextProvider = { name: string; configured: boolean; generate: (prompt: string) => Promise<string> };

export async function generateTextWithFallback<T>(prompt: string, validate: (raw: string) => T): Promise<T> {
  const providers: TextProvider[] = [
    { name: "Gemini", configured: Boolean(process.env.GEMINI_API_KEY), generate: generateGeminiText },
    { name: "Groq", configured: Boolean(process.env.GROQ_API_KEY), generate: generateGroqText }
  ];
  let lastError: unknown;
  let hasConfiguredProvider = false;
  const failures: string[] = [];

  for (const provider of providers) {
    if (!provider.configured) continue;
    hasConfiguredProvider = true;
    let correction = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      let raw: string;
      try {
        raw = await provider.generate(`${prompt}${correction}`);
      } catch (error) {
        lastError = error;
        failures.push(`${provider.name} request failed: ${error instanceof Error ? error.message : "unknown provider error"}`);
        break;
      }
      try {
        return validate(raw);
      } catch (error) {
        lastError = error;
        failures.push(`${provider.name} returned invalid output: ${error instanceof Error ? error.message : "validation failed"}`);
        if (attempt === 0) {
          const reason = error instanceof Error ? error.message.slice(0, 600) : "invalid output";
          correction = `\nThe previous response failed validation (${reason}). Return corrected JSON matching the requested structure exactly.`;
        }
      }
    }
  }

  if (!hasConfiguredProvider) {
    const error = new Error("Configure GROQ_API_KEY or GEMINI_API_KEY to generate text");
    error.name = "MissingApiKeyError";
    throw error;
  }
  const status = typeof lastError === "object" && lastError !== null && "status" in lastError
    ? Number((lastError as { status?: unknown }).status)
    : undefined;
  throw Object.assign(new Error(failures.join("; ") || "Text generation failed"), status ? { status } : {});
}
