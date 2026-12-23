import { hasSession, passwordOn } from "../../../lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const authed = hasSession(req);
  // service details are only shown to a signed-in owner
  return Response.json({
    passwordRequired: passwordOn(),
    authed,
    script: process.env.SCRIPT_PROVIDER === "gemini" && process.env.GEMINI_API_KEY ? "gemini" : process.env.GROQ_API_KEY ? "groq" : process.env.OPENROUTER_API_KEY ? "openrouter" : process.env.GEMINI_API_KEY ? "gemini" : "demo",
    video: passwordOn() && !!process.env.GEMINI_API_KEY,
    images: passwordOn() && !!(process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN),
    imagesKeys: !!(process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN),
    youtubeClientId: process.env.GOOGLE_CLIENT_ID || null,
    veoModel: process.env.VEO_MODEL || "veo-3.1-generate-preview",
  });
}
