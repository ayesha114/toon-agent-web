import { checkAuth, readJson } from "../../../lib/auth";
import { buildPrompt } from "../../../lib/prompt";
import { demoScript } from "../../../lib/demo";
import { askLLM, llmAvailable } from "../../../lib/llm";

export const maxDuration = 60;

function parseJSON(text) {
  const s = text.indexOf("{"), e = text.lastIndexOf("}");
  const j = JSON.parse(text.slice(s, e + 1));
  if (!Array.isArray(j.scenes) || !j.scenes.length) throw new Error("AI returned an incomplete story");
  j.characters = Array.isArray(j.characters) ? j.characters : [];
  j.scenes = j.scenes.map((sc, i) => ({ ...sc, n: i + 1, lines: Array.isArray(sc.lines) ? sc.lines.filter((l) => l && l.text) : [], video_prompt: sc.video_prompt || "" }));
  for (const sc of j.scenes) for (const l of sc.lines) if (!j.characters.some((c) => c.name === l.speaker)) j.characters.push({ name: l.speaker, look: "" });
  j.captions = j.captions || {};
  j.hashtags = Array.isArray(j.hashtags) ? j.hashtags : [];
  return j;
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
  const denied = await checkAuth(req, { bucket: "script" });
  if (denied) return denied;
  let body;
  try { body = await readJson(req, 32 * 1024); } catch { return Response.json({ error: "bad request" }, { status: 400 }); }
  const opts = {
    topic: (body.topic || "").slice(0, 500),
    mode: body.mode || "funny",
    language: body.language || "urdu",
    scenes: Math.min(Math.max(parseInt(body.scenes) || 3, 2), 8),
    aspect: ["16:9", "1:1"].includes(body.aspect) ? body.aspect : "9:16",
    narration: !!body.narration,
    castType: ["people", "animals", "produce"].includes(body.castType) ? body.castType : "people",
    cast: Array.isArray(body.cast)
      ? body.cast.slice(0, 5).map((c) => ({ name: String(c.name || "").slice(0, 40), look: String(c.look || "").slice(0, 300), personality: String(c.personality || "").slice(0, 150) })).filter((c) => c.name)
      : [],
  };
  const prompt = buildPrompt(opts);
  try {
    if (llmAvailable()) {
      const { source, data } = await askLLM(prompt, parseJSON);
      return Response.json({ source, script: data });
    }
    return Response.json({ source: "demo", script: castDemo(demoScript(opts), opts.cast) });
  } catch (e) {
    console.error("[script]", String(e.message || e).slice(0, 300));
    return Response.json({ error: "The story writer is busy right now. Please press Generate again in a moment." }, { status: 503 });
  }
}
