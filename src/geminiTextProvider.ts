/** Gemini's generateContent endpoint, used when Groq is unavailable or returns invalid output. */
export async function generateGeminiText(prompt: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) { const error = new Error("GEMINI_API_KEY is not configured"); error.name = "MissingFallbackApiKeyError"; throw error; }
  const model = process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash-lite";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Number(process.env.API_TIMEOUT_MS || 45_000));
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      signal: controller.signal,
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.7 }
      })
    });
    const body = await response.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>;
      promptFeedback?: { blockReason?: string };
      error?: { message?: string };
    };
    if (!response.ok) throw Object.assign(new Error(body.error?.message || `Gemini request failed (${response.status})`), { status: response.status });
    const text = body.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
    if (!text) {
      const reason = body.promptFeedback?.blockReason
        ? `Gemini blocked the prompt (${body.promptFeedback.blockReason})`
        : body.candidates?.[0]?.finishReason
          ? `Gemini returned no text (finish reason: ${body.candidates[0].finishReason})`
          : "Gemini returned an empty response";
      throw Object.assign(new Error(reason), { status: 400 });
    }
    return text;
  } finally { clearTimeout(timeout); }
}
