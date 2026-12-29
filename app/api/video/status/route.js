import { checkAuth } from "../../../../lib/auth";

export async function GET(req) {
  const denied = await checkAuth(req, { bucket: "status", owner: true });
  if (denied) return denied;
  const op = new URL(req.url).searchParams.get("op") || "";
  if (!/^models\/[\w.-]+\/operations\/[\w-]+$/.test(op)) return Response.json({ error: "bad op" }, { status: 400 });
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/${op}`, {
    headers: { "x-goog-api-key": process.env.GEMINI_API_KEY },
  });
  const j = await r.json();
  if (!r.ok) return Response.json({ error: j?.error?.message || `status ${r.status}` }, { status: r.status });
  if (!j.done) return Response.json({ done: false });
  if (j.error) return Response.json({ done: true, error: j.error.message });
  const uri = j.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
  if (!uri) return Response.json({ done: true, error: "No video returned (it may have been blocked by safety filters). Try rewording the scene." });
  return Response.json({ done: true, uri });
}
