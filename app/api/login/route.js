import { checkPassword, makeSessionCookie, passwordOn, rateLimited, readJson } from "../../../lib/auth";

export async function POST(req) {
  if (!passwordOn()) return Response.json({ ok: true });
  if (rateLimited(req, "login", 5)) return Response.json({ error: "Too many tries. Wait a minute and try again." }, { status: 429 });
  let body = {};
  try { body = await readJson(req, 2048); } catch { return Response.json({ error: "Bad request" }, { status: 400 }); }
  if (!checkPassword(body.password)) {
    await new Promise((r) => setTimeout(r, 700)); // slows down guessing
    return Response.json({ error: "Wrong password." }, { status: 401 });
  }
  return Response.json({ ok: true }, { headers: { "Set-Cookie": makeSessionCookie(), "Cache-Control": "no-store" } });
}
