// Shared free-first LLM chain: Gemini (if chosen) -> Groq -> Cloudflare Workers AI -> OpenRouter free models -> Gemini.
// If one provider fails or is slow, the next one is tried.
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

// Cloudflare Workers AI: free daily allowance, same keys as AI pictures, fast and reliable.
async function viaCloudflare(prompt, parse, ms = 45000) {
  const model = process.env.CF_TEXT_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${String(process.env.CF_ACCOUNT_ID || "").trim()}/ai/run/${model}`, {
      method: "POST", signal: ctl.signal,
      headers: { Authorization: `Bearer ${String(process.env.CF_API_TOKEN || "").trim()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [{ role: "system", content: "Reply with one valid JSON object only, no other text." }, { role: "user", content: prompt }], max_tokens: 4096, temperature: 0.9 }),
    });
    const j = await r.json();
    if (!r.ok || !j.success) throw new Error(j?.errors?.[0]?.message || `Cloudflare error ${r.status}`);
    const out = j.result?.response;
    return parse(typeof out === "string" ? out : JSON.stringify(out));
  } finally { clearTimeout(timer); }
}

async function viaGemini(prompt, parse) {
  const model = process.env.GEMINI_SCRIPT_MODEL || "gemini-2.5-flash";
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": String(process.env.GEMINI_API_KEY || "").trim(), "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.9 },
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.message || `Gemini error ${r.status}`);
  return parse(j.candidates[0].content.parts.map((p) => p.text).join(""));
}

const cfOn = () => !!(process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN);

export function llmAvailable() {
  return !!(process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY || process.env.GEMINI_API_KEY || cfOn());
}

// Returns { source, data } or throws. parse() turns raw model text into data.
export async function askLLM(prompt, parse = jsonObject) {
  const chain = [];
  // Gemini writes the best Urdu/Punjabi humour and its text model is free, so it goes first when a key is set.
  if (process.env.GEMINI_API_KEY && process.env.SCRIPT_PROVIDER !== "groq") chain.push(["gemini", viaGemini]);
  if (process.env.GROQ_API_KEY) chain.push(["groq", viaGroq]);
  if (cfOn()) chain.push(["cloudflare", viaCloudflare]);
  if (process.env.OPENROUTER_API_KEY) chain.push(["openrouter", viaOpenRouter]);
  if (process.env.GEMINI_API_KEY && !chain.some(([n]) => n === "gemini")) chain.push(["gemini", viaGemini]);
  if (!chain.length) throw new Error("no-llm");
  let last;
  for (const [name, fn] of chain) {
    try { return { source: name, data: await fn(prompt, parse) }; }
    catch (e) { last = e; console.error(`[llm] ${name} failed:`, String(e.message || e).slice(0, 200)); }
  }
  throw last || new Error("no-llm");
}
