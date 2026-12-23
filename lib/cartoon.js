// Flat 2D cartoon scenes and talking characters drawn on canvas.
import { isProduce, drawProduce } from "./produce";
import { moodEyes, moodBrows, moodMouth, moodFx } from "./mood";

const SKINS = ["#e8b48a", "#d9a074", "#c98d62", "#f0c39c"];
const COLORS = {
  green: "#5f9e6e", "light-green": "#9cc79a", white: "#ecebe6", grey: "#8d9196", gray: "#8d9196", blue: "#4f7cb3", navy: "#2f4468",
  red: "#c0504d", maroon: "#7a2f3a", black: "#2b2b2e", brown: "#8a5a3c", pink: "#e08fa8", yellow: "#e6c25a", orange: "#e0884a", purple: "#7d5ba6", teal: "#3f9a96", beige: "#d8c3a0", cream: "#efe3c8",
};
const FALLBACK = ["#4f7cb3", "#c0504d", "#5f9e6e", "#7d5ba6", "#e0884a"];

function colorFrom(look, i) {
  const l = String(look || "").toLowerCase();
  for (const k of ["light-green", ...Object.keys(COLORS)]) if (l.includes(k.replace("-", " ")) || l.includes(k)) return COLORS[k];
  return FALLBACK[i % FALLBACK.length];
}

// Character Studio profile -> drawable actor
export function profileToActor(c) {
  return {
    name: c.name, species: c.species || "human", female: c.gender === "female", child: c.age === "child", old: c.age === "elder",
    beard: !!c.beard, mustache: !!c.mustache, glasses: !!c.glasses, hijab: !!c.hijab && c.gender === "female" && (c.species || "human") === "human",
    skin: c.skin, cloth: c.outfit, scarf: c.scarf || "#f3f1ea", clothes: c.clothes !== false,
    hair: c.age === "elder" && !c.hairColor ? "#cfcfcf" : c.hairColor || "#1f1a17",
    hairStyle: c.hairStyle, face: c.face, eyes: c.eyes, smile: c.smile,
  };
}

export function makeActors(script, cast) {
  return (script.characters || []).map((c, i) => {
    const t = cast?.[c.name] || {};
    const prof = t.profile;
    if (prof) return profileToActor(prof);
    return {
      name: c.name, female: !!t.female, child: !!t.child, old: !!t.old, beard: !!t.beard, glasses: !!t.glasses, hijab: !!t.hijab,
      skin: SKINS[(c.name.length + i) % SKINS.length], cloth: colorFrom(c.look, i),
      scarf: /white dupatta|white scarf/i.test(c.look) ? "#f3f1ea" : /black/i.test(c.look) ? "#2b2b2e" : "#d07a8c",
      hair: t.old ? "#cfcfcf" : "#1f1a17",
    };
  });
}

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

export function drawSet(ctx, W, H, setting, t) {
  const s = String(setting || "").toLowerCase();
  const floorY = H * 0.6;
  const outdoor = /street|road|gate|outside|park|market|bazaar|village|field|ground|dawn|bus|stop/.test(s);
  const night = /night|evening|dark/.test(s);
  if (outdoor) {
    const sky = ctx.createLinearGradient(0, 0, 0, floorY);
    sky.addColorStop(0, night ? "#1d2440" : "#9fc6e8"); sky.addColorStop(1, night ? "#3b3f63" : "#e8eef2");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, floorY);
    // sun / moon
    ctx.fillStyle = night ? "#f2efe0" : "#ffe9a8";
    ctx.beginPath(); ctx.arc(W * 0.8, H * 0.14, Math.min(W, H) * 0.06, 0, 7); ctx.fill();
    // buildings
    const cols = night ? ["#2c304d", "#363a5a", "#262a44"] : ["#d8c7b0", "#c9b59b", "#e3d6c3"];
    for (let i = 0; i < 6; i++) {
      const bw = W / 5, bh = H * (0.22 + ((i * 37) % 17) / 60);
      ctx.fillStyle = cols[i % 3];
      ctx.fillRect(i * bw - bw * 0.3, floorY - bh, bw * 0.95, bh);
      ctx.fillStyle = night ? "#f5d98a" : "rgba(255,255,255,.55)";
      for (let wy = floorY - bh + 20; wy < floorY - 30; wy += 46) for (let wx = 0; wx < 2; wx++) ctx.fillRect(i * bw - bw * 0.3 + 18 + wx * bw * 0.4, wy, bw * 0.22, 22);
    }
    ctx.fillStyle = night ? "#3a3a40" : "#8f8b85"; ctx.fillRect(0, floorY, W, H - floorY);
    ctx.fillStyle = night ? "#55555c" : "#b5b0a8"; ctx.fillRect(0, floorY, W, H * 0.03);
    return floorY;
  }
  const kitchen = /kitchen/.test(s), office = /office|desk|work|meeting/.test(s), clinic = /clinic|hospital|doctor/.test(s), car = /car\b|inside the car/.test(s), school = /school|class/.test(s);
  const wall = kitchen ? "#e9dcc4" : office ? "#dfe3e6" : clinic ? "#e3efee" : school ? "#e8e1cf" : car ? "#3a3d44" : "#eadfd2";
  const wg = ctx.createLinearGradient(0, 0, 0, floorY);
  wg.addColorStop(0, wall); wg.addColorStop(1, shade(wall, -12));
  ctx.fillStyle = wg; ctx.fillRect(0, 0, W, floorY);
  if (car) {
    ctx.fillStyle = night ? "#20263d" : "#a9cbe4"; rr(ctx, W * 0.06, H * 0.08, W * 0.88, H * 0.34, 30); ctx.fill();
    ctx.fillStyle = "#2a2c31"; ctx.fillRect(0, floorY, W, H - floorY);
    ctx.strokeStyle = "#1c1d21"; ctx.lineWidth = Math.min(W, H) * 0.03;
    ctx.beginPath(); ctx.arc(W * 0.3, floorY + H * 0.05, Math.min(W, H) * 0.12, Math.PI, 0); ctx.stroke();
    return floorY;
  }
  // window
  const wx = W * 0.62, wy = H * 0.1, ww = W * 0.28, wh = H * 0.24;
  ctx.fillStyle = "#c8b49a"; rr(ctx, wx - 8, wy - 8, ww + 16, wh + 16, 8); ctx.fill();
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, night ? "#1d2440" : "#a8d0ee"); sky.addColorStop(1, night ? "#394066" : "#e6f1f8");
  ctx.fillStyle = sky; ctx.fillRect(wx, wy, ww, wh);
  ctx.fillStyle = "#c8b49a"; ctx.fillRect(wx + ww / 2 - 3, wy, 6, wh); ctx.fillRect(wx, wy + wh / 2 - 3, ww, 6);
  if (kitchen) {
    ctx.fillStyle = "#b98d63"; ctx.fillRect(W * 0.05, H * 0.14, W * 0.45, H * 0.12);
    ctx.fillStyle = "#a57b53"; for (let i = 0; i < 3; i++) ctx.fillRect(W * 0.05 + i * W * 0.15 + 4, H * 0.14 + 4, W * 0.15 - 8, H * 0.12 - 8);
    ctx.fillStyle = "#d9d5cc"; ctx.fillRect(0, floorY - H * 0.14, W, H * 0.14);
    ctx.fillStyle = "#bfb9ad"; ctx.fillRect(0, floorY - H * 0.14, W, 8);
  } else if (office || school) {
    ctx.fillStyle = school ? "#2f4a3a" : "#ffffff"; rr(ctx, W * 0.06, H * 0.1, W * 0.44, H * 0.22, 6); ctx.fill();
    ctx.strokeStyle = "#9a9a9a"; ctx.lineWidth = 4; ctx.stroke();
    if (!school) { ctx.fillStyle = "#5f9e6e"; ctx.fillRect(W * 0.1, H * 0.24, W * 0.05, H * 0.05); ctx.fillStyle = "#4f7cb3"; ctx.fillRect(W * 0.17, H * 0.2, W * 0.05, H * 0.09); ctx.fillStyle = "#e0884a"; ctx.fillRect(W * 0.24, H * 0.16, W * 0.05, H * 0.13); }
  } else if (clinic) {
    ctx.fillStyle = "#ffffff"; rr(ctx, W * 0.08, H * 0.12, W * 0.3, H * 0.18, 8); ctx.fill();
    ctx.fillStyle = "#3f9a96"; ctx.fillRect(W * 0.21, H * 0.15, W * 0.04, H * 0.12); ctx.fillRect(W * 0.17, H * 0.19, W * 0.12, H * 0.04);
  } else {
    // living room: frame + plant
    ctx.fillStyle = "#b98d63"; rr(ctx, W * 0.1, H * 0.12, W * 0.26, H * 0.17, 6); ctx.fill();
    ctx.fillStyle = "#e9c98f"; rr(ctx, W * 0.12, H * 0.135, W * 0.22, H * 0.14, 4); ctx.fill();
  }
  const fg = ctx.createLinearGradient(0, floorY, 0, H);
  fg.addColorStop(0, kitchen ? "#cfc3ad" : "#b48a64"); fg.addColorStop(1, kitchen ? "#b9ac94" : "#9a7352");
  ctx.fillStyle = fg; ctx.fillRect(0, floorY, W, H - floorY);
  return floorY;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

// x = center, y = feet line, u = unit size
export function drawActor(ctx, a, x, y, u, { mouth = 0, talking = false, t = 0, facing = 0, shadow = true, mood = null } = {}) {
  if (isProduce(a.species)) return drawProduce(ctx, a, x, y, u, { mouth, talking, t, shadow, mood });
  const k = a.child ? 0.72 : 1;
  const bob = Math.sin(t * 2.2 + x) * u * 0.01 + (talking ? Math.abs(Math.sin(t * 9)) * u * 0.012 : 0);
  const bodyH = u * 0.5 * k, bodyW = u * 0.36 * k;
  const headR = u * (a.child ? 0.15 : 0.13);
  const by = y - bodyH + bob; // top of body
  ctx.save();
  // shadow
  if (shadow) {
    ctx.fillStyle = "rgba(0,0,0,.18)";
    ctx.beginPath(); ctx.ellipse(x, y, bodyW * 0.75, u * 0.03, 0, 0, 7); ctx.fill();
  }
  // body (kameez, or fur when no clothes)
  ctx.fillStyle = a.clothes === false ? a.skin : a.cloth;
  ctx.beginPath();
  ctx.moveTo(x - bodyW * 0.42, by + u * 0.03);
  ctx.quadraticCurveTo(x - bodyW * 0.62, by + bodyH * 0.5, x - bodyW * 0.55, y);
  ctx.lineTo(x + bodyW * 0.55, y);
  ctx.quadraticCurveTo(x + bodyW * 0.62, by + bodyH * 0.5, x + bodyW * 0.42, by + u * 0.03);
  ctx.quadraticCurveTo(x, by - u * 0.02, x - bodyW * 0.42, by + u * 0.03);
  ctx.fill();
  // arms
  const sw = talking ? Math.sin(t * 5) * 0.25 : Math.sin(t * 1.3) * 0.05;
  const armC = a.clothes === false ? a.skin : a.cloth;
  ctx.strokeStyle = shade(String(armC).startsWith("#") ? armC : "#888888", -18);
  ctx.lineCap = "round"; ctx.lineWidth = u * 0.07 * k;
  ctx.beginPath(); ctx.moveTo(x - bodyW * 0.45, by + u * 0.08); ctx.lineTo(x - bodyW * 0.62 - Math.sin(sw) * u * 0.05, by + bodyH * 0.62 - Math.cos(sw) * u * 0.02); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + bodyW * 0.45, by + u * 0.08); ctx.lineTo(x + bodyW * 0.62 + Math.sin(sw) * u * 0.12, by + bodyH * 0.6 - Math.abs(sw) * u * 0.18); ctx.stroke();
  ctx.fillStyle = a.skin;
  ctx.beginPath(); ctx.arc(x + bodyW * 0.62 + Math.sin(sw) * u * 0.12, by + bodyH * 0.6 - Math.abs(sw) * u * 0.18, u * 0.035 * k, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x - bodyW * 0.62 - Math.sin(sw) * u * 0.05, by + bodyH * 0.62 - Math.cos(sw) * u * 0.02, u * 0.035 * k, 0, 7); ctx.fill();
  // neck + head
  const sp = a.species || "human";
  const animal = sp !== "human";
  const fur = a.skin;
  const hx = x + facing * u * 0.01, hy = by - headR * (animal ? 0.95 : 0.85);
  const fw = a.face === "oval" ? 0.88 : a.face === "square" ? 1.0 : 0.97;
  const fh = a.face === "oval" ? 1.12 : a.face === "square" ? 1.0 : 1.03;
  const headShape = (r = 1) => {
    ctx.beginPath();
    if (a.face === "square" && !animal) ctx.roundRect(hx - headR * fw * r, hy - headR * fh * r, headR * 2 * fw * r, headR * 2 * fh * r, headR * 0.45);
    else ctx.ellipse(hx, hy, headR * fw * r * (animal ? 1.08 : 1), headR * fh * r * (animal ? 0.98 : 1), 0, 0, 7);
  };
  ctx.fillStyle = shade(fur, -14); ctx.fillRect(x - u * 0.03, by - u * 0.04, u * 0.06, u * 0.06);
  // ears behind head (animals)
  if (animal) {
    const inner = sp === "panda" ? "#2b2b2e" : shade(fur, 25);
    const earC = sp === "panda" ? "#2b2b2e" : fur;
    for (const d of [-1, 1]) {
      ctx.fillStyle = earC;
      ctx.beginPath();
      if (sp === "cat" || sp === "fox") { ctx.moveTo(hx + d * headR * 0.95, hy - headR * 0.25); ctx.lineTo(hx + d * headR * 0.75, hy - headR * 1.45); ctx.lineTo(hx + d * headR * 0.2, hy - headR * 0.85); ctx.closePath(); }
      else if (sp === "rabbit") ctx.ellipse(hx + d * headR * 0.42, hy - headR * 1.55, headR * 0.26, headR * 0.8, d * 0.12, 0, 7);
      else if (sp === "dog") ctx.ellipse(hx + d * headR * 1.0, hy + headR * 0.05, headR * 0.3, headR * 0.65, d * -0.35, 0, 7);
      else ctx.arc(hx + d * headR * 0.75, hy - headR * 0.8, headR * 0.34, 0, 7);
      ctx.fill();
      if (sp !== "dog") {
        ctx.fillStyle = sp === "rabbit" || sp === "cat" || sp === "fox" ? "#f2a7b5" : inner;
        ctx.beginPath();
        if (sp === "cat" || sp === "fox") { ctx.moveTo(hx + d * headR * 0.82, hy - headR * 0.5); ctx.lineTo(hx + d * headR * 0.72, hy - headR * 1.2); ctx.lineTo(hx + d * headR * 0.38, hy - headR * 0.85); ctx.closePath(); }
        else if (sp === "rabbit") ctx.ellipse(hx + d * headR * 0.42, hy - headR * 1.55, headR * 0.12, headR * 0.6, d * 0.12, 0, 7);
        else ctx.arc(hx + d * headR * 0.75, hy - headR * 0.8, headR * 0.17, 0, 7);
        ctx.fill();
      }
    }
  }
  if (!animal) {
    if (a.hijab) {
      ctx.fillStyle = a.scarf;
      ctx.beginPath(); ctx.ellipse(hx, hy + headR * 0.15, headR * 1.28, headR * 1.38, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx - headR * 1.2, hy + headR * 0.4); ctx.quadraticCurveTo(hx, by + bodyH * 0.35, hx + headR * 1.2, hy + headR * 0.4); ctx.fill();
    } else if (a.hairStyle === "long" || (!a.hairStyle && a.female)) {
      ctx.fillStyle = a.hair;
      ctx.beginPath(); ctx.ellipse(hx, hy + headR * 0.3, headR * 1.18, headR * 1.45, 0, 0, 7); ctx.fill();
    }
  }
  ctx.fillStyle = fur;
  headShape(); ctx.fill();
  if (!animal && !a.hijab) { ctx.beginPath(); ctx.arc(hx - headR * fw, hy + headR * 0.1, headR * 0.18, 0, 7); ctx.arc(hx + headR * fw, hy + headR * 0.1, headR * 0.18, 0, 7); ctx.fill(); }
  // hair styles
  if (!animal && !a.hijab) {
    const hs = a.hairStyle || (a.female ? "long" : a.old ? "short" : "side");
    ctx.fillStyle = a.hair;
    if (hs !== "bald") {
      ctx.beginPath(); ctx.ellipse(hx, hy - headR * 0.55 * fh, headR * 0.98 * fw, headR * 0.55, 0, Math.PI, 0); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(hx - headR * 0.9, hy - headR * 0.1, headR * 0.15, headR * 0.35, 0, 0, 7); ctx.ellipse(hx + headR * 0.9, hy - headR * 0.1, headR * 0.15, headR * 0.35, 0, 0, 7); ctx.fill();
    }
    if (hs === "side") { ctx.beginPath(); ctx.ellipse(hx - headR * 0.3, hy - headR * 0.72, headR * 0.6, headR * 0.3, -0.3, 0, 7); ctx.fill(); }
    if (hs === "spiky") for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(hx + i * headR * 0.35 - headR * 0.2, hy - headR * 0.8); ctx.lineTo(hx + i * headR * 0.38, hy - headR * 1.4); ctx.lineTo(hx + i * headR * 0.35 + headR * 0.2, hy - headR * 0.8); ctx.fill(); }
    if (hs === "curly") for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.arc(hx + i * headR * 0.28, hy - headR * (0.85 + (i % 2 ? 0.08 : 0)), headR * 0.24, 0, 7); ctx.fill(); }
    if (hs === "bun") { ctx.beginPath(); ctx.arc(hx, hy - headR * 1.2, headR * 0.35, 0, 7); ctx.fill(); }
  }
  // animal face markings
  if (animal) {
    if (sp === "panda") { ctx.fillStyle = "#2b2b2e"; for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + d * headR * 0.38, hy - headR * 0.02, headR * 0.26, headR * 0.32, d * -0.5, 0, 7); ctx.fill(); } }
    ctx.fillStyle = sp === "panda" || sp === "rabbit" ? "#ffffff" : sp === "fox" ? "#fbf3e8" : shade(fur, 40);
    ctx.beginPath(); ctx.ellipse(hx, hy + headR * 0.42, headR * 0.48, headR * 0.36, 0, 0, 7); ctx.fill();
  }
  // beard / mustache
  if (!animal && a.beard) { ctx.fillStyle = a.hair; ctx.beginPath(); ctx.ellipse(hx, hy + headR * 0.55, headR * 0.82, headR * 0.6, 0, 0, Math.PI); ctx.fill(); }
  // eyes
  const blink = (Math.sin(t * 1.7 + x * 0.01) > 0.985) ? 0.12 : 1;
  const es = a.eyes || "round";
  const big = es === "big" ? 1.35 : 1;
  const ex = headR * (animal ? 0.38 : 0.38), ey = hy - headR * 0.05;
  const loveEyes = moodEyes(ctx, mood, hx - ex, hx + ex, ey, headR * 0.2);
  const strongBrows = moodBrows(ctx, mood, hx, ey + headR * 0.12, ex, headR * 0.18, animal ? "#3a2a22" : a.old ? "#9a9a9a" : a.hair || "#2a1e18");
  for (const d of [-1, 1]) {
    if (loveEyes) continue;
    if (es === "happy") {
      ctx.strokeStyle = "#2a1e18"; ctx.lineWidth = headR * 0.09; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(hx + d * ex, ey + headR * 0.06, headR * 0.14, 1.1 * Math.PI, 1.9 * Math.PI); ctx.stroke();
    } else {
      const lid = es === "sleepy" ? 0.55 : 1;
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.ellipse(hx + d * ex, ey, headR * 0.2 * big, headR * 0.24 * big * blink * lid, 0, 0, 7); ctx.fill();
      ctx.fillStyle = sp === "cat" ? "#3f7d3a" : "#2a1e18";
      ctx.beginPath(); ctx.arc(hx + d * ex + facing * headR * 0.06, ey + headR * 0.03, headR * 0.11 * big * Math.max(blink * lid, 0.3), 0, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx + d * ex + headR * 0.05, ey - headR * 0.04, headR * 0.035 * big, 0, 7); ctx.fill();
      if (es === "sleepy") { ctx.fillStyle = fur; ctx.fillRect(hx + d * ex - headR * 0.24 * big, ey - headR * 0.3 * big, headR * 0.48 * big, headR * 0.22 * big); }
    }
    if (!animal && !strongBrows) {
      ctx.strokeStyle = a.old ? "#9a9a9a" : a.hair || "#2a1e18"; ctx.lineWidth = headR * 0.08;
      const lift = talking ? Math.sin(t * 4) * headR * 0.05 : 0;
      ctx.beginPath(); ctx.arc(hx + d * ex, ey - headR * 0.12 * big - lift, headR * 0.24, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke();
    }
  }
  if (a.glasses) {
    ctx.strokeStyle = "#3b3b3b"; ctx.lineWidth = headR * 0.06;
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(hx + d * ex, ey, headR * 0.27, 0, 7); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(hx - ex + headR * 0.27, ey); ctx.lineTo(hx + ex - headR * 0.27, ey); ctx.stroke();
  }
  // nose
  if (animal) {
    ctx.fillStyle = sp === "rabbit" || sp === "cat" ? "#e5848f" : "#2b2b2e";
    ctx.beginPath(); ctx.ellipse(hx, hy + headR * 0.24, headR * 0.12, headR * 0.08, 0, 0, 7); ctx.fill();
    if (sp === "cat" || sp === "rabbit" || sp === "fox") {
      ctx.strokeStyle = "rgba(60,40,30,.6)"; ctx.lineWidth = headR * 0.03;
      for (const d of [-1, 1]) for (const k2 of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(hx + d * headR * 0.25, hy + headR * (0.35 + k2 * 0.06)); ctx.lineTo(hx + d * headR * 0.85, hy + headR * (0.3 + k2 * 0.14)); ctx.stroke(); }
    }
  } else {
    ctx.strokeStyle = shade(fur, -35); ctx.lineWidth = headR * 0.06;
    ctx.beginPath(); ctx.moveTo(hx, ey + headR * 0.1); ctx.quadraticCurveTo(hx + headR * 0.1, ey + headR * 0.28, hx - headR * 0.02, ey + headR * 0.32); ctx.stroke();
    ctx.fillStyle = "rgba(220,110,100,.22)";
    ctx.beginPath(); ctx.arc(hx - headR * 0.55, ey + headR * 0.35, headR * 0.15, 0, 7); ctx.arc(hx + headR * 0.55, ey + headR * 0.35, headR * 0.15, 0, 7); ctx.fill();
  }
  if (!animal && a.mustache) { ctx.fillStyle = a.hair; ctx.beginPath(); ctx.ellipse(hx - headR * 0.14, hy + headR * 0.4, headR * 0.17, headR * 0.06, 0.2, 0, 7); ctx.ellipse(hx + headR * 0.14, hy + headR * 0.4, headR * 0.17, headR * 0.06, -0.2, 0, 7); ctx.fill(); }
  // mouth
  const my = hy + headR * (animal ? 0.5 : 0.52);
  const open = Math.max(0, Math.min(1, mouth));
  if (open < 0.5 && moodMouth(ctx, mood, hx, my, headR * 0.22)) { /* feeling mouth drawn */ }
  else if (open > 0.06) {
    ctx.fillStyle = "#5a2420";
    ctx.beginPath(); ctx.ellipse(hx, my, headR * (0.2 + open * 0.08), headR * (0.05 + open * 0.2), 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#e57a7a";
    ctx.beginPath(); ctx.ellipse(hx, my + headR * (0.03 + open * 0.1), headR * 0.12, headR * 0.05 * open, 0, 0, 7); ctx.fill();
  } else {
    ctx.strokeStyle = animal ? "#3a2a22" : "#6b2e28"; ctx.lineWidth = headR * 0.07;
    ctx.beginPath(); ctx.arc(hx, my - headR * 0.1, headR * (a.smile === "big" ? 0.26 : 0.2), 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  }
  moodFx(ctx, mood, hx, hy, headR, t, ey, ex);
  ctx.restore();
}
