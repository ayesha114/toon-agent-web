export const MODES = {
  funny: "FUNNY: everyday desi situations, relatable family/office/school/wedding humour, a clear setup, escalation and a twist punchline in the last scene. Clean, no insults to any group.",
  informative: "INFORMATIVE: one surprising, accurate fact or practical tip (health, money, tech, history, Islam-friendly general knowledge). Hook with a question, explain simply, end with a takeaway. No made-up statistics.",
  emotional: "EMOTIONAL: a short real-life story (parents, sacrifice, friendship, struggle, kindness) with a quiet build-up and a heart-touching last line. No tragedy porn, hopeful ending.",
};

export const LANGS = {
  urdu: { name: "Urdu", script: "Urdu (Nastaliq script)", veo: "Urdu" },
  english: { name: "English", script: "English", veo: "English" },
  punjabi: { name: "Punjabi", script: "Punjabi in Shahmukhi script (Pakistani Punjabi)", veo: "Punjabi" },
};

export function buildPrompt({ topic, mode, language, scenes, aspect, cast = [], narration = false }) {
  const m = MODES[mode] || MODES.funny;
  const l = LANGS[language] || LANGS.urdu;
  return `You are the head writer of a viral Pakistani short-video channel. Write ONE ${scenes}-scene short (each scene = one 8-second real-looking AI video clip, aspect ratio ${aspect}).

Content type: ${m}
Topic or idea: ${topic ? topic : "pick the single strongest idea yourself for a Pakistani audience"}
Dialogue language: ${l.script}.
${cast.length ? `Use ONLY these recurring characters, with exactly these names and looks (you may add one minor extra character if the story truly needs it):\n${cast.map((c) => `- ${c.name}: ${c.look}${c.personality ? ` | personality: ${c.personality}` : ""}`).join("\n")}\n` : "Invent fresh, memorable characters for this story (people, or talking animals if it suits the idea). Start each look with species, age and gender, then hair, clothes colour and one distinctive detail.\n"}${narration ? `Add a short narrator line ("narration") to every scene (max 12 words) in the same language, that sets up or comments on the scene.\n` : `Set "narration" to null in every scene.\n`}
Rules:
- Live-action, photorealistic, cinematic. Real Pakistani people and places (homes, streets, offices, dhabas, villages). NOT cartoon, NOT animation.
- Scene 1 must hook in the first 2 seconds.
- Max 2 short spoken lines per scene (must fit in 8 seconds, under ~18 words total).
- Define each character ONCE in "characters" with a fixed look (age, face, hair, clothes) and repeat that exact description inside every video_prompt so they stay the same.
- video_prompt is in English, 60-110 words: camera shot, setting, lighting, action, facial expression, and the exact spoken line in quotes with "speaks in ${l.veo}:". Add "photorealistic, natural lighting, shot on smartphone/cinema camera, no subtitles, no text on screen".
- "camera" is a short shot direction (e.g. "wide shot, slow push-in", "close-up on Ammi's face").
- Captions must be natural, not robotic. Hashtags mix ${l.name} and English.

Return ONLY valid JSON:
{
  "title": "",
  "hook": "",
  "characters": [{"name": "", "look": ""}],
  "scenes": [{"n": 1, "setting": "", "camera": "", "action": "", "narration": {"text": "", "roman": "", "english": ""}, "lines": [{"speaker": "", "text": "", "roman": "", "english": ""}], "video_prompt": ""}],
  "captions": {"youtube": "", "instagram": "", "tiktok": "", "facebook": ""},
  "hashtags": [""]
}`;
}
