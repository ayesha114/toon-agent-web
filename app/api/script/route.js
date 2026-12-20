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

let freeModels = null;
async function listFreeModels() {
  if (freeModels) return freeModels;
  try {
    const r = await fetch("https://openrouter.ai/api/v1/models");
    const j = await r.json();
    const ids = (j.data || []).filter((m) => m.id.endsWith(":free") || (m.pricing && Number(m.pricing.prompt) === 0 && Number(m.pricing.completion) === 0)).map((m) => m.id);
    const rank = (id) => ["llama-3.3-70b", "gpt-oss-120b", "deepseek", "qwen3", "gemma-3-27b", "mistral", "llama"].findIndex((k) => id.includes(k));
    freeModels = ids.sort((x, y) => (rank(x) < 0 ? 99 : rank(x)) - (rank(y) < 0 ? 99 : rank(y)));
  } catch { freeModels = []; }
  return freeModels;
}

async function openRouterCall(model, prompt) {
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Toon Agent" },
    body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }], temperature: 0.9 }),
  });
  const j = await r.json();
  if (!r.ok || !j.choices?.[0]?.message?.content) throw new Error(j?.error?.message || `OpenRouter error ${r.status}`);
  return parseJSON(j.choices[0].message.content);
}

// Tries the chosen model, then whatever OpenRouter currently offers for free.
async function viaOpenRouter(prompt) {
  const tried = [];
  const list = [...(process.env.OPENROUTER_MODEL ? [process.env.OPENROUTER_MODEL] : []), "openrouter/free", ...(await listFreeModels())];
  let lastErr;
  for (const m of [...new Set(list)].slice(0, 6)) {
    try { return await openRouterCall(m, prompt); } catch (e) { tried.push(m); lastErr = e; }
  }
  throw new Error(`No free model answered (${lastErr?.message || "unknown"})`);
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

// In demo mode, swap the sample characters for the user's saved ones (in order)
function castDemo(s, cast) {
  if (!cast.length) return s;
  const map = {};
  s.characters = s.characters.map((c, i) => {
    const n = cast[i];
    if (!n) return c;
    map[c.name] = n.name;
    return { name: n.name, look: n.look };
  });
  const sw = (str) => Object.entries(map).reduce((acc, [a, b]) => acc.split(a).join(b), String(str || ""));
  s.hook = sw(s.hook);
  s.scenes = s.scenes.map((sc) => ({
    ...sc,
    action: sw(sc.action),
    video_prompt: sw(sc.video_prompt),
    lines: sc.lines.map((l) => ({ ...l, speaker: map[l.speaker] || l.speaker, roman: sw(l.roman), english: sw(l.english) })),
    narration: sc.narration ? { ...sc.narration, roman: sw(sc.narration.roman), english: sw(sc.narration.english) } : sc.narration,
  }));
  return s;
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
    aspect: ["16:9", "1:1"].includes(body.aspect) ? body.aspect : "9:16",
    narration: !!body.narration,
    cast: Array.isArray(body.cast)
      ? body.cast.slice(0, 5).map((c) => ({ name: String(c.name || "").slice(0, 40), look: String(c.look || "").slice(0, 300), personality: String(c.personality || "").slice(0, 150) })).filter((c) => c.name)
      : [],
  };
  const prompt = buildPrompt(opts);
  const useGemini = process.env.SCRIPT_PROVIDER === "gemini" && process.env.GEMINI_API_KEY;
  try {
    if (useGemini) return Response.json({ source: "gemini", script: await viaGemini(prompt) });
    if (process.env.GROQ_API_KEY) return Response.json({ source: "groq", script: await viaGroq(prompt) });
    if (process.env.OPENROUTER_API_KEY) return Response.json({ source: "openrouter", script: await viaOpenRouter(prompt) });
    if (process.env.GEMINI_API_KEY) return Response.json({ source: "gemini", script: await viaGemini(prompt) });
    return Response.json({ source: "demo", script: castDemo(demoScript(opts), opts.cast) });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
