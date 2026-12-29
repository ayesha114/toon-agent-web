import { hasSession, passwordOn, sharedStore, weakPassword } from "../../../lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const authed = await hasSession(req);
  const owner = authed || !passwordOn();
  const cf = !!(process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN);
  const base = { passwordRequired: passwordOn(), authed };
  // visitors who are not signed in learn nothing about which services are connected
  if (passwordOn() && !authed) return Response.json(base, { headers: { "Cache-Control": "no-store" } });
  return Response.json({
    ...base,
    script: process.env.GEMINI_API_KEY ? "gemini" : process.env.GROQ_API_KEY ? "groq" : cf ? "cloudflare" : process.env.OPENROUTER_API_KEY ? "openrouter" : "demo",
    video: passwordOn() && !!process.env.GEMINI_API_KEY,
    images: passwordOn() && cf,
    imagesKeys: cf,
    youtubeClientId: process.env.GOOGLE_CLIENT_ID || null,
    veoModel: process.env.VEO_MODEL || "veo-3.1-generate-preview",
    security: owner ? { weakPassword: weakPassword(), sharedStore: sharedStore(), sessionSecret: !!process.env.SESSION_SECRET } : undefined,
  }, { headers: { "Cache-Control": "no-store" } });
}
