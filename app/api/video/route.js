import { checkAuth, readJson } from "../../../lib/auth";

const BASE = "https://generativelanguage.googleapis.com/v1beta";

export async function POST(req) {
  const denied = await checkAuth(req, { bucket: "video", owner: true });
  if (denied) return denied;
  if (!process.env.GEMINI_API_KEY)
    return Response.json({ error: "AI video is not switched on yet." }, { status: 400 });
  let body;
  try { body = await readJson(req, 16 * 1024); } catch { return Response.json({ error: "bad request" }, { status: 400 }); }
  const { prompt, aspect } = body;
  const model = process.env.VEO_MODEL || "veo-3.1-generate-preview";
  const r = await fetch(`${BASE}/models/${model}:predictLongRunning`, {
    method: "POST",
    headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      instances: [{ prompt: String(prompt).slice(0, 4000) }],
      parameters: { aspectRatio: aspect === "16:9" ? "16:9" : "9:16" },
    }),
  });
  const j = await r.json();
  if (!r.ok) return Response.json({ error: j?.error?.message || `Veo error ${r.status}` }, { status: r.status });
  return Response.json({ operation: j.name });
}
