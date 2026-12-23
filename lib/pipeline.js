// One full agent run without the UI: idea -> script -> voices -> recorded video.
import { buildPlan, loadFonts, recordVideo } from "./animatic";
import { prepareVoices } from "./voices";
import { characterFromLook } from "./chargen";

export async function writeScript({ topic, mode, language, scenes, aspect, narration, cast, headers, castType = "people" }) {
  const r = await fetch("/api/script", {
    method: "POST", headers,
    body: JSON.stringify({ topic, mode, language, scenes, aspect, narration, castType, cast: cast.map((c) => ({ name: c.name, look: c.look, personality: c.personality })) }),
  });
  const raw = await r.text();
  let j;
  try { j = JSON.parse(raw); } catch { throw new Error("The story AI took too long. Try again."); }
  if (!r.ok) throw new Error(j.error || "Script failed");
  const s = j.script;
  s.__id = Date.now() + Math.floor(Math.random() * 1000);
  if (cast.length) s.profiles = Object.fromEntries(cast.map((c) => [c.name, c.profile]));
  else {
    const seed = Date.now();
    s.profiles = Object.fromEntries((s.characters || []).map((c, i) => [c.name, characterFromLook(c.name, c.look, seed + i * 101)]));
    s.autoCast = true;
  }
  return { script: s, source: j.source };
}

export async function renderVideo(script, { mode, language, aspect, handle, narrator, headers, canvas, onStage }) {
  onStage?.("voices", 0);
  let data = null;
  try { data = await prepareVoices(script, language, headers, (p) => onStage?.("voices", p), script.profiles || {}, narrator); } catch { data = null; }
  const plan = buildPlan(script, { mode, language, aspect, handle, style: "cartoon", voices: data?.voices, cast: data?.cast });
  await loadFonts();
  canvas.width = plan.W; canvas.height = plan.H;
  const { blob, ext } = await recordVideo(canvas, plan, (p) => onStage?.("render", p));
  return { blob, ext, voiced: !!data };
}
