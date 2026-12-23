// Builds varied, professional prompts for the free AI picture engine.
import { PRODUCE } from "./produce";

export const STYLES = {
  "3d": { label: "3D cartoon", text: "3D animated character render, Pixar-quality, expressive face, soft cinematic studio lighting, vibrant colors, shallow depth of field, highly detailed" },
  real: { label: "Realistic", text: "photorealistic photograph, shot on a full-frame DSLR, 50mm lens, natural light, true-to-life skin and textures, high detail" },
  illustration: { label: "Illustration", text: "modern flat vector illustration, clean shapes, soft gradients, editorial poster style" },
  clay: { label: "Clay", text: "claymation style, handmade clay figures, soft tabletop lighting, tactile textures" },
};

export const SCENES = [
  "a cosy Pakistani home kitchen with steel pots and a gas stove",
  "a busy sabzi mandi stall with baskets of fresh vegetables",
  "a dastarkhwan dinner spread on a family table",
  "inside an open fridge with soft cool light",
  "a colourful Lahore street with rickshaws, golden hour",
  "a school classroom with a green chalkboard",
  "a rooftop at sunset with kites in the sky",
  "a rainy window with chai on the sill",
  "a modern office desk with a laptop",
  "a night bazaar with warm string lights",
  "a village courtyard with a charpai and a buffalo",
  "a plain soft pastel studio background",
];

export const SUBJECT_IDEAS = {
  produce: Object.values(PRODUCE).map((p) => `a ${p.label.toLowerCase()} character (${p.ur})`),
  things: ["a talking chai cup", "a dramatic pressure cooker", "a tired ceiling fan", "a proud rickshaw", "a gossiping mobile phone", "a grumpy gas cylinder", "a sleepy alarm clock", "a nervous school bag", "a TV remote hiding under the sofa", "a lunch box with a big smile"],
  people: ["a Pakistani mother in a dupatta", "a Pakistani father with a moustache and glasses", "a university student with a backpack", "a grandmother with white hair", "a street food vendor", "a young doctor in a white coat", "a cricket-loving boy", "a girl reading a book"],
  animals: ["a cat in a tiny kameez", "a panda cooking biryani", "a goat on Eid", "a parrot on a balcony", "a dog in a cricket helmet"],
};

const MOODS = ["dramatic", "laughing", "shocked", "proud", "sleepy", "worried", "excited", "crying happy tears"];
export const MOOD_WORDS = {
  laugh: "laughing out loud, eyes squeezed shut, mouth wide open",
  shocked: "shocked, jaw dropped, eyes wide open, eyebrows raised",
  angry: "angry, frowning, eyebrows pulled down, red cheeks",
  sad: "sad, teary eyes, downturned mouth",
  love: "in love, blushing, dreamy smile, little hearts around",
  worried: "nervous and worried, sweat drop, biting lip",
  sleepy: "sleepy, half-closed eyes, yawning",
  happy: "big happy smile, bright eyes",
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// layout tells the model where to leave space for text
export function buildImagePrompt({ subject, style = "3d", scene = "auto", mood = "", layout = "post", sticker = false, action = "" }) {
  const st = STYLES[style] || STYLES["3d"];
  const isThing = /\b(cup|cooker|fan|rickshaw|phone|cylinder|clock|bag|remote|box|tomato|potato|onion|mango|banana|apple|orange|lemon|carrot|gourd|karela|eggplant|chili|egg|samosa|chai)\b/i.test(subject);
  const charHint = isThing && style !== "real" ? "as a cute anthropomorphic character with a face, big expressive eyes, tiny arms and legs" : "";
  const where = sticker ? "isolated on a plain pure white background, full body, centered, no shadow" : `in ${scene === "auto" ? pick(SCENES) : scene}`;
  const comp = sticker ? "sticker-style character, bold clean silhouette"
    : layout === "thumb" ? "wide composition, subject on the right third, clear empty space on the left for a title"
    : layout === "banner" ? "subject in the lower two-thirds, clean empty area at the top"
    : layout === "quote" ? "calm composition with soft blurred background and negative space"
    : "subject in the upper-middle, clean darker area at the bottom for a headline";
  const feel = MOOD_WORDS[mood] || mood || pick(MOODS) + " expression";
  const fun = ["sad", "love"].includes(mood) ? "touching cinematic moment, emotional storytelling" : style === "real" ? "candid funny moment" : "funny comedic scene, exaggerated cartoon proportions, over-the-top expression and pose, playful";
  return [`${subject}${charHint ? ", " + charHint : ""}`, action, feel, fun, where, comp, st.text, "no text, no letters, no logo, no watermark"].filter(Boolean).join(", ");
}

export function photoToCartoonPrompt(style = "3d") {
  const st = STYLES[style] || STYLES["3d"];
  return `Recreate the person or subject from image 0 in this style: ${st.text}. Keep the same face shape, hairstyle, clothes, colours and pose so it is clearly the same subject. Pakistani setting. no text, no watermark`;
}
