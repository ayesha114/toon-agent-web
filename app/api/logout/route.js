import { clearSessionCookie, crossSite, hasSession, revokeAllSessions } from "../../../lib/auth";

export const dynamic = "force-dynamic";

// POST /api/logout            -> signs out this device
// POST /api/logout?all=1      -> signs out every device (owner only)
export async function POST(req) {
  if (crossSite(req)) return Response.json({ error: "Not allowed." }, { status: 403 });
  const all = new URL(req.url).searchParams.get("all") === "1";
  if (all) {
    if (!(await hasSession(req))) return Response.json({ error: "Please sign in again." }, { status: 401 });
    await revokeAllSessions();
  }
  return Response.json({ ok: true }, { headers: { "Set-Cookie": clearSessionCookie(), "Cache-Control": "no-store", "Clear-Site-Data": '"cache"' } });
}
