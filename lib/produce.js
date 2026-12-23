// Talking fruits, vegetables and everyday objects (the "AI fruit drama" style), drawn on canvas.

import { moodEyes, moodBrows, moodMouth, moodFx } from "./mood";

export const PRODUCE = {
  tomato: { label: "Tomato", ur: "Tamatar", color: "#e2453c", re: /\b(tomato|tamatar|tamater)\b/, names: ["Tamatar Begum", "Lali", "Tommy", "Rani Tamatar"] },
  potato: { label: "Potato", ur: "Aloo", color: "#c9a26b", re: /\b(potato|aloo|alu)\b/, names: ["Aloo Bhai", "Chacha Aloo", "Golu", "Aloo Pehelwan"] },
  onion: { label: "Onion", ur: "Pyaz", color: "#b5577a", re: /\b(onion|pyaz|piyaz|pyaaz)\b/, names: ["Pyazo", "Rulaane Wali", "Pyaz Khan", "Gulabo"] },
  mango: { label: "Mango", ur: "Aam", color: "#f4b334", re: /\b(mango|aam|chaunsa|sindhri)\b/, names: ["Chaunsa", "Sindhri", "Aam Raja", "Langra"] },
  banana: { label: "Banana", ur: "Kela", color: "#f3d34a", re: /\b(banana|kela)\b/, names: ["Kela Sahab", "Bananito", "Peela", "Kelu"] },
  apple: { label: "Apple", ur: "Saib", color: "#d63a3a", re: /\b(apple|saib|seb)\b/, names: ["Saib Rani", "Laal Pari", "Appu", "Seebu"] },
  orange: { label: "Orange", ur: "Kinnow", color: "#f28c28", re: /\b(orange|kinnow|kinno|malta|santra)\b/, names: ["Kinnow", "Malta Bhai", "Santro", "Narangi"] },
  lemon: { label: "Lemon", ur: "Nimbu", color: "#e9e24f", re: /\b(lemon|lime|nimbu|limoo)\b/, names: ["Nimbu", "Khatta Sahab", "Limo", "Khatti"] },
  carrot: { label: "Carrot", ur: "Gajar", color: "#ee7b2f", re: /\b(carrot|gajar)\b/, names: ["Gajru", "Gajar Khan", "Halwa", "Lambi"] },
  karela: { label: "Bitter gourd", ur: "Karela", color: "#4f9a3c", re: /\b(karela|bitter ?gourd|bitter ?melon)\b/, names: ["Karela Uncle", "Kadwa", "Sakht Mizaj", "Karelu"] },
  brinjal: { label: "Eggplant", ur: "Baingan", color: "#6a3f8f", re: /\b(brinjal|eggplant|aubergine|baingan|bengan)\b/, names: ["Baingan Sahab", "Bengu", "Jamni", "Baingan Raja"] },
  chili: { label: "Green chili", ur: "Mirch", color: "#3f9a3a", re: /\b(chil+i|mirch|pepper)\b/, names: ["Mirchi", "Teekhi", "Hari Mirch", "Tezz"] },
  egg: { label: "Egg", ur: "Anda", color: "#f6f1e6", re: /\b(egg|anda|anday)\b/, names: ["Anda Bhai", "Andu", "Ballu", "Safaid Sahab"] },
  samosa: { label: "Samosa", ur: "Samosa", color: "#d9a04a", re: /\bsamosa\b/, names: ["Samosa Seth", "Tikona", "Chatpata", "Samo"] },
  chai: { label: "Chai cup", ur: "Chai", color: "#f2ede4", re: /\b(chai|tea ?cup|cup of tea|tea)\b/, names: ["Chai Wala", "Doodh Patti", "Garma Garam", "Kadak"] },
};

export const isProduce = (sp) => !!PRODUCE[sp];

function shade(hex, amt) {
  const n = parseInt(String(hex).replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

// Body outline for each kind; centred at (cx, cy) with half-size (w, h).
function bodyPath(ctx, sp, cx, cy, w, h) {
  ctx.beginPath();
  switch (sp) {
    case "banana":
      ctx.moveTo(cx - w * 0.2, cy - h);
      ctx.bezierCurveTo(cx + w * 1.3, cy - h * 0.6, cx + w * 1.2, cy + h * 0.7, cx - w * 0.1, cy + h);
      ctx.bezierCurveTo(cx + w * 0.45, cy + h * 0.4, cx + w * 0.5, cy - h * 0.45, cx - w * 0.2, cy - h);
      break;
    case "carrot":
      ctx.moveTo(cx - w, cy - h * 0.85);
      ctx.quadraticCurveTo(cx, cy - h * 1.05, cx + w, cy - h * 0.85);
      ctx.quadraticCurveTo(cx + w * 0.5, cy + h * 0.3, cx, cy + h);
      ctx.quadraticCurveTo(cx - w * 0.5, cy + h * 0.3, cx - w, cy - h * 0.85);
      break;
    case "chili":
      ctx.moveTo(cx - w * 0.6, cy - h * 0.9);
      ctx.bezierCurveTo(cx + w * 0.9, cy - h * 0.9, cx + w * 0.9, cy + h * 0.2, cx + w * 0.2, cy + h);
      ctx.bezierCurveTo(cx + w * 0.15, cy + h * 0.2, cx - w * 1.0, cy - h * 0.2, cx - w * 0.6, cy - h * 0.9);
      break;
    case "brinjal":
      ctx.moveTo(cx, cy - h);
      ctx.bezierCurveTo(cx + w * 0.7, cy - h, cx + w * 0.55, cy - h * 0.2, cx + w, cy + h * 0.35);
      ctx.bezierCurveTo(cx + w * 1.1, cy + h * 1.05, cx - w * 1.1, cy + h * 1.05, cx - w, cy + h * 0.35);
      ctx.bezierCurveTo(cx - w * 0.55, cy - h * 0.2, cx - w * 0.7, cy - h, cx, cy - h);
      break;
    case "karela":
      ctx.ellipse(cx, cy, w * 0.75, h, 0, 0, 7);
      break;
    case "onion":
      ctx.moveTo(cx, cy - h);
      ctx.bezierCurveTo(cx + w * 0.3, cy - h * 0.5, cx + w * 1.1, cy - h * 0.3, cx + w, cy + h * 0.3);
      ctx.bezierCurveTo(cx + w * 0.9, cy + h * 1.0, cx - w * 0.9, cy + h * 1.0, cx - w, cy + h * 0.3);
      ctx.bezierCurveTo(cx - w * 1.1, cy - h * 0.3, cx - w * 0.3, cy - h * 0.5, cx, cy - h);
      break;
    case "mango":
      ctx.moveTo(cx - w * 0.2, cy - h);
      ctx.bezierCurveTo(cx + w * 1.1, cy - h * 1.0, cx + w * 1.15, cy + h * 0.9, cx + w * 0.1, cy + h);
      ctx.bezierCurveTo(cx - w * 1.0, cy + h * 1.05, cx - w * 1.1, cy - h * 0.2, cx - w * 0.2, cy - h);
      break;
    case "potato":
      ctx.moveTo(cx - w, cy);
      ctx.bezierCurveTo(cx - w * 1.05, cy - h * 0.9, cx - w * 0.2, cy - h * 1.05, cx + w * 0.3, cy - h * 0.95);
      ctx.bezierCurveTo(cx + w * 1.0, cy - h * 0.8, cx + w * 1.05, cy + h * 0.2, cx + w * 0.85, cy + h * 0.6);
      ctx.bezierCurveTo(cx + w * 0.6, cy + h * 1.05, cx - w * 0.6, cy + h * 1.05, cx - w * 0.9, cy + h * 0.6);
      ctx.closePath();
      break;
    case "samosa":
      ctx.moveTo(cx, cy - h);
      ctx.quadraticCurveTo(cx + w * 0.15, cy - h * 0.95, cx + w * 1.05, cy + h * 0.8);
      ctx.quadraticCurveTo(cx + w * 1.0, cy + h * 1.0, cx + w * 0.8, cy + h);
      ctx.lineTo(cx - w * 0.8, cy + h);
      ctx.quadraticCurveTo(cx - w * 1.0, cy + h * 1.0, cx - w * 1.05, cy + h * 0.8);
      ctx.quadraticCurveTo(cx - w * 0.15, cy - h * 0.95, cx, cy - h);
      break;
    case "chai":
      ctx.moveTo(cx - w, cy - h * 0.8);
      ctx.lineTo(cx + w, cy - h * 0.8);
      ctx.quadraticCurveTo(cx + w * 0.92, cy + h * 0.8, cx + w * 0.6, cy + h);
      ctx.lineTo(cx - w * 0.6, cy + h);
      ctx.quadraticCurveTo(cx - w * 0.92, cy + h * 0.8, cx - w, cy - h * 0.8);
      break;
    case "lemon":
      ctx.ellipse(cx, cy, w, h * 0.85, 0, 0, 7);
      break;
    case "egg":
      ctx.moveTo(cx, cy - h);
      ctx.bezierCurveTo(cx + w * 0.75, cy - h, cx + w, cy + h * 0.1, cx + w * 0.95, cy + h * 0.35);
      ctx.bezierCurveTo(cx + w * 0.85, cy + h * 1.0, cx - w * 0.85, cy + h * 1.0, cx - w * 0.95, cy + h * 0.35);
      ctx.bezierCurveTo(cx - w, cy + h * 0.1, cx - w * 0.75, cy - h, cx, cy - h);
      break;
    default: // tomato, apple, orange
      ctx.ellipse(cx, cy, w, h, 0, 0, 7);
  }
}

const SIZE = {
  banana: [0.2, 0.3], carrot: [0.17, 0.3], chili: [0.14, 0.3], brinjal: [0.2, 0.28], karela: [0.16, 0.3],
  onion: [0.22, 0.23], mango: [0.2, 0.25], potato: [0.23, 0.2], samosa: [0.24, 0.22], chai: [0.2, 0.2],
  lemon: [0.22, 0.2], egg: [0.18, 0.23], tomato: [0.23, 0.21], apple: [0.22, 0.22], orange: [0.22, 0.22],
};

export function drawProduce(ctx, a, x, y, u, { mouth = 0, talking = false, t = 0, shadow = true, mood = null } = {}) {
  const sp = a.species;
  const k = (a.child ? 0.78 : 1) * 1.3;
  const [sw, sh] = SIZE[sp] || [0.22, 0.22];
  const w = u * sw * k, h = u * sh * k;
  const legH = u * 0.1 * k;
  const bob = Math.sin(t * 2.2 + x) * u * 0.008 + (talking ? Math.abs(Math.sin(t * 9)) * u * 0.012 : 0);
  const cx = x, cy = y - legH - h + bob;
  const col = a.skin || PRODUCE[sp]?.color || "#e2453c";
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (shadow) { ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.beginPath(); ctx.ellipse(x, y, w * 0.95, u * 0.025, 0, 0, 7); ctx.fill(); }

  // legs and shoes
  const limb = "#3a2a22";
  ctx.strokeStyle = limb; ctx.lineWidth = u * 0.018 * k;
  for (const d of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(cx + d * w * 0.3, cy + h * 0.8); ctx.lineTo(x + d * w * 0.34, y - u * 0.012); ctx.stroke();
    ctx.fillStyle = a.cloth && a.clothes !== false ? a.cloth : "#2b2b2e";
    ctx.beginPath(); ctx.ellipse(x + d * w * 0.42, y - u * 0.012, u * 0.034 * k, u * 0.017 * k, 0, 0, 7); ctx.fill();
  }
  // arms (wave while talking)
  const swing = talking ? Math.sin(t * 5) * 0.5 : Math.sin(t * 1.3) * 0.1;
  for (const d of [-1, 1]) {
    const sx = cx + d * w * (sp === "banana" ? 0.75 : 0.92), sy = cy + h * 0.1;
    const ex = sx + d * u * 0.09 * k, ey = sy + u * (d > 0 ? 0.02 - swing * 0.08 : 0.07) * k;
    ctx.strokeStyle = limb; ctx.lineWidth = u * 0.016 * k;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + d * u * 0.05 * k, sy - u * 0.01, ex, ey); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(ex, ey, u * 0.02 * k, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = u * 0.004; ctx.stroke();
  }

  // chai cup handle + saucer behind body
  if (sp === "chai") {
    ctx.strokeStyle = shade(col, -25); ctx.lineWidth = u * 0.03 * k;
    ctx.beginPath(); ctx.ellipse(cx + w * 1.0, cy, w * 0.32, h * 0.4, 0, -1.3, 1.3); ctx.stroke();
  }

  // body with soft 3D shading
  const g = ctx.createRadialGradient(cx - w * 0.35, cy - h * 0.4, w * 0.1, cx, cy, Math.max(w, h) * 1.25);
  g.addColorStop(0, shade(col, 45)); g.addColorStop(0.55, col); g.addColorStop(1, shade(col, -45));
  ctx.fillStyle = g;
  bodyPath(ctx, sp, cx, cy, w, h); ctx.fill();
  ctx.strokeStyle = shade(col, -60); ctx.lineWidth = u * 0.004; ctx.stroke();

  // surface details
  ctx.save(); bodyPath(ctx, sp, cx, cy, w, h); ctx.clip();
  if (sp === "onion") { ctx.strokeStyle = shade(col, 35); ctx.lineWidth = u * 0.004; for (const d of [-0.55, 0, 0.55]) { ctx.beginPath(); ctx.moveTo(cx, cy - h); ctx.quadraticCurveTo(cx + d * w * 1.8, cy, cx + d * w * 0.5, cy + h); ctx.stroke(); } }
  if (sp === "potato") { ctx.fillStyle = shade(col, -35); for (const [px, py] of [[-0.5, -0.4], [0.55, 0.3], [-0.3, 0.55], [0.4, -0.6]]) { ctx.beginPath(); ctx.arc(cx + px * w, cy + py * h, u * 0.008, 0, 7); ctx.fill(); } }
  if (sp === "orange") { ctx.fillStyle = shade(col, -18); for (let i = 0; i < 22; i++) { ctx.beginPath(); ctx.arc(cx + Math.sin(i * 12.9) * w * 0.85, cy + Math.cos(i * 7.3) * h * 0.85, u * 0.003, 0, 7); ctx.fill(); } }
  if (sp === "karela") { ctx.fillStyle = shade(col, 30); for (let i = 0; i < 30; i++) { ctx.beginPath(); ctx.ellipse(cx + Math.sin(i * 3.7) * w * 0.6, cy + (i / 30 - 0.5) * h * 1.9, u * 0.012, u * 0.007, 0, 0, 7); ctx.fill(); } }
  if (sp === "samosa") { ctx.strokeStyle = shade(col, -30); ctx.lineWidth = u * 0.005; ctx.beginPath(); ctx.moveTo(cx, cy - h); ctx.lineTo(cx - w * 0.15, cy + h); ctx.stroke(); ctx.fillStyle = shade(col, -25); for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc(cx + Math.sin(i * 5.1) * w * 0.6, cy + Math.abs(Math.cos(i * 2.3)) * h * 0.8, u * 0.004, 0, 7); ctx.fill(); } }
  if (sp === "chai") {
    ctx.fillStyle = "#b9824f"; ctx.beginPath(); ctx.ellipse(cx, cy - h * 0.8, w * 0.92, h * 0.16, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#c0504d"; ctx.fillRect(cx - w, cy + h * 0.45, w * 2, h * 0.12);
  }
  ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.beginPath(); ctx.ellipse(cx - w * 0.45, cy - h * 0.45, w * 0.18, h * 0.12, -0.6, 0, 7); ctx.fill();
  ctx.restore();

  // stems, leaves, caps
  const leaf = "#3e8e3a";
  if (["tomato", "orange"].includes(sp)) {
    ctx.fillStyle = leaf;
    for (let i = 0; i < 5; i++) { const an = (i / 5) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(cx + Math.cos(an) * w * 0.14, cy - h * 0.95 + Math.sin(an) * h * 0.05, w * 0.16, h * 0.05, an, 0, 7); ctx.fill(); }
  }
  if (["apple", "mango", "lemon"].includes(sp)) {
    ctx.strokeStyle = "#6b4a33"; ctx.lineWidth = u * 0.01;
    ctx.beginPath(); ctx.moveTo(cx - w * 0.05, cy - h * 0.92); ctx.lineTo(cx + w * 0.02, cy - h * 1.15); ctx.stroke();
    ctx.fillStyle = leaf; ctx.beginPath(); ctx.ellipse(cx + w * 0.22, cy - h * 1.1, w * 0.22, h * 0.08, -0.4, 0, 7); ctx.fill();
  }
  if (sp === "carrot") { ctx.fillStyle = leaf; for (const d of [-0.35, 0, 0.35]) { ctx.beginPath(); ctx.ellipse(cx + d * w, cy - h * 1.15, w * 0.12, h * 0.25, d, 0, 7); ctx.fill(); } }
  if (sp === "brinjal" || sp === "karela" || sp === "chili") {
    ctx.fillStyle = "#4e8a3a";
    ctx.beginPath(); ctx.ellipse(cx - (sp === "chili" ? w * 0.4 : 0), cy - h * 0.95, w * 0.38, h * 0.08, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "#4e8a3a"; ctx.lineWidth = u * 0.012; ctx.beginPath(); ctx.moveTo(cx - (sp === "chili" ? w * 0.4 : 0), cy - h * 0.98); ctx.lineTo(cx - (sp === "chili" ? w * 0.55 : -w * 0.05), cy - h * 1.15); ctx.stroke();
  }
  if (sp === "banana") { ctx.fillStyle = "#6b4a33"; ctx.beginPath(); ctx.ellipse(cx - w * 0.2, cy - h * 0.98, w * 0.07, h * 0.04, 0, 0, 7); ctx.fill(); }
  if (sp === "onion") { ctx.strokeStyle = "#7aa25a"; ctx.lineWidth = u * 0.008; ctx.beginPath(); ctx.moveTo(cx, cy - h); ctx.quadraticCurveTo(cx + w * 0.1, cy - h * 1.25, cx - w * 0.05, cy - h * 1.35); ctx.stroke(); }
  if (sp === "chai") {
    ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = u * 0.008;
    for (const d of [-0.3, 0.15]) { ctx.beginPath(); const sx = cx + d * w; ctx.moveTo(sx, cy - h * 1.0); ctx.bezierCurveTo(sx + w * 0.2, cy - h * 1.25 - Math.sin(t * 2) * h * 0.05, sx - w * 0.2, cy - h * 1.45, sx + w * 0.05, cy - h * 1.7); ctx.stroke(); }
  }
  // dupatta for female characters who wear one
  if (a.hijab) {
    ctx.fillStyle = a.scarf || "#f3f1ea";
    ctx.beginPath(); ctx.moveTo(cx - w * 0.9, cy - h * 0.2); ctx.quadraticCurveTo(cx, cy - h * 1.35, cx + w * 0.9, cy - h * 0.2); ctx.quadraticCurveTo(cx, cy - h * 0.75, cx - w * 0.9, cy - h * 0.2); ctx.fill();
  }

  // face
  const fy = cy - h * (sp === "chai" ? 0.05 : 0.12), fx = cx + (sp === "banana" ? w * 0.35 : sp === "mango" ? w * 0.05 : 0);
  const er = Math.min(w, h) * (a.eyes === "big" ? 0.24 : 0.2);
  const gap = Math.min(w, h) * 0.36;
  const loveEyes = moodEyes(ctx, mood, fx - gap, fx + gap, fy, er);
  const strongBrows = moodBrows(ctx, mood, fx, fy + er * 0.2, gap, er * 0.75, "#2b2018");
  for (const d of [-1, 1]) {
    if (loveEyes) continue;
    const ex = fx + d * gap, ey = fy;
    if (a.eyes === "happy") {
      ctx.strokeStyle = "#1d1d1f"; ctx.lineWidth = u * 0.008;
      ctx.beginPath(); ctx.arc(ex, ey + er * 0.2, er * 0.7, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    } else if (a.eyes === "sleepy") {
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(ex, ey, er, er * 0.55, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = "#1d1d1f"; ctx.beginPath(); ctx.arc(ex, ey + er * 0.2, er * 0.35, 0, Math.PI); ctx.fill();
      ctx.strokeStyle = "#1d1d1f"; ctx.lineWidth = u * 0.006; ctx.beginPath(); ctx.moveTo(ex - er, ey); ctx.lineTo(ex + er, ey); ctx.stroke();
    } else {
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(ex, ey, er * 0.85, er, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = u * 0.003; ctx.stroke();
      const look = Math.sin(t * 0.7) * er * 0.15;
      ctx.fillStyle = "#1d1d1f"; ctx.beginPath(); ctx.arc(ex + look, ey + er * 0.12, er * 0.5, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ex + look + er * 0.18, ey - er * 0.08, er * 0.16, 0, 7); ctx.fill();
      if (a.female) { ctx.strokeStyle = "#1d1d1f"; ctx.lineWidth = u * 0.004; for (const s of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(ex + s * er * 0.8, ey - er * 0.92); ctx.lineTo(ex + s * er * 1.1 + d * er * 0.1, ey - er * 1.3); ctx.stroke(); } }
    }
    // eyebrows
    if (strongBrows) continue;
    ctx.strokeStyle = "#2b2018"; ctx.lineWidth = u * 0.007;
    const raise = mouth > 0.8 ? er * 0.35 : 0;
    ctx.beginPath(); ctx.moveTo(ex - er * 0.7, ey - er * 1.35 - raise + (a.old ? er * 0.1 : 0)); ctx.quadraticCurveTo(ex, ey - er * 1.65 - raise, ex + er * 0.7, ey - er * 1.35 - raise); ctx.stroke();
  }
  if (a.glasses) {
    ctx.strokeStyle = "#1d1d1f"; ctx.lineWidth = u * 0.006;
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(fx + d * gap, fy, er * 1.2, 0, 7); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(fx - gap + er * 1.2, fy); ctx.lineTo(fx + gap - er * 1.2, fy); ctx.stroke();
  }
  // cheeks
  ctx.fillStyle = "rgba(255,120,140,.35)";
  for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(fx + d * gap * 1.45, fy + er * 1.3, er * 0.55, er * 0.32, 0, 0, 7); ctx.fill(); }
  // mustache
  const my = fy + er * 2.0;
  if (a.mustache || a.beard) {
    ctx.fillStyle = a.old ? "#e6e6e6" : "#2b2018";
    ctx.beginPath(); ctx.ellipse(fx - er * 0.55, my - er * 0.35, er * 0.6, er * 0.22, 0.25, 0, 7); ctx.ellipse(fx + er * 0.55, my - er * 0.35, er * 0.6, er * 0.22, -0.25, 0, 7); ctx.fill();
  }
  // mouth follows the voice
  const open = Math.max(0, Math.min(1, mouth));
  if (open < 0.5 && moodMouth(ctx, mood, fx, my, er * 0.9)) { /* feeling mouth drawn */ }
  else if (open > 0.08) {
    ctx.fillStyle = "#5a1f22";
    ctx.beginPath(); ctx.ellipse(fx, my + er * 0.1, er * (0.55 + open * 0.2), er * (0.15 + open * 0.6), 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#e8737a"; ctx.beginPath(); ctx.ellipse(fx, my + er * (0.2 + open * 0.35), er * 0.35, er * 0.15 * (0.5 + open), 0, 0, 7); ctx.fill();
  } else {
    ctx.strokeStyle = "#5a1f22"; ctx.lineWidth = u * 0.008;
    ctx.beginPath(); ctx.arc(fx, my - er * 0.3, er * (a.smile === "big" ? 0.75 : 0.5), 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  }
  moodFx(ctx, mood, fx, fy + er * 0.6, Math.max(w, h) * 0.75, t, fy, gap);
  ctx.restore();
}
