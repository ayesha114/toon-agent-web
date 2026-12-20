import { checkAuth } from "../../../lib/auth";
import { buildPrompt } from "../../../lib/prompt";
import { demoScript } from "../../../lib/demo";

export const maxDuration = 60;

function parseJSON(text) {
  const s = text.indexOf("{"), e = text.lastIndexOf("}");
  return JSON.parse(text.slice(s, e + 1));
}

async function viaGroq(prompt) {
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.9,
      response_format: { type: "json_object" },
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.message || `Groq error ${r.status}`);
  return parseJSON(j.choices[0].message.content);
}

async function viaGemini(prompt) {
  const model = process.env.GEMINI_SCRIPT_MODEL || "gemini-2.5-flash";
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.9 },
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.message || `Gemini error ${r.status}`);
  return parseJSON(j.candidates[0].content.parts.map((p) => p.text).join(""));
}

export async function POST(req) {
  const denied = checkAuth(req);
  if (denied) return denied;
  const body = await req.json();
  const opts = {
    topic: (body.topic || "").slice(0, 500),
    mode: body.mode || "funny",
    language: body.language || "urdu",
    scenes: Math.min(Math.max(parseInt(body.scenes) || 3, 2), 8),
    aspect: body.aspect === "16:9" ? "16:9" : "9:16",
  };
  const prompt = buildPrompt(opts);
  const useGemini = process.env.SCRIPT_PROVIDER === "gemini" && process.env.GEMINI_API_KEY;
  try {
    if (useGemini) return Response.json({ source: "gemini", script: await viaGemini(prompt) });
    if (process.env.GROQ_API_KEY) return Response.json({ source: "groq", script: await viaGroq(prompt) });
    return Response.json({ source: "demo", script: demoScript(opts) });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
