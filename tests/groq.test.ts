import { afterEach, describe, expect, it, vi } from "vitest";
import { generateGroqText } from "../src/groqTextService.js";

const originalGroqApiKey = process.env.GROQ_API_KEY;
const originalGroqTextModel = process.env.GROQ_TEXT_MODEL;
afterEach(() => {
  vi.unstubAllGlobals();
  if (originalGroqApiKey === undefined) delete process.env.GROQ_API_KEY;
  else process.env.GROQ_API_KEY = originalGroqApiKey;
  if (originalGroqTextModel === undefined) delete process.env.GROQ_TEXT_MODEL;
  else process.env.GROQ_TEXT_MODEL = originalGroqTextModel;
});

describe("Groq text model defaults", () => {
  it("uses a documented developer-tier model when no override is set", async () => {
    process.env.GROQ_API_KEY = "test-groq-key";
    delete process.env.GROQ_TEXT_MODEL;
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: "{}" } }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    }));
    vi.stubGlobal("fetch", request);

    await expect(generateGroqText("Return JSON")).resolves.toBe("{}");
    expect(JSON.parse(request.mock.calls[0][1].body)).toMatchObject({
      model: "openai/gpt-oss-20b",
      response_format: { type: "json_object" }
    });
  });

  it("includes Groq's failed generation detail for local fallback diagnostics", async () => {
    process.env.GROQ_API_KEY = "test-groq-key";
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: { message: "Failed to generate JSON.", failed_generation: "malformed output" }
    }), { status: 400, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", request);

    await expect(generateGroqText("Return JSON")).rejects.toMatchObject({
      status: 400,
      message: "Failed to generate JSON. failed_generation: malformed output"
    });
  });
});
