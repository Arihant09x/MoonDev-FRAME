# FRAME® API

FRAME turns one music or film/video brief into platform specific release copy and promotional artwork. This repository provides a React/Vite frontend, Vercel Node.js functions, and a standalone Node API server for Render. It does not generate music or video and does not persist projects: keep editable project data in IndexedDB and export packages in the browser with JSZip.

## Requirements and setup

- Node.js 20 or newer.
- A Gemini API key for primary text generation, a Groq API key for text fallback, a Cloudflare account ID/token for primary image generation, and an optional Pollinations secret key for image fallback.

```powershell
npm install
Copy-Item .env.example .env
```

Set `GEMINI_API_KEY`, `GROQ_API_KEY` (text fallback), `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_API_TOKEN` in `.env`; add `POLLINATIONS_API_KEY` to enable image fallback, then start the app:

```powershell
npm run dev
```

For one command, run `npm run dev`. To run the services in separate terminals, use:

```powershell
npm run dev:api
```

```powershell
npm run dev:web
```

The development API listens on port 3000 and the frontend on port 5173. Vite forwards browser `/api/*` requests to the backend, which imports the same `api/` handlers used on deployment. Open `http://localhost:5173`. `npm run build` checks both TypeScript projects, compiles API handlers to `dist/api`, and produces the optimized frontend in `dist/client`.

## FRAME creative studio

The React app lives in `app/`. It includes a five-step music and film/video brief, per-platform generation and retries, editable copy, a Konva artwork editor, realistic channel previews, a local Brand Kit, and project history stored in IndexedDB. Artwork blobs stay in IndexedDB; export can download individual images, copy and metadata, or a ZIP release kit. No publishing connection or account sync is implied.

Projects and generated media are browser-local. Use the same browser profile to reopen them. The frontend API origin comes from `VITE_API_BASE_URL` at build time; the browser's **Settings → API base URL** can override it. Leave it empty for same-origin requests. Allow the frontend origin with `CORS_ORIGIN` on the backend.

Gemini handles text generation first through `GEMINI_API_KEY` and `GEMINI_TEXT_MODEL`. If Gemini is unavailable or repeatedly returns invalid structured output, the same request is retried through Groq using `GROQ_API_KEY` and `GROQ_TEXT_MODEL`. Configure both keys to enable automatic text fallback. Images use Cloudflare Workers AI first, with Pollinations as fallback. Set `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, and `CLOUDFLARE_IMAGE_MODEL` for the primary; set `POLLINATIONS_API_KEY`, `POLLINATIONS_API_BASE_URL`, and `POLLINATIONS_IMAGE_MODEL` for fallback. `IMAGE_MAX_DIMENSION=512` caps provider generation at a 512 px longest side. Returned artwork is JPEG by default, capped at 1536 px on the longest side and 1.5 MB before base64 encoding; the processor lowers JPEG quality and dimensions as needed to meet that byte limit. `IMAGE_MAX_OUTPUT_DIMENSION` adjusts the export dimension cap. Explicit PNG requests remain available, but oversized PNG responses are rejected rather than exceeding the response budget. Cloudflare FLUX.2 Klein 4B uses a fixed four-step generation process. Workers AI image pricing is based on image tiles/neurons, not text prompt token count. Pollinations requests use the same medium dimensions. Keep all keys server-side; never add a `VITE_` prefix.

## Environment

| Variable | Purpose | Default |
| --- | --- | --- |
| `GEMINI_API_KEY` | Server-side Gemini text API credential | unset |
| `GEMINI_TEXT_MODEL` | Primary Gemini text model | `gemini-3.5-flash-lite` |
| `GROQ_API_KEY` | Server-side Groq text fallback credential | unset |
| `GROQ_TEXT_MODEL` | Groq fallback text model | `openai/gpt-oss-20b` |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account for Workers AI | unset |
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token with Workers AI access | unset |
| `CLOUDFLARE_IMAGE_MODEL` | Primary image model | `@cf/black-forest-labs/flux-2-klein-4b` |
| `POLLINATIONS_API_KEY` | Server-side Pollinations secret key | unset |
| `POLLINATIONS_API_BASE_URL` | Pollinations API base URL | `https://gen.pollinations.ai` |
| `POLLINATIONS_IMAGE_MODEL` | Fallback image model | `black-forest-labs/flux.2-klein-4b` |
| `IMAGE_MAX_DIMENSION` | Longest side requested from image providers | `512` |
| `IMAGE_MAX_OUTPUT_DIMENSION` | Maximum longest side for returned artwork | `1536` |
| `VITE_API_BASE_URL` | Public backend origin baked into the frontend build | empty (same origin) |
| `API_TIMEOUT_MS` | Per-provider-call timeout | `45000` |
| `MAX_REQUEST_BYTES` | JSON body size ceiling | `4000000` |
| `RATE_LIMIT_WINDOW_MS` | Per-instance rate-limit window | `60000` |
| `RATE_LIMIT_MAX_REQUESTS` | Requests allowed per window and IP | `20` |
| `CORS_ORIGIN` | Comma-separated allowed browser origins, or `*` | `http://localhost:5173` |
| `NODE_ENV` | Runtime environment | Vercel sets this |

## API conventions

All endpoints use the envelope `{ "success": boolean, "data": object|null, "error": object|null }`. A failure includes `{ "code": "...", "message": "..." }`; provider internals and credentials are never returned. JSON requests use `Content-Type: application/json`. Browser requests are allowed only from `CORS_ORIGIN`; the server supports `OPTIONS` preflight. Requests above the configured limit are rejected before generation. Vercel Functions have a 4.5 MB request and response payload limit, so this API caps requests at 4 MB, single-artwork responses at 1.5 MB per image, and release-kit artwork at 2.5 MB total before base64 wrapping. For larger media, use direct-to-object-storage uploads instead of function request bodies.

Brief fields:

- Required: `projectName`, `releaseType` (`music` or `film_video`), `description` (10–5000 chars), `selectedPlatforms` (one or more platform IDs).
- Optional: `genre`, `mood`, `language`, `audience`, `tone`, `creatorName`, `brandKit`.
- Brand kit accepts `creatorName`, `artistName`, `logoReference`, `primaryColour`, `secondaryColour`, `accentColour`, `typographyPreference`, and `visualIdentity`.

Platform IDs: `youtube`, `youtube_shorts`, `instagram_feed`, `instagram_stories`, `tiktok`, `spotify`, `soundcloud`. Export dimensions and aspect ratios are centralized in `src/platforms.ts`.

### `GET /api/health`

No request body. Indicates API availability and whether a Gemini key is configured. It does not call the provider, so it does not prove model access.

```json
{"success":true,"data":{"status":"ok","providers":{"gemini":true,"textModel":"gemini-3.5-flash-lite","imageModel":"gemini-3.1-flash-image"},"timestamp":"2026-12-18T00:00:00.000Z"},"error":null}
```

### `POST /api/generate-copy`

Body is the brief. Each selected platform gets only its copy fields. YouTube returns five titles. TikTok returns three hooks.

```json
{"projectName":"Night Drive","releaseType":"music","description":"A reflective synth track about driving home after a long night.","genre":"synth-pop","mood":"reflective, nocturnal","language":"English","audience":"independent music listeners","tone":"warm and direct","creatorName":"Mira","selectedPlatforms":["youtube","tiktok"]}
```

```json
{"success":true,"data":{"platforms":{"youtube":{"titles":["...five titles"],"description":"...","tags":["synth-pop"],"hashtags":["#synthpop"],"pinnedComment":"..."},"tiktok":{"hooks":["...three hooks"],"caption":"...","hashtags":["#music"]}}},"error":null}
```

### `POST /api/generate-artwork`

Required body fields: `brief`, `platform`. Optional fields: `aspectRatio` (must match the platform), `artworkStyle`, `visualDescription`, `outputFormat` (`png` or `jpeg`, defaults to `jpeg`), and `referenceImage` (`{ "mimeType": "image/png|image/jpeg|image/webp", "data": "base64 bytes" }`). Images are decoded and validated, then cropped with attention positioning (no stretching) and encoded within the configured maximum dimensions and byte limit. The result contains `imageData` as a data URL, actual output `width` and `height`, source dimensions, `mimeType`, `aspectRatio`, prompt metadata, and export dimensions. Example response shape:

```json
{"success":true,"data":{"imageData":"data:image/jpeg;base64,...","width":1536,"height":864,"sourceWidth":1376,"sourceHeight":768,"exportWidth":1536,"exportHeight":864,"aspectRatio":"16:9","mimeType":"image/jpeg","generatedPrompt":"...","generation":{"model":"gemini-3.1-flash-image"}},"error":null}
```

The data URL is the generated asset. Keep it in IndexedDB or object storage, show it with `<img src={asset.imageData}>`, and download it by creating a temporary `<a href={asset.imageData} download="artwork.png">` element. The backend never invents a URL. The image model is instructed not to render editable titles or fake logos.

### `POST /api/regenerate-section`

Required fields: `existingContent`, `sectionName`, `brief`. Optional: `newInstructions`. `sectionName` is a dot-separated path to an existing string or string-array section (for example `platforms.youtube.titles`). Only that field is sent for replacement; the client merges `{ sectionName, value }` into its current editable document, preserving other client edits.

### `POST /api/regenerate-artwork`

Required: `existingVisualPrompt`, `platform`, `newCreativeDirection`. Optional: `brief`, `referenceImage`, `outputFormat`, `visualStyle`, `mood`, `composition`, `lighting`, `background`, and `colourPalette`. Output uses the same image response contract as `/api/generate-artwork`.

### `POST /api/generate-release-kit`

Required: `brief`. Optional: `includeCopy` (default `true`), `artworkPlatforms` (default empty, unique subset of selected platforms), `artworkStyle`, `visualDescription`. Optional `Idempotency-Key` header deduplicates same-key requests for 15 minutes on the current serverless instance; reusing a key with a different payload returns 409. This synchronous endpoint creates a project ID and tracks copy and each artwork asset independently. Overall `status` is `completed`, `partial`, or `failed`; each asset has `completed` or `failed` status in `generatedAssets`. A failed asset has no fake URL or image data, and a successful asset remains available if another generation fails. Successful output includes actual image data. Kit images are encoded as JPEG to keep multi-image responses within Vercel's response ceiling while preserving the exact pixel dimensions. For an individual asset retry, call `/api/generate-artwork` or `/api/regenerate-artwork` for that platform rather than repeating the kit request.

Example failure envelope:

```json
{"success":false,"data":null,"error":{"code":"TIMEOUT","message":"The AI provider took too long. Please try again."}}
```

Common codes include `INVALID_REQUEST` (400), `METHOD_NOT_ALLOWED` (405), `CORS_DENIED` (403), `IDEMPOTENCY_CONFLICT` (409), `PAYLOAD_TOO_LARGE` (413), `RATE_LIMITED` (429), `MISSING_API_KEY` (503), `PROVIDER_UNAVAILABLE` (503), `TIMEOUT` (504), and `GENERATION_FAILED` (502).

## Frontend example

```ts
const response = await fetch("/api/generate-copy", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(brief)
});
const result = await response.json();
if (!result.success) throw new Error(result.error.message);
await indexedDbProjects.save({ ...brief, generatedContent: result.data, updatedAt: new Date().toISOString() });
```

For a release kit, inspect top-level `status`, `generation.copyStatus`, and each `generatedAssets[].status`. Preserve successful assets when showing partial success. Send a stable `Idempotency-Key` for retries of the same kit submission. Regenerate a single text section with its existing `sectionName` path, or one image with its platform. Download data URLs client-side; do not send them back for project persistence.

## Tests, build, and deployment

```powershell
npm run typecheck
npm test
npm run build
```

Tests use mocked Gemini responses and generated in-memory images; they do not make paid provider calls. For a real provider check, configure a key and call the endpoints manually. Deployment has not been performed in this workspace.

### Deploy the frontend to Vercel and API to Render

The repository root is `.` for both services.

1. **Create the Render API service first.** Choose **Web Service**, connect this repository, and set:
   - Runtime: Node
   - Root Directory: `.`
   - Install Command: `npm ci --include=dev`
   - Build Command: `npm run build`
   - Start Command: `npm run start:api`
   - Health Check Path: `/api/health`
2. In Render's environment settings add `GROQ_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_API_TOKEN`. Optionally add `POLLINATIONS_API_KEY`. Set `CORS_ORIGIN` to the exact Vercel production origin, for example `https://your-frame.vercel.app`; add any other allowed origins comma-separated. Render provides `PORT`; the API server binds to it.
3. **Create the Vercel frontend project** from the same repository:
   - Root Directory: `.`
   - Framework Preset: Vite (or Other)
   - Install Command: `npm ci --include=dev`
   - Build Command: `npm run build`
   - Output Directory: `dist/client`
   - Start Command: leave blank; Vercel serves the static build.
4. In Vercel's Environment Variables add `VITE_API_BASE_URL` with the Render service origin, such as `https://your-frame-api.onrender.com` (no trailing slash and no `/api`). Set it for Production and Preview as needed, then redeploy Vercel. This URL is public and compiled into frontend JavaScript; never put API keys in a `VITE_` variable.
5. Open the deployed site, go to **Settings → API base URL**, verify it shows the Render origin, then use **Check status**. The Settings value is stored in that browser and overrides the build-time value.

The frontend build reads root-level `.env` files; for local production-build testing you can place `VITE_API_BASE_URL=https://your-frame-api.onrender.com` in an ignored `.env.local`. In Vercel, prefer its Environment Variables UI. Vercel may also discover the repository's `api/` functions, but the frontend uses Render when `VITE_API_BASE_URL` is set. To use one combined Vercel deployment instead, leave the variable empty; Vercel routes `/api/*.ts` as Node.js functions.

The built-in rate limiter and idempotency cache are in-memory and per function instance; serverless cold starts and horizontal scaling reset/split counts. They are basic guards, not production-wide coordination. No authentication, persistent database, or distributed limiter is configured. Use a shared rate-limit/idempotency store and object storage if deployment traffic or generated asset volume requires them.
