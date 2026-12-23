export const MODES = {
  funny: `FUNNY: make Pakistani viewers actually laugh out loud and tag a friend. Use proven desi comedy:
  * a hyper-relatable situation (Ammi's chappal, rishta aunties, load shedding, "beta doctor bano", WhatsApp family group, guests arriving, exam night, petrol prices, bargaining in the bazaar);
  * exaggeration taken to a ridiculous level, comic timing, and a character with a strong funny quirk (over-dramatic, stingy, show-off, lazy, gossip);
  * setup -> escalation -> an UNEXPECTED twist punchline in the last line that flips the situation (never an obvious or moral ending);
  * desi one-liners, taunts ("taana"), wordplay and famous desi phrases ("Hum tumhare liye kya kuch nahi karte", "Log kya kahenge", "Sharam karo") used in a fresh way;
  * every single line must be funny on its own: a joke, a taunt, an absurd reaction or a comeback. No filler, no explaining the joke.
  Clean, family-friendly, no insults to any group.`,
  informative: "INFORMATIVE: one surprising, accurate fact or practical tip (health, money, tech, history, Islam-friendly general knowledge). Hook with a question, explain simply, end with a takeaway. No made-up statistics.",
  emotional: "EMOTIONAL: a short real-life story (parents, sacrifice, friendship, struggle, kindness) with a quiet build-up and a heart-touching last line. No tragedy porn, hopeful ending.",
};

export const LANGS = {
  urdu: { name: "Urdu", script: "Urdu (Nastaliq script)", veo: "Urdu" },
  english: { name: "English", script: "English", veo: "English" },
  punjabi: { name: "Punjabi", script: "Punjabi in Shahmukhi script (Pakistani Punjabi)", veo: "Punjabi" },
};

const CAST_TYPES = {
  people: "Invent fresh, memorable characters for this story (real Pakistani people). Start each look with age and gender, then hair, clothes colour and one distinctive detail.",
  animals: "All characters are talking animals (cat, dog, panda, bear, rabbit or fox) living desi lives. Start each look with the animal, then age, gender, clothes colour and one detail.",
  produce: "All characters are talking fruits, vegetables and desi foods in the viral 'AI fruit drama' style, e.g. tamatar (tomato), aloo (potato), pyaz (onion), aam (mango), kela (banana), saib (apple), kinnow (orange), nimbu (lemon), gajar (carrot), karela (bitter gourd), baingan (eggplant), hari mirch (green chili), anda (egg), samosa, chai cup. Each has a cute face, big eyes, tiny arms and legs and a strong personality (dramatic aunty, lazy uncle, strict teacher, gossip). Start each look with the fruit/vegetable/food name in English, then gender, age and one detail. Give them desi names that play on what they are.",
};
export function buildPrompt({ topic, mode, language, scenes, aspect, cast = [], narration = false, castType = "people" }) {
  const m = MODES[mode] || MODES.funny;
  const l = LANGS[language] || LANGS.urdu;
  return `You are the head writer of a viral Pakistani short-video channel. Write ONE ${scenes}-scene short (each scene = one 8-second real-looking AI video clip, aspect ratio ${aspect}).

Content type: ${m}
Topic or idea: ${topic ? topic : "pick the single strongest idea yourself for a Pakistani audience"}
Dialogue language: ${l.script}.
${castType === "produce" && !cast.length ? "" : ""}${cast.length ? `Use ONLY these recurring characters, with exactly these names and looks (you may add one minor extra character if the story truly needs it):\n${cast.map((c) => `- ${c.name}: ${c.look}${c.personality ? ` | personality: ${c.personality}` : ""}`).join("\n")}\n` : (CAST_TYPES[castType] || CAST_TYPES.people) + "\n"}${narration ? `Add a short narrator line ("narration") to every scene (max 12 words) in the same language, that sets up or comments on the scene.\n` : `Set "narration" to null in every scene.\n`}
Rules:
${castType === "people" ? "- Live-action, photorealistic, cinematic. Real Pakistani people and places (homes, streets, offices, dhabas, villages). NOT cartoon, NOT animation." : "- High-end 3D animated look (soft cinematic lighting, expressive faces, Pakistani settings such as a desi kitchen, sabzi mandi, fridge, dining table, bazaar). Treat the silly premise dead seriously like a TV drama: big emotions, a cliffhanger or twist at the end."}
- Scene 1 must hook in the first 2 seconds.${mode === "funny" ? `
- Before answering, silently brainstorm 5 punchlines and keep the funniest, most surprising one for the final line.
- "action" must describe a visually funny moment (exaggerated reaction, slapstick, comic pose) and video_prompt must include big exaggerated comic facial expressions.` : ""}
- Max 2 short spoken lines per scene (must fit in 8 seconds, under ~18 words total).
- Define each character ONCE in "characters" with a fixed look (age, face, hair, clothes) and repeat that exact description inside every video_prompt so they stay the same.
- video_prompt is in English, 60-110 words: camera shot, setting, lighting, action, facial expression, and the exact spoken line in quotes with "speaks in ${l.veo}:". Add ${castType === "people" ? '"photorealistic, natural lighting, shot on smartphone/cinema camera, no subtitles, no text on screen"' : '"3D animated, Pixar-quality, soft cinematic lighting, vibrant colors, no subtitles, no text on screen"'}.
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
