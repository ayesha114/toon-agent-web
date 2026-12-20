// Client side: pick a voice for each character, fetch speech, decode it and
// build a loudness envelope used to move the cartoon mouths.

const FEMALE = /\b(woman|mother|ammi|amma|girl|daughter|aunty|aunt|nani|dadi|wife|hijab|dupatta|sister|female|lady|beti|baji|doctor sana|she)\b/i;
const CHILD = /\b(baby|child|kid|toddler|little|[3-9][- ]year|bacha|bachi|munna|munni)\b/i;
const OLD = /\b(old|grand|nana|nani|dada|dadi|grey beard|white beard|elderly|[6-9]\d)\b/i;

export function traits(name = "", look = "") {
  const s = `${name} ${look}`;
  const female = FEMALE.test(s);
  const child = CHILD.test(s);
  const old = OLD.test(s);
  return { female, child, old, beard: /beard/i.test(look), glasses: /glasses|specs|chashma/i.test(look), hijab: /hijab|dupatta|scarf|headscarf/i.test(look) && female };
}

function voiceFor(language, t, index) {
  if (language === "english") {
    const v = t.female ? ["en-IN-NeerjaNeural", "en-US-JennyNeural"] : ["en-IN-PrabhatNeural", "en-US-GuyNeural"];
    return v[index % 2];
  }
  // Urdu voices also read Punjabi written in Shahmukhi script
  return t.female ? "ur-PK-UzmaNeural" : "ur-PK-AsadNeural";
}

export function sceneItems(sc) {
  const out = [];
  if (sc?.narration?.text) out.push({ ...sc.narration, speaker: "Narrator", narr: true });
  return out.concat(sc?.lines || []);
}

export const NARRATORS = {
  male: { urdu: "ur-PK-AsadNeural", english: "en-IN-PrabhatNeural" },
  female: { urdu: "ur-PK-UzmaNeural", english: "en-IN-NeerjaNeural" },
};

// profile (from Character Studio) wins over guesses from the look text
export function profileTraits(p) {
  return { female: p.gender === "female", child: p.age === "child", old: p.age === "elder", beard: !!p.beard, glasses: !!p.glasses, hijab: !!p.hijab && p.gender === "female" };
}

export function castVoices(script, language, profiles = {}, narrator = "male") {
  const cast = {};
  let i = 0;
  for (const c of script.characters || []) {
    const prof = profiles[c.name];
    const t = prof ? profileTraits(prof) : traits(c.name, c.look);
    const voice = prof?.voice && prof.voice !== "auto" ? (language === "english" ? (t.female ? "en-IN-NeerjaNeural" : "en-IN-PrabhatNeural") : prof.voice) : voiceFor(language, t, i);
    cast[c.name] = { ...t, voice, pitch: t.child ? "+30%" : t.old ? "-8%" : "+0%", rate: t.old ? "-8%" : t.child ? "+5%" : "+0%", index: i++, profile: prof || null };
  }
  const nv = NARRATORS[narrator] || NARRATORS.male;
  cast.Narrator = { voice: language === "english" ? nv.english : nv.urdu, pitch: "+0%", rate: "-5%" };
  return cast;
}

function envelope(buffer, fps = 30) {
  const data = buffer.getChannelData(0);
  const step = Math.floor(buffer.sampleRate / fps);
  const out = [];
  let max = 0.0001;
  for (let i = 0; i < data.length; i += step) {
    let sum = 0;
    const end = Math.min(i + step, data.length);
    for (let k = i; k < end; k++) sum += data[k] * data[k];
    const v = Math.sqrt(sum / (end - i));
    out.push(v);
    if (v > max) max = v;
  }
  return out.map((v) => Math.min(1, v / (max * 0.7)));
}

const cache = new Map();

// returns [{lineKey, buffer, env, dur}] in script order, or throws
export async function prepareVoices(script, language, headers, onProgress, profiles = {}, narrator = "male") {
  const cast = castVoices(script, language, profiles, narrator);
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const lines = (script.scenes || []).flatMap(sceneItems);
  const out = [];
  let failed = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const who = cast[l.speaker] || { voice: language === "english" ? "en-IN-PrabhatNeural" : "ur-PK-AsadNeural", pitch: "+0%", rate: "+0%" };
    const text = l.text || l.roman || "";
    const key = `${who.voice}|${who.pitch}|${text}`;
    try {
      let ab = cache.get(key);
      if (!ab) {
        const r = await fetch("/api/tts", { method: "POST", headers, body: JSON.stringify({ text, voice: who.voice, pitch: who.pitch, rate: who.rate }) });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `voice ${r.status}`);
        ab = await r.arrayBuffer();
        cache.set(key, ab);
      }
      const buffer = await ac.decodeAudioData(ab.slice(0));
      out.push({ buffer, env: envelope(buffer), dur: buffer.duration });
    } catch (e) {
      failed++;
      out.push(null);
      if (failed === 1 && i === 0) { ac.close(); throw e; }
    }
    onProgress?.((i + 1) / lines.length);
  }
  ac.close();
  return { voices: out, cast };
}
