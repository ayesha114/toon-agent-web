// Reads the feeling of a caption and draws clear cartoon emotion cues.

const RULES = [
  ["laugh", /(haha|hehe|lol|lmao|😂|🤣|ہاہا|ہاہاہا|hasi|hansi|mazaa|funny|joke|laugh)/i],
  ["angry", /(angry|ghussa|gussa|غصہ|bas kar|بس کر|chup|چپ|nikal|نکل|how dare|stop it|😡|🤬|hatto|ہٹو|kya bakwas|بکواس)/i],
  ["sad", /(sad|cry|ro raha|ro rahi|رو |udaas|اداس|miss you|yaad|یاد|dukh|دکھ|alone|akela|tanha|😢|😭|broken|heart ?break)/i],
  ["love", /(love|pyar|pyaar|محبت|پیار|jaan|جان|❤|😍|cute|dil|دل |shukriya|thank|jazak|جزاک|mubarak|مبارک)/i],
  ["sleepy", /(sleep|so raha|so rahi|سو رہا|سو رہی|neend|نیند|tired|thak|تھک|good ?night|shab bakhair|😴|zzz)/i],
  ["shocked", /(\?\?|!\?|kya\?|کیا\?|کیا؟|what\?|seriously|omg|wow|hain\?|ہیں|sach|سچ|really|😱|😲|price|qeemat|قیمت|teen sau|300)/i],
  ["worried", /(worried|pareshan|پریشان|tension|exam|result|darr|ڈر|fear|scared|uh oh|oh no)/i],
  ["happy", /(happy|khush|خوش|yay|great|good|acha|اچھا|wah|واہ|eid|عید|chai|چائے|😊|😀)/i],
];

export function moodFromText(...texts) {
  const s = texts.filter(Boolean).join(" ");
  for (const [m, re] of RULES) if (re.test(s)) return m;
  return null;
}

// expression presets the drawers understand: eyes / smile / mouth openness / mood cue
export const MOODS = {
  happy: { label: "Happy", eyes: "happy", smile: "big", mouth: 0.3 },
  laugh: { label: "Laughing", eyes: "happy", smile: "big", mouth: 1, mood: "laugh" },
  shocked: { label: "Shocked", eyes: "big", smile: "small", mouth: 1, mood: "shocked" },
  angry: { label: "Angry", eyes: "round", smile: "small", mouth: 0.35, mood: "angry" },
  sad: { label: "Sad", eyes: "round", smile: "small", mouth: 0, mood: "sad" },
  love: { label: "In love", eyes: "round", smile: "big", mouth: 0.2, mood: "love" },
  worried: { label: "Worried", eyes: "big", smile: "small", mouth: 0.15, mood: "worried" },
  sleepy: { label: "Sleepy", eyes: "sleepy", smile: "small", mouth: 0, mood: "sleepy" },
  talk: { label: "Talking", mouth: 0.6 },
  calm: { label: "Calm", mouth: 0 },
};

function heart(ctx, x, y, r, color = "#ef3b5d") {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.3, x, y - r * 0.45);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.2, x, y + r * 0.9);
  ctx.fill();
}

// Eyes replacement for "love"; returns true when it drew the eyes.
export function moodEyes(ctx, mood, ex1, ex2, ey, r) {
  if (mood !== "love") return false;
  heart(ctx, ex1, ey, r); heart(ctx, ex2, ey, r);
  return true;
}

// Eyebrows for strong feelings (drawn instead of the normal ones).
export function moodBrows(ctx, mood, cx, ey, gap, r, color = "#2a1e18") {
  if (!["angry", "sad", "worried", "shocked"].includes(mood)) return false;
  ctx.save();
  ctx.strokeStyle = color; ctx.lineCap = "round"; ctx.lineWidth = r * 0.38;
  for (const d of [-1, 1]) {
    const x = cx + d * gap, y = ey - r * 1.55;
    ctx.beginPath();
    if (mood === "angry") { ctx.moveTo(x + d * r * 0.9, y - r * 0.35); ctx.lineTo(x - d * r * 0.8, y + r * 0.35); }
    else if (mood === "shocked") { ctx.arc(x, y + r * 0.1, r * 0.9, 1.15 * Math.PI, 1.85 * Math.PI); }
    else { ctx.moveTo(x + d * r * 0.9, y + r * 0.3); ctx.lineTo(x - d * r * 0.8, y - r * 0.35); }
    ctx.stroke();
  }
  ctx.restore();
  return true;
}

// Mouth for feelings the normal mouth can't show; returns true when drawn.
export function moodMouth(ctx, mood, cx, my, r, color = "#5a2420") {
  if (mood === "sad" || mood === "angry") {
    ctx.save(); ctx.strokeStyle = color; ctx.lineCap = "round"; ctx.lineWidth = r * 0.3;
    ctx.beginPath(); ctx.arc(cx, my + r * 1.1, r * 1.1, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke();
    if (mood === "angry") { ctx.fillStyle = "#fff"; ctx.fillRect(cx - r * 0.7, my - r * 0.05, r * 1.4, r * 0.28); }
    ctx.restore(); return true;
  }
  if (mood === "worried") {
    ctx.save(); ctx.strokeStyle = color; ctx.lineCap = "round"; ctx.lineWidth = r * 0.26;
    ctx.beginPath(); ctx.moveTo(cx - r * 0.8, my); for (let i = 1; i <= 4; i++) ctx.lineTo(cx - r * 0.8 + i * r * 0.4, my + (i % 2 ? -r * 0.18 : r * 0.18)); ctx.stroke();
    ctx.restore(); return true;
  }
  return false;
}

// Effects around the head: tears, hearts, Zzz, anger mark, sweat, "!"
export function moodFx(ctx, mood, hx, hy, R, t = 0, eyeY = hy, eyeGap = R * 0.4) {
  if (!mood) return;
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (mood === "sad" || mood === "laugh") {
    ctx.fillStyle = "rgba(110,190,255,.9)";
    for (const d of [-1, 1]) {
      const x = hx + d * eyeGap * (mood === "laugh" ? 1.5 : 1), y = eyeY + R * 0.18;
      const fall = mood === "sad" ? ((t * 0.8) % 1) * R * 0.5 : 0;
      ctx.beginPath(); ctx.moveTo(x, y + fall); ctx.quadraticCurveTo(x + R * 0.12, y + R * 0.3 + fall, x, y + R * 0.38 + fall); ctx.quadraticCurveTo(x - R * 0.12, y + R * 0.3 + fall, x, y + fall); ctx.fill();
      if (mood === "sad") { ctx.fillRect(x - R * 0.04, y, R * 0.08, fall + R * 0.1); }
    }
  }
  if (mood === "love") {
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.5 + i / 3) % 1;
      ctx.globalAlpha = 1 - p;
      heart(ctx, hx + R * (0.9 + i * 0.25) * (i % 2 ? -1 : 1), hy - R * (1.0 + p * 0.9), R * (0.16 + i * 0.03));
    }
    ctx.globalAlpha = 1;
  }
  if (mood === "sleepy") {
    ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#2b2b2e"; ctx.lineWidth = R * 0.08;
    ["z", "Z", "Z"].forEach((z, i) => {
      const p = (t * 0.6 + i * 0.33) % 1;
      ctx.font = `900 ${R * (0.35 + i * 0.12)}px "Inter", sans-serif`;
      ctx.globalAlpha = 1 - p * 0.7;
      const x = hx + R * (0.9 + i * 0.3), y = hy - R * (0.7 + i * 0.35 + p * 0.3);
      ctx.strokeText(z, x, y); ctx.fillText(z, x, y);
    });
    ctx.globalAlpha = 1;
  }
  if (mood === "angry") {
    const x = hx + R * 0.85, y = hy - R * 0.9, s = R * (0.22 + Math.abs(Math.sin(t * 6)) * 0.04);
    ctx.strokeStyle = "#e3342f"; ctx.lineWidth = R * 0.09;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); ctx.moveTo(x + a * s * 0.25, y + b * s); ctx.quadraticCurveTo(x + a * s * 0.25, y + b * s * 0.25, x + a * s, y + b * s * 0.25); ctx.stroke(); }
    ctx.fillStyle = "rgba(255,60,60,.18)"; ctx.beginPath(); ctx.arc(hx, hy, R * 1.02, 0, 7); ctx.fill();
  }
  if (mood === "worried" || mood === "shocked") {
    const x = hx - R * 0.95, y = hy - R * 0.55;
    ctx.fillStyle = "rgba(120,200,255,.95)";
    ctx.beginPath(); ctx.moveTo(x, y - R * 0.22); ctx.quadraticCurveTo(x + R * 0.17, y + R * 0.05, x, y + R * 0.12); ctx.quadraticCurveTo(x - R * 0.17, y + R * 0.05, x, y - R * 0.22); ctx.fill();
  }
  if (mood === "shocked") {
    ctx.fillStyle = "#ffd23f"; ctx.strokeStyle = "#2b2b2e"; ctx.lineWidth = R * 0.07;
    ctx.font = `900 ${R * 0.7}px "Inter", sans-serif`; ctx.textAlign = "center";
    const y = hy - R * 1.25 - Math.abs(Math.sin(t * 5)) * R * 0.08;
    ctx.strokeText("!", hx + R * 0.95, y); ctx.fillText("!", hx + R * 0.95, y);
  }
  ctx.restore();
}
