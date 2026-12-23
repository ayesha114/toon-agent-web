import { checkAuth, readJson } from "../../../lib/auth";

// Free AI pictures: FLUX.2 [klein] on Cloudflare Workers AI (10,000 free neurons a day, roughly 70-90 images).
// Up to 4 reference images (data URLs, each under 512x512) keep a face, product or character the same.
export const maxDuration = 60;

const KLEIN = "@cf/black-forest-labs/flux-2-klein-4b";
const SCHNELL = "@cf/black-forest-labs/flux-1-schnell";

function dataUrlToBlob(u) {
  const m = /^data:(image\/[\w+.-]+);base64,(.+)$/.exec(String(u || ""));
  if (!m) return null;
  return new Blob([Buffer.from(m[2], "base64")], { type: m[1] });
}

async function run(model, init) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/ai/run/${model}`, {
    method: "POST",
    ...init,
    headers: { Authorization: `Bearer ${process.env.CF_API_TOKEN}`, ...(init.headers || {}) },
  });
  const j = await r.json().catch(() => ({}));
  const img = j?.result?.image;
  if (!r.ok || !img) throw new Error(j?.errors?.[0]?.message || `Image service error ${r.status}`);
  return `data:image/jpeg;base64,${img}`;
}

export async function POST(req) {
  const denied = checkAuth(req, { bucket: "image", owner: true });
  if (denied) return denied;
  if (!process.env.CF_ACCOUNT_ID || !process.env.CF_API_TOKEN) return Response.json({ error: "AI pictures are not switched on yet." }, { status: 503 });
  let b = {};
  try { b = await readJson(req, 4 * 1024 * 1024); } catch { return Response.json({ error: "Picture is too large." }, { status: 413 }); }
  const prompt = String(b.prompt || "").slice(0, 2000);
  if (!prompt) return Response.json({ error: "Describe the picture first." }, { status: 400 });
  const clamp = (v, d) => Math.max(256, Math.min(1920, Math.round((parseInt(v) || d) / 16) * 16));
  const width = clamp(b.width, 1024), height = clamp(b.height, 1024);
  const seed = Number.isFinite(b.seed) ? Math.floor(b.seed) : Math.floor(Math.random() * 2 ** 31);
  const refs = (Array.isArray(b.refs) ? b.refs : []).slice(0, 4).filter((u) => typeof u === "string" && u.length < 1_000_000).map(dataUrlToBlob).filter(Boolean);
  try {
    const form = new FormData();
    form.append("prompt", prompt);
    form.append("width", String(width));
    form.append("height", String(height));
    form.append("seed", String(seed));
    refs.forEach((blob, i) => form.append(`input_image_${i}`, blob, `ref${i}.png`));
    return Response.json({ image: await run(KLEIN, { body: form }), seed, model: "flux-2-klein" });
  } catch (e) {
    if (refs.length) return Response.json({ error: String(e.message || e) }, { status: 502 });
    try {
      const image = await run(SCHNELL, { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, steps: 6, seed }) });
      return Response.json({ image, seed, model: "flux-1-schnell" });
    } catch (e2) {
      return Response.json({ error: String(e2.message || e2) }, { status: 502 });
    }
  }
}
