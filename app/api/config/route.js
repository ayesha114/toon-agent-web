export async function GET() {
  return Response.json({
    passwordRequired: !!process.env.APP_PASSWORD,
    script: process.env.SCRIPT_PROVIDER === "gemini" && process.env.GEMINI_API_KEY ? "gemini" : process.env.GROQ_API_KEY ? "groq" : process.env.OPENROUTER_API_KEY ? "openrouter" : process.env.GEMINI_API_KEY ? "gemini" : "demo",
    video: !!process.env.GEMINI_API_KEY,
    images: !!(process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN),
    youtubeClientId: process.env.GOOGLE_CLIENT_ID || null,
    veoModel: process.env.VEO_MODEL || "veo-3.1-generate-preview",
  });
}
