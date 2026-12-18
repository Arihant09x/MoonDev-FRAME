import { createServer } from "node:http";
import { resolve } from "node:path";
import { createServer as createViteServer, loadEnv } from "vite";

const root = process.cwd();
for (const [key, value] of Object.entries(loadEnv("development", root, ""))) {
  if (key !== "NODE_ENV" && process.env[key] === undefined) process.env[key] = value;
}
process.env.FRAME_DEV_API = "1";

const vite = await createViteServer({
  configFile: false,
  root,
  appType: "custom",
  server: { middlewareMode: true, hmr: false }
});
const endpoints = new Set(["health", "generate-copy", "generate-artwork", "generate-release-kit", "regenerate-section", "regenerate-artwork"]);
const handlers = new Map();

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

async function readBody(req, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw Object.assign(new Error("Request body exceeds the allowed size."), { status: 413 });
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : undefined;
}

const server = createServer(async (incoming, outgoing) => {
  const url = new URL(incoming.url || "/", "http://localhost");
  const match = url.pathname.match(/^\/api\/([^/]+)\/?$/);
  const name = match?.[1];
  if (!name || !endpoints.has(name)) {
    json(outgoing, 404, { success: false, data: null, error: { code: "NOT_FOUND", message: "API endpoint not found." } });
    return;
  }

  try {
    const maxBytes = Number(process.env.MAX_REQUEST_BYTES || 4_000_000);
    const body = incoming.method === "GET" || incoming.method === "HEAD" ? undefined : await readBody(incoming, maxBytes);
    const request = Object.assign(incoming, { body, query: Object.fromEntries(url.searchParams) });
    const response = Object.assign(outgoing, {
      status(code) { outgoing.statusCode = code; return this; },
      json(data) {
        if (!outgoing.headersSent) outgoing.setHeader("Content-Type", "application/json; charset=utf-8");
        outgoing.end(JSON.stringify(data));
        return this;
      }
    });
    const modulePath = resolve(root, "api", `${name}.ts`);
    const { default: handler } = handlers.get(name) || await vite.ssrLoadModule(modulePath);
    handlers.set(name, { default: handler });
    await handler(request, response);
    if (!outgoing.writableEnded) outgoing.end();
  } catch (error) {
    if (outgoing.writableEnded) return;
    const status = typeof error === "object" && error !== null && "status" in error ? Number(error.status) : 400;
    const tooLarge = status === 413;
    json(outgoing, status, { success: false, data: null, error: { code: tooLarge ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON", message: tooLarge ? "Request body exceeds the allowed size." : "Request body must contain valid JSON." } });
  }
});

const port = Number(process.env.API_PORT || 3000);
server.listen(port, "127.0.0.1", () => console.log(`[api] FRAME API listening at http://127.0.0.1:${port}/api`));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.close(async () => { await vite.close(); process.exit(0); }));
