import { checkAuth, readJson } from "../../../lib/auth";

// Free AI pictures: FLUX.2 [klein] on Cloudflare Workers AI (10,000 free neurons a day, roughly 70-90 images).
// Up to 4 reference images (data URLs, each under 512x512) keep a face, product or character the same.
export const maxDuration = 60;

const KLEIN9 = "@cf/black-forest-labs/flux-2-klein-9b"; // sharper, better faces
const KLEIN = "@cf/black-forest-labs/flux-2-klein-4b";
const SCHNELL = "@cf/black-forest-labs/flux-1-schnell";

function dataUrlToBlob(u) {
  const m = /^data:(image\/[\w+.-]+);base64,(.+)$/.exec(String(u || ""));
  if (!m) return null;
  return new Blob([Buffer.from(m[2], "base64")], { type: m[1] });
}

const cfId = () => String(process.env.CF_ACCOUNT_ID || "").trim().replace(/^["']|["']$/g, "");
const cfToken = () => String(process.env.CF_API_TOKEN || "").trim().replace(/^["']|["']$/g, "").replace(/^Bearer\s+/i, "");

async function run(model, init) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cfId()}/ai/run/${model}`, {
    method: "POST",
    ...init,
    headers: { Authorization: `Bearer ${cfToken()}`, ...(init.headers || {}) },
  });
  const j = await r.json().catch(() => ({}));
  const img = j?.result?.image;
  if (!r.ok || !img) { const e = new Error(j?.errors?.[0]?.message || `Image service error ${r.status}`); e.status = r.status; throw e; }
  return `data:image/jpeg;base64,${img}`;
}

// Owner-only route, so a plain-language reason is safe to show and saves guesswork.
function explain(e) {
  const m = String(e?.message || ""), st = e?.status || 0;
  if (st === 401 || st === 403 || /auth|token|permission/i.test(m)) return "Cloudflare did not accept the key. In Vercel, check CF_API_TOKEN was made with the \"Workers AI\" template and has no extra spaces, then redeploy.";
  if (st === 404 || /account|route|could not route/i.test(m)) return "Cloudflare could not find your account. In Vercel, CF_ACCOUNT_ID must be the 32-character Account ID (from the dashboard address bar), then redeploy.";
  if (st === 429 || /neuron|limit|quota|capacity/i.test(m)) return "Today's free picture allowance is used up. It resets at midnight UTC (5 AM in Pakistan).";
  return `The picture engine is busy. Please try again. (${m.slice(0, 120) || st})`;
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
  const form = () => {
    const f = new FormData();
    f.append("prompt", prompt);
    f.append("width", String(width));
    f.append("height", String(height));
    f.append("seed", String(seed));
    refs.forEach((blob, i) => f.append(`input_image_${i}`, blob, `ref${i}.png`));
    return f;
  };
  let lastErr;
  for (const [model, name] of [[KLEIN9, "flux-2-klein-9b"], [KLEIN, "flux-2-klein-4b"]]) {
    try { return Response.json({ image: await run(model, { body: form() }), seed, model: name }); }
    catch (e) { lastErr = e; console.error("[image]", name, String(e.message || e).slice(0, 200)); }
  }
  if (refs.length) return Response.json({ error: explain(lastErr) }, { status: 502 });
  try {
    const image = await run(SCHNELL, { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, steps: 8, seed }) });
    return Response.json({ image, seed, model: "flux-1-schnell" });
  } catch (e2) {
    console.error("[image] schnell", String(e2.message || e2).slice(0, 200), lastErr && String(lastErr.message));
    return Response.json({ error: explain(lastErr?.status === 401 || lastErr?.status === 403 || lastErr?.status === 404 ? lastErr : e2) }, { status: 502 });
  }
}
