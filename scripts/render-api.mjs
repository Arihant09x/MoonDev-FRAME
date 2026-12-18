import { createServer } from "node:http";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const endpoints = new Set([
  "health",
  "generate-copy",
  "generate-artwork",
  "generate-release-kit",
  "regenerate-section",
  "regenerate-artwork",
]);
const handlers = new Map();

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

async function readBody(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error("Request body exceeds the allowed size."), { status: 413 });
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error("Request body must contain valid JSON."), { status: 400 });
  }
}

const server = createServer(async (incoming, outgoing) => {
  const url = new URL(incoming.url || "/", "http://localhost");
  const name = url.pathname.match(/^\/api\/([^/]+)\/?$/)?.[1];
  if (!name || !endpoints.has(name)) {
    sendJson(outgoing, 404, { success: false, data: null, error: { code: "NOT_FOUND", message: "API endpoint not found." } });
    return;
  }

  try {
    const body = incoming.method === "GET" || incoming.method === "HEAD"
      ? undefined
      : await readBody(incoming, Number(process.env.MAX_REQUEST_BYTES || 4_000_000));
    const request = Object.assign(incoming, { body, query: Object.fromEntries(url.searchParams) });
    const response = Object.assign(outgoing, {
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        if (!this.headersSent) this.setHeader("Content-Type", "application/json; charset=utf-8");
        this.end(JSON.stringify(data));
        return this;
      },
    });

    let handler = handlers.get(name);
    if (!handler) {
      const file = pathToFileURL(resolve(root, "dist", "api", `${name}.js`)).href;
      handler = (await import(file)).default;
      handlers.set(name, handler);
    }
    await handler(request, response);
    if (!outgoing.writableEnded) outgoing.end();
  } catch (error) {
    if (outgoing.writableEnded) return;
    const status = error && typeof error === "object" && "status" in error ? Number(error.status) : 500;
    if (status >= 500) console.error("[FRAME Render API] Unhandled request error:", error instanceof Error ? error.name : "UnknownError");
    const code = status === 413 ? "PAYLOAD_TOO_LARGE" : status === 400 ? "INVALID_JSON" : "INTERNAL_ERROR";
    const message = status === 413 ? "Request body exceeds the allowed size." : status === 400 ? "Request body must contain valid JSON." : "The server could not process the request.";
    sendJson(outgoing, status, { success: false, data: null, error: { code, message } });
  }
});

const port = Number(process.env.PORT || process.env.API_PORT || 3000);
const host = process.env.HOST || "0.0.0.0";
server.listen(port, host, () => console.log(`[FRAME Render API] listening on ${host}:${port}`));

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
