// Shared free-first LLM chain: Gemini (if chosen) -> Groq -> OpenRouter free models -> Gemini.
export function jsonObject(text) {
  const s = text.indexOf("{"), e = text.lastIndexOf("}");
  return JSON.parse(text.slice(s, e + 1));
}

async function viaGroq(prompt, parse) {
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
  return parse(j.choices[0].message.content);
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

async function openRouterCall(model, prompt, ms, parse) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST", signal: ctl.signal,
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Toon Agent" },
    body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }], temperature: 0.9 }),
  });
  const j = await r.json().finally(() => clearTimeout(timer));
  if (!r.ok || !j.choices?.[0]?.message?.content) throw new Error(j?.error?.message || `OpenRouter error ${r.status}`);
  return parse(j.choices[0].message.content);
}

// Tries the chosen model, then whatever OpenRouter currently offers for free.
async function viaOpenRouter(prompt, parse) {
  const tried = [];
  const list = [...(process.env.OPENROUTER_MODEL ? [process.env.OPENROUTER_MODEL] : []), "openrouter/free", ...(await listFreeModels())];
  let lastErr;
  const t0 = Date.now();
  for (const m of [...new Set(list)].slice(0, 4)) {
    const left = 52000 - (Date.now() - t0);
    if (left < 8000) break;
    try { return await openRouterCall(m, prompt, Math.min(left, 30000), parse); } catch (e) { tried.push(m); lastErr = e.name === "AbortError" ? new Error(`${m} was too slow`) : e; }
  }
  throw new Error(`No free model answered (${lastErr?.message || "unknown"})`);
}

async function viaGemini(prompt, parse) {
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
  return parse(j.candidates[0].content.parts.map((p) => p.text).join(""));
}

export function llmAvailable() {
  return !!(process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY || process.env.GEMINI_API_KEY);
}

// Returns { source, data } or throws. parse() turns raw model text into data.
export async function askLLM(prompt, parse = jsonObject) {
  const useGemini = process.env.SCRIPT_PROVIDER === "gemini" && process.env.GEMINI_API_KEY;
  if (useGemini) return { source: "gemini", data: await viaGemini(prompt, parse) };
  if (process.env.GROQ_API_KEY) return { source: "groq", data: await viaGroq(prompt, parse) };
  if (process.env.OPENROUTER_API_KEY) return { source: "openrouter", data: await viaOpenRouter(prompt, parse) };
  if (process.env.GEMINI_API_KEY) return { source: "gemini", data: await viaGemini(prompt, parse) };
  throw new Error("no-llm");
}
