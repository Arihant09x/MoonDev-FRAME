/** Groq's OpenAI-compatible chat endpoint, used as a text-only backup provider. */
export async function generateGroqText(prompt: string): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) { const error = new Error("GROQ_API_KEY is not configured"); error.name = "MissingFallbackApiKeyError"; throw error; }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Number(process.env.API_TIMEOUT_MS || 45_000));
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", signal: controller.signal,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.GROQ_TEXT_MODEL || "openai/gpt-oss-20b", messages: [{ role: "user", content: prompt }], temperature: 0.7, response_format: { type: "json_object" } })
    });
    const body = await response.json() as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string; failed_generation?: string } };
    if (!response.ok) {
      const failedGeneration = body.error?.failed_generation?.slice(0, 300);
      const message = [body.error?.message || `Groq request failed (${response.status})`, failedGeneration && `failed_generation: ${failedGeneration}`].filter(Boolean).join(" ");
      throw Object.assign(new Error(message), { status: response.status });
    }
    const text = body.choices?.[0]?.message?.content;
    if (!text) throw new Error("Groq returned an empty response");
    return text;
  } finally { clearTimeout(timeout); }
}
