import { checkAuth } from "../../../../lib/auth";

export const maxDuration = 60;

export async function GET(req) {
  const url = new URL(req.url);
  // <video> tags can't send headers, so the password also comes as ?p=
  const pass = process.env.APP_PASSWORD;
  if (pass && url.searchParams.get("p") !== pass) {
    const denied = checkAuth(req);
    if (denied) return denied;
  }
  const uri = url.searchParams.get("uri") || "";
  if (!uri.startsWith("https://generativelanguage.googleapis.com/")) return new Response("bad uri", { status: 400 });
  const r = await fetch(uri, { headers: { "x-goog-api-key": process.env.GEMINI_API_KEY }, redirect: "follow" });
  if (!r.ok) return new Response(`download failed ${r.status}`, { status: r.status });
  return new Response(r.body, {
    headers: { "Content-Type": "video/mp4", "Cache-Control": "private, max-age=3600" },
  });
}
