import { PRODUCE } from "./produce";
// Free character generator: turns a text description into cartoon character
// settings, then makes variations. (Later, an image API can use the same
// description + chosen settings to make a reference image.)

const SPECIES = [
  ["panda", /panda/], ["cat", /\b(cat|kitten|billi|billa)\b/], ["dog", /\b(dog|puppy|kutta|pup)\b/],
  ["rabbit", /\b(rabbit|bunny|khargosh)\b/], ["bear", /\b(bear|teddy|bhalu)\b/], ["fox", /\b(fox|lomri)\b/],
];
// fruits, vegetables and objects come first so "chai cup" isn't read as a person
const PRODUCE_SPECIES = Object.entries(PRODUCE).map(([k, v]) => [k, v.re]);
const FUR = { cat: ["#e8a25c", "#8d9196", "#2b2b2e", "#f3efe6"], dog: ["#c98d62", "#e8c79a", "#8a5a3c", "#f3efe6"], panda: ["#f7f5ef"], rabbit: ["#f3efe6", "#d8c3a0", "#9a9aa0"], bear: ["#8a5a3c", "#a8724a", "#6b4a33"], fox: ["#e0884a", "#d27236"] };
const COLORS = { green: "#5f9e6e", blue: "#4f7cb3", navy: "#2f4468", red: "#c0504d", maroon: "#7a2f3a", grey: "#8d9196", gray: "#8d9196", white: "#ecebe6", black: "#2b2b2e", brown: "#8a5a3c", pink: "#e08fa8", yellow: "#e6c25a", purple: "#7d5ba6", teal: "#3f9a96", orange: "#e0884a" };
const OUTFITS = ["#5f9e6e", "#9cc79a", "#4f7cb3", "#2f4468", "#c0504d", "#7a2f3a", "#8d9196", "#ecebe6", "#8a5a3c", "#e08fa8", "#e6c25a", "#7d5ba6", "#3f9a96"];
const SKINS = ["#f0c39c", "#e8b48a", "#d9a074", "#c98d62", "#a8724a"];
const HAIRC = ["#1f1a17", "#3b2a20", "#6b4a33", "#a0522d", "#cfcfcf"];
const MALE_HAIR = ["short", "side", "spiky", "curly"];
const FEMALE_HAIR = ["long", "bun", "curly", "long"];
const FACES = ["round", "oval", "square"];
const EYES = ["round", "big", "happy", "sleepy"];

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

export function parseDescription(text) {
  const d = String(text || "").toLowerCase();
  const species = (PRODUCE_SPECIES.find(([, re]) => re.test(d)) || SPECIES.find(([, re]) => re.test(d)) || ["human"])[0];
  const female = /\b(girl|woman|lady|mother|ammi|grandmother|nani|dadi|aunty|female|she|her|queen|princess|baji|sister|daughter)\b/.test(d);
  const child = /\b(child|kid|little|baby|boy|girl|toddler|young)\b/.test(d) && !/\b(young (man|woman))\b/.test(d);
  const elder = /\b(old|grand|nana|nani|dada|dadi|elder|aged|senior)\b/.test(d);
  const colorWord = Object.keys(COLORS).find((c) => d.includes(c));
  return {
    species, gender: female ? "female" : "male", age: elder ? "elder" : child ? "child" : "adult",
    outfit: colorWord ? COLORS[colorWord] : null,
    hijab: /\b(hijab|dupatta|scarf|burqa)\b/.test(d), beard: /\bbeard\b/.test(d) || (elder && !female && species === "human"),
    glasses: /\b(glasses|specs|chashma|nerd|professor|teacher)\b/.test(d), mustache: /\b(mustache|moustache|moonch)\b/.test(d),
    clothes: species === "human" || !!PRODUCE[species] || /\b(shirt|dress|kameez|suit|jacket|wearing|outfit|uniform|mascot)\b/.test(d),
    eyes: /\b(cute|kawaii|baby)\b/.test(d) ? "big" : /\b(lazy|sleepy|tired)\b/.test(d) ? "sleepy" : /\b(happy|cheerful|funny|smiling)\b/.test(d) ? "happy" : null,
    smile: /\b(funny|happy|cheerful|smiling)\b/.test(d) ? "big" : "small",
    bald: /\bbald\b/.test(d),
    hairColor: /\b(black hair|black-haired)\b/.test(d) ? "#1f1a17" : /\bbrown hair\b/.test(d) ? "#6b4a33" : /\b(red|ginger) hair\b/.test(d) ? "#a0522d" : /\b(grey|gray|white) hair\b/.test(d) ? "#cfcfcf" : null,
    hairStyle: /\bspiky\b/.test(d) ? "spiky" : /\bcurly\b/.test(d) ? "curly" : /\bbun\b/.test(d) ? "bun" : /\blong hair\b/.test(d) ? "long" : /\bshort( black| brown)? hair\b/.test(d) ? "short" : null,
    scarf: /white (dupatta|scarf|hijab)/.test(d) ? "#f3f1ea" : /black (dupatta|scarf|hijab|burqa)/.test(d) ? "#2b2b2e" : /pink (dupatta|scarf|hijab)/.test(d) ? "#d07a8c" : /blue (dupatta|scarf|hijab)/.test(d) ? "#4f7cb3" : null,
  };
}

export function nameFor(base, r) {
  const n = {
    human: { male: { child: ["Bilal", "Ahmed", "Zain", "Hamza"], adult: ["Ali", "Usman", "Faraz", "Kashif"], elder: ["Nana Jaan", "Dada Abbu", "Chacha Rafiq", "Baba Ji"] },
             female: { child: ["Sara", "Aiza", "Hania", "Zoya"], adult: ["Ammi", "Saima", "Nida", "Bushra"], elder: ["Nani Amma", "Dadi Jaan", "Khala Bi", "Amma Ji"] } },
  };
  if (PRODUCE[base.species]) return pick(r, PRODUCE[base.species].names);
  if (base.species !== "human") return pick(r, { cat: ["Billo", "Mano", "Whiskers", "Choo Choo"], dog: ["Moti", "Sheru", "Tommy", "Bruno"], panda: ["Pandu", "Bao", "Mochi", "Bubbles"], rabbit: ["Gajar", "Bunny", "Fluffy", "Kiki"], bear: ["Bhalu", "Teddy", "Honey", "Bozo"], fox: ["Lomri", "Chalak", "Foxy", "Rusty"] }[base.species]);
  return pick(r, n.human[base.gender][base.age]);
}

export function generateVariations(description, count = 4, seed = Date.now()) {
  const base = parseDescription(description);
  const out = [];
  const used = new Set();
  for (let i = 0; i < count; i++) {
    const r = rng(seed + i * 7919);
    let nm = nameFor(base, r);
    for (let k = 0; k < 8 && used.has(nm); k++) nm = nameFor(base, r);
    used.add(nm);
    const human = base.species === "human";
    const v = {
      id: "", name: nm, description,
      species: base.species, gender: base.gender, age: base.age,
      skin: human ? pick(r, SKINS) : PRODUCE[base.species] ? PRODUCE[base.species].color : (FUR[base.species][i % FUR[base.species].length]),
      outfit: base.outfit && i === 0 ? base.outfit : pick(r, OUTFITS),
      clothes: base.clothes,
      hijab: (human || !!PRODUCE[base.species]) && base.gender === "female" && (base.hijab || (human && base.age !== "child" && r() < 0.35)),
      scarf: base.scarf && i === 0 ? base.scarf : pick(r, ["#f3f1ea", "#d07a8c", "#4f7cb3", "#9cc79a", "#2b2b2e"]),
      // option 1 follows the description exactly; options 2-4 add random extras
      beard: human && base.gender === "male" && base.age !== "child" && (base.beard || (i > 0 && r() < 0.25)),
      mustache: (human || !!PRODUCE[base.species]) && base.gender === "male" && base.age !== "child" && (base.mustache || (i > 0 && r() < (human ? 0.2 : 0.35))),
      glasses: base.glasses || (i > 0 && r() < 0.15),
      hairStyle: human ? (base.bald ? "bald" : base.hairStyle && i === 0 ? base.hairStyle : pick(r, base.gender === "female" ? FEMALE_HAIR : MALE_HAIR)) : null,
      hairColor: human ? (base.age === "elder" ? "#cfcfcf" : base.hairColor && i === 0 ? base.hairColor : i === 0 ? "#1f1a17" : pick(r, HAIRC.slice(0, 4))) : null,
      face: pick(r, FACES), eyes: base.eyes && i < 2 ? base.eyes : pick(r, EYES), smile: base.smile,
      personality: "", voice: "auto", style: "2D cartoon", refImage: null,
    };
    out.push(v);
  }
  return out;
}

// one character from a script's "look" text (used to auto-cast new stories)
export function characterFromLook(name, look, seed) {
  const v = generateVariations(`${name} ${look}`, 1, seed)[0];
  return { ...v, name, description: look };
}
