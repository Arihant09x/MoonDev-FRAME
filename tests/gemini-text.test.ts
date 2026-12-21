import { afterEach, describe, expect, it, vi } from "vitest";
import { generateGeminiText } from "../src/geminiTextProvider.js";

const originalGeminiApiKey = process.env.GEMINI_API_KEY;
const originalGeminiTextModel = process.env.GEMINI_TEXT_MODEL;
afterEach(() => {
  vi.unstubAllGlobals();
  if (originalGeminiApiKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalGeminiApiKey;
  if (originalGeminiTextModel === undefined) delete process.env.GEMINI_TEXT_MODEL;
  else process.env.GEMINI_TEXT_MODEL = originalGeminiTextModel;
});

describe("Gemini text fallback provider", () => {
  it("uses the configured model and sends the prompt with JSON output enabled", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.GEMINI_TEXT_MODEL = "test-model";
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: "{\"platforms\":{}}" }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", request);

    await expect(generateGeminiText("Return JSON")).resolves.toBe("{\"platforms\":{}}");
    expect(request.mock.calls[0][0]).toContain("/models/test-model:generateContent");
    expect(request.mock.calls[0][1].headers).toMatchObject({ "x-goog-api-key": "test-gemini-key" });
    expect(JSON.parse(request.mock.calls[0][1].body)).toMatchObject({
      contents: [{ parts: [{ text: "Return JSON" }] }],
      generationConfig: { responseMimeType: "application/json" }
    });
  });

  it("reports Gemini prompt blocks instead of hiding them as empty output", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      promptFeedback: { blockReason: "SAFETY" }
    }), { status: 200, headers: { "Content-Type": "application/json" } })));

    await expect(generateGeminiText("Return JSON")).rejects.toMatchObject({
      message: "Gemini blocked the prompt (SAFETY)",
      status: 400
    });
  });
});
