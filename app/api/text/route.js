import { checkAuth } from "../../../lib/auth";
import { askLLM, llmAvailable } from "../../../lib/llm";
import { bankImageText, bankStickers, bankIdeas } from "../../../lib/textbank";

export const maxDuration = 60;

const LANG = { urdu: "Urdu (Urdu script) with Roman Urdu", punjabi: "Punjabi (Shahmukhi script) with Roman Punjabi", english: "simple English" };
const clip = (s, n) => String(s || "").slice(0, n);

function prompts(kind, b) {
  const lang = LANG[b.language] || LANG.urdu;
  if (kind === "image")
    return `Write text for one ${b.layout === "quote" ? "quote image" : b.layout === "thumb" ? "YouTube thumbnail" : "social media image post"} for Pakistani audiences. Tone: ${b.mode}. Topic: "${clip(b.topic, 200) || "anything relatable"}". Language: ${lang}.
Headline max 8 words, punchy. Sub line max 8 words (call to action or context).
Return JSON only: {"headline":"...","roman":"roman version of headline","english":"English meaning","sub":"..."}`;
  if (kind === "stickers")
    return `Write 8 short WhatsApp sticker phrases (1-4 words each) that Pakistani people use in chats. Theme: "${clip(b.topic, 120) || "everyday chat"}". Language: ${lang}.
For each give an expression from: happy, laugh, shocked, talk, sleepy, calm.
Return JSON only: {"items":[{"text":"...","roman":"...","english":"...","expr":"happy"}]}`;
  if (kind === "ideas")
    return `You plan a daily short-video calendar for a ${b.language} cartoon channel in Pakistan. Niche: "${clip(b.niche, 200) || "desi family life"}". Mix of tones: ${(b.mix || []).join(", ") || "funny, informative, emotional"}.
${b.castType === "produce" ? "Every story stars talking fruits, vegetables and desi foods (tamatar, aloo, pyaz, aam, kela, karela, baingan, samosa, chai...) in the viral AI fruit drama style.\n" : b.castType === "animals" ? "Every story stars talking animals.\n" : ""}Give ${b.count} different video ideas, each one sentence (max 12 words), specific and relatable, no repeats.
Return JSON only: {"ideas":[{"topic":"...","mode":"funny|informative|emotional"}]}`;
  return null;
}

export async function POST(req) {
  const denied = checkAuth(req);
  if (denied) return denied;
  const b = await req.json().catch(() => ({}));
  const kind = b.kind;
  b.count = Math.min(Math.max(parseInt(b.count) || 7, 1), 30);
  const fallback = () =>
    kind === "image" ? bankImageText(b.mode, b.language) : kind === "stickers" ? { items: bankStickers(b.language) } : { ideas: bankIdeas(b.mix || [], b.count, b.castType) };
  const p = prompts(kind, b);
  if (!p) return Response.json({ error: "unknown kind" }, { status: 400 });
  if (!llmAvailable()) return Response.json({ source: "builtin", ...fallback() });
  try {
    const { source, data } = await askLLM(p);
    if (kind === "image" && !data.headline) throw new Error("empty");
    if (kind === "stickers" && !Array.isArray(data.items)) throw new Error("empty");
    if (kind === "ideas" && !Array.isArray(data.ideas)) throw new Error("empty");
    return Response.json({ source, ...data });
  } catch {
    return Response.json({ source: "builtin", ...fallback() });
  }
}
