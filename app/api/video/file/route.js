import { checkAuth } from "../../../../lib/auth";

export const maxDuration = 60;

export async function GET(req) {
  // <video> tags send the session cookie, so no password in the URL
  const denied = await checkAuth(req, { bucket: "file", owner: true });
  if (denied) return denied;
  const uri = new URL(req.url).searchParams.get("uri") || "";
  let u;
  try { u = new URL(uri); } catch { return new Response("bad uri", { status: 400 }); }
  if (u.protocol !== "https:" || u.host !== "generativelanguage.googleapis.com" || !u.pathname.startsWith("/v1beta/files/")) return new Response("bad uri", { status: 400 });
  // follow redirects ourselves so the API key is only ever sent to Google's API host
  let r = await fetch(u, { headers: { "x-goog-api-key": process.env.GEMINI_API_KEY }, redirect: "manual" });
  for (let i = 0; i < 3 && r.status >= 300 && r.status < 400 && r.headers.get("location"); i++) {
    const next = new URL(r.headers.get("location"), u);
    if (next.protocol !== "https:" || !/(^|\.)(googleapis\.com|googleusercontent\.com)$/.test(next.hostname)) return new Response("bad redirect", { status: 502 });
    r = await fetch(next, { redirect: "manual" });
  }
  if (!r.ok) return new Response(`download failed ${r.status}`, { status: r.status });
  return new Response(r.body, {
    headers: { "Content-Type": "video/mp4", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
  });
}
