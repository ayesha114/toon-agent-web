import { audit, checkPassword, crossSite, loginBlocked, makeSessionCookie, passwordOn, rateLimited, readJson, recordLoginFailure, recordLoginSuccess } from "../../../lib/auth";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req) {
  if (!passwordOn()) return Response.json({ ok: true }, { headers: NO_STORE });
  if (crossSite(req)) { audit("cross_site_blocked", { bucket: "login" }); return Response.json({ error: "Not allowed." }, { status: 403 }); }
  if (await rateLimited(req, "login", 5)) return Response.json({ error: "Too many tries. Wait a minute and try again." }, { status: 429, headers: NO_STORE });
  const wait = await loginBlocked(req);
  if (wait) return Response.json({ error: `Too many wrong passwords. Sign-in is locked for ${Math.ceil(wait / 60)} minutes.` }, { status: 429, headers: { ...NO_STORE, "Retry-After": String(wait) } });
  let body = {};
  try { body = await readJson(req, 2048); } catch { return Response.json({ error: "Bad request" }, { status: 400 }); }
  if (!checkPassword(body.password)) {
    await recordLoginFailure(req);
    await new Promise((r) => setTimeout(r, 600 + Math.random() * 400)); // slows down guessing, hides timing
    return Response.json({ error: "Wrong password." }, { status: 401, headers: NO_STORE });
  }
  await recordLoginSuccess(req);
  return Response.json({ ok: true }, { headers: { ...NO_STORE, "Set-Cookie": await makeSessionCookie() } });
}
