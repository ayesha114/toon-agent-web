import { checkAuth } from "../../../lib/auth";

const BASE = "https://generativelanguage.googleapis.com/v1beta";

export async function POST(req) {
  const denied = checkAuth(req);
  if (denied) return denied;
  if (!process.env.GEMINI_API_KEY)
    return Response.json({ error: "Video API not connected yet. Add GEMINI_API_KEY in Vercel settings." }, { status: 400 });
  const { prompt, aspect } = await req.json();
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
