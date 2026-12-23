// Image posts, GIFs and WhatsApp stickers drawn on canvas with the same cartoon characters.
import { drawSet, drawActor, profileToActor } from "./cartoon";

export const URDU_FONT = '"Noto Nastaliq Urdu", serif';
export const UI_FONT = '"Inter", system-ui, sans-serif';
const isRtl = (s) => /[\u0600-\u06FF]/.test(String(s || ""));

export const SIZES = {
  square: { W: 1080, H: 1080, label: "Post 1:1" },
  portrait: { W: 1080, H: 1350, label: "Post 4:5" },
  story: { W: 1080, H: 1920, label: "Story 9:16" },
  thumb: { W: 1280, H: 720, label: "Thumbnail 16:9" },
};

export const THEMES = {
  sunset: { label: "Sunset", g: ["#ff9a5a", "#d6457a"], ink: "#ffffff", accent: "#ffe08a" },
  midnight: { label: "Midnight", g: ["#141a33", "#3a2a5e"], ink: "#ffffff", accent: "#f5a524" },
  mint: { label: "Mint", g: ["#bff0dc", "#7fcfc0"], ink: "#123a33", accent: "#0f766e" },
  cream: { label: "Cream", g: ["#fbf3e4", "#f1dfbf"], ink: "#2b2118", accent: "#c2410c" },
  rose: { label: "Rose", g: ["#ffd6dc", "#f59ab0"], ink: "#4a1626", accent: "#be123c" },
  ink: { label: "Black", g: ["#0d0d0f", "#202026"], ink: "#ffffff", accent: "#f5a524" },
  street: { label: "Street scene", scene: "street gate afternoon", ink: "#ffffff", accent: "#ffd166" },
  home: { label: "Living room", scene: "living room", ink: "#ffffff", accent: "#ffd166" },
  kitchen: { label: "Kitchen", scene: "kitchen", ink: "#ffffff", accent: "#ffd166" },
  office: { label: "Office", scene: "office", ink: "#ffffff", accent: "#ffd166" },
  school: { label: "School", scene: "school classroom", ink: "#ffffff", accent: "#ffd166" },
};

export const EXPRESSIONS = {
  happy: { label: "Happy", eyes: "happy", smile: "big", mouth: 0.25 },
  laugh: { label: "Laughing", eyes: "happy", smile: "big", mouth: 0.9 },
  shocked: { label: "Shocked", eyes: "big", smile: "small", mouth: 1 },
  talk: { label: "Talking", mouth: 0.6 },
  sleepy: { label: "Sleepy", eyes: "sleepy", smile: "small", mouth: 0 },
  calm: { label: "Calm", mouth: 0 },
};

export const MOTIONS = {
  talk: "Talking",
  bounce: "Bounce",
  shake: "Shocked shake",
  zoom: "Zoom in",
  pop: "Text pop",
};

function fitText(ctx, str, { maxW, maxLines, size, minSize = 18, weight = 800, font }) {
  let s = size;
  for (; s >= minSize; s -= 2) {
    ctx.font = `${weight} ${s}px ${font}`;
    const lines = wrapLines(ctx, str, maxW);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxW)) return { size: s, lines };
  }
  ctx.font = `${weight} ${minSize}px ${font}`;
  return { size: minSize, lines: wrapLines(ctx, str, maxW).slice(0, maxLines) };
}

function wrapLines(ctx, text, maxW) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

// Draws a block of text; returns its height.
function textBlock(ctx, str, x, y, { maxW, maxLines = 4, size, weight = 800, color, align = "center", stroke = 0, strokeColor = "#000", shadow = false, highlight = null, lh = 1.18 }) {
  if (!str) return 0;
  const rtl = isRtl(str);
  const font = rtl ? URDU_FONT : UI_FONT;
  const fit = fitText(ctx, str, { maxW, maxLines, size: rtl ? size * 0.8 : size, weight: rtl ? 400 : weight, font });
  const lineH = fit.size * (rtl ? 1.9 : lh);
  ctx.save();
  ctx.font = `${rtl ? 400 : weight} ${fit.size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.direction = rtl ? "rtl" : "ltr";
  ctx.lineJoin = "round";
  fit.lines.forEach((ln, i) => {
    const ly = y + lineH * (i + 0.5);
    if (highlight) {
      const w = ctx.measureText(ln).width;
      const lx = align === "center" ? x - w / 2 : align === "left" ? x : x - w;
      ctx.fillStyle = highlight;
      ctx.fillRect(lx - fit.size * 0.22, ly - lineH * 0.46, w + fit.size * 0.44, lineH * 0.92);
    }
    if (shadow) { ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = fit.size * 0.25; ctx.shadowOffsetY = fit.size * 0.06; }
    if (stroke) { ctx.lineWidth = stroke; ctx.strokeStyle = strokeColor; ctx.strokeText(ln, x, ly); }
    ctx.fillStyle = color; ctx.fillText(ln, x, ly);
    ctx.shadowColor = "transparent";
  });
  ctx.restore();
  return lineH * fit.lines.length;
}

function background(ctx, W, H, theme, t) {
  const th = THEMES[theme] || THEMES.sunset;
  if (th.scene) {
    drawSet(ctx, W, H, th.scene, t);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "rgba(0,0,0,.45)"); g.addColorStop(0.45, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.35)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    return th;
  }
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, th.g[0]); g.addColorStop(1, th.g[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // soft shapes for depth
  ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(W * 0.85, H * 0.12, Math.min(W, H) * 0.28, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(W * 0.1, H * 0.9, Math.min(W, H) * 0.22, 0, 7); ctx.fill();
  ctx.restore();
  return th;
}

function actorFor(c, expr) {
  const e = EXPRESSIONS[expr] || EXPRESSIONS.happy;
  const a = profileToActor(c);
  if (e.eyes) a.eyes = e.eyes;
  if (e.smile) a.smile = e.smile;
  return { a, mouth: e.mouth };
}

// Characters standing on a baseline; motion adds per-frame movement.
function drawCast(ctx, chars, expr, cx, baseY, unit, t, motion) {
  const n = chars.length || 0;
  if (!n) return;
  const gap = unit * (n > 2 ? 0.42 : 0.5);
  chars.forEach((c, i) => {
    const { a, mouth } = actorFor(c, expr);
    let x = cx + (i - (n - 1) / 2) * gap;
    let y = baseY;
    let m = mouth;
    if (motion === "bounce") y -= Math.abs(Math.sin(t * Math.PI * 2 + i * 0.6)) * unit * 0.07;
    if (motion === "shake") x += Math.sin(t * 60 + i) * unit * 0.012;
    if (motion === "talk" || expr === "talk") m = 0.15 + Math.abs(Math.sin(t * 14 + i * 1.7)) * 0.85;
    drawActor(ctx, a, x, y, unit, { mouth: m, talking: motion === "talk", t: t * 3, facing: n > 1 ? (i < n / 2 ? 1 : -1) : 0 });
  });
}

// Static image post / quote / thumbnail. t lets GIFs reuse the same layout.
export function drawDesign(ctx, d, t = 0) {
  const { W, H } = SIZES[d.size] || SIZES.square;
  ctx.clearRect(0, 0, W, H);
  const motion = d.motion;
  let zoom = 1;
  if (motion === "zoom") zoom = 1 + 0.08 * Math.min(1, t * 1.4);
  ctx.save();
  if (zoom !== 1) { ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2); }
  const th = background(ctx, W, H, d.theme, t);
  const ink = th.ink, accent = th.accent;
  const pop = motion === "pop" ? Math.min(1, t * 2.2) : 1;
  const popS = motion === "pop" ? 0.6 + 0.4 * (1 - Math.pow(1 - pop, 3)) + Math.sin(pop * Math.PI) * 0.08 : 1;
  const chars = (d.chars || []).slice(0, 3);
  const wide = W > H;

  const head = (x, y, opts) => {
    ctx.save();
    if (popS !== 1) { ctx.translate(x, y); ctx.scale(popS, popS); ctx.translate(-x, -y); ctx.globalAlpha = pop; }
    const h = textBlock(ctx, d.headline, x, y, opts);
    ctx.restore();
    return h;
  };

  if (d.layout === "quote") {
    ctx.fillStyle = accent; ctx.globalAlpha = 0.9;
    ctx.font = `900 ${W * 0.22}px Georgia, serif`; ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText("\u201C", W * 0.08, H * 0.06); ctx.globalAlpha = 1;
    const top = H * (chars.length ? 0.2 : 0.28);
    const hh = head(W / 2, top, { maxW: W * 0.8, maxLines: 6, size: W * 0.075, weight: 700, color: ink, lh: 1.25 });
    textBlock(ctx, d.sub, W / 2, top + hh + H * 0.03, { maxW: W * 0.75, maxLines: 3, size: W * 0.036, weight: 500, color: ink });
    if (chars.length) drawCast(ctx, chars.slice(0, 1), d.expr, W * 0.8, H * 0.97, Math.min(W, H) * 0.42, t, motion);
  } else if (d.layout === "thumb" || wide) {
    const unit = H * 0.95;
    drawCast(ctx, chars, d.expr, W * 0.72, H * 1.02, unit, t, motion);
    const hh = head(W * 0.05, H * 0.14, { maxW: W * 0.5, maxLines: 4, size: H * 0.13, weight: 900, color: "#111", align: "left", highlight: accent, lh: 1.12 });
    textBlock(ctx, d.sub, W * 0.05, H * 0.14 + hh + H * 0.04, { maxW: W * 0.46, maxLines: 2, size: H * 0.05, weight: 600, color: ink, align: "left", shadow: true });
  } else {
    const hh = head(W / 2, H * 0.07, { maxW: W * 0.86, maxLines: 3, size: W * 0.085, weight: 900, color: ink, shadow: true, stroke: th.scene ? W * 0.012 : 0, strokeColor: "rgba(0,0,0,.55)" });
    textBlock(ctx, d.sub, W / 2, H * 0.07 + hh + H * 0.015, { maxW: W * 0.8, maxLines: 2, size: W * 0.04, weight: 500, color: ink, shadow: true });
    drawCast(ctx, chars, d.expr, W / 2, H * 0.97, Math.min(W, H * 0.8) * (chars.length > 2 ? 0.62 : 0.72), t, motion);
  }
  ctx.restore();
  if (d.handle) {
    ctx.save();
    ctx.font = `600 ${Math.min(W, H) * 0.028}px ${UI_FONT}`;
    ctx.textAlign = "right"; ctx.textBaseline = "bottom";
    const tw = ctx.measureText(d.handle).width, pad = Math.min(W, H) * 0.018;
    ctx.fillStyle = "rgba(0,0,0,.45)";
    ctx.beginPath(); ctx.roundRect(W - tw - pad * 3.2, H - pad * 4.2, tw + pad * 2.2, pad * 2.6, pad * 1.3); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillText(d.handle, W - pad * 2.1, H - pad * 1.95);
    ctx.restore();
  }
}

export function designSize(d) { return SIZES[d.size] || SIZES.square; }

export async function designPng(d) {
  const { W, H } = designSize(d);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  drawDesign(c.getContext("2d"), d, 0.6);
  return new Promise((r) => c.toBlob(r, "image/png"));
}

// Animated GIF of a design (loops). Uses one shared palette.
export async function designGif(d, { width = 480, seconds = 2.4, fps = 12, onProgress } = {}) {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const { W, H } = designSize(d);
  const big = document.createElement("canvas"); big.width = W; big.height = H;
  const b = big.getContext("2d");
  const w = width, h = Math.round((H / W) * width);
  const sm = document.createElement("canvas"); sm.width = w; sm.height = h;
  const s = sm.getContext("2d", { willReadFrequently: true });
  const frames = Math.round(seconds * fps);
  const at = (i) => (d.motion === "pop" || d.motion === "zoom" ? (i / frames) * seconds : i / frames);
  const samples = [];
  for (let i = 0; i < 4; i++) { drawDesign(b, d, at(Math.floor((frames * i) / 4))); s.drawImage(big, 0, 0, w, h); samples.push(s.getImageData(0, 0, w, h).data); }
  const merged = new Uint8ClampedArray(samples.reduce((n, x) => n + x.length, 0));
  let off = 0; for (const x of samples) { merged.set(x, off); off += x.length; }
  const palette = quantize(merged, 256);
  const gif = GIFEncoder();
  for (let i = 0; i < frames; i++) {
    drawDesign(b, d, at(i));
    s.drawImage(big, 0, 0, w, h);
    gif.writeFrame(applyPalette(s.getImageData(0, 0, w, h).data, palette), w, h, { palette: i === 0 ? palette : undefined, delay: 1000 / fps });
    if (i % 4 === 0) { onProgress?.(i / frames); await new Promise((r) => setTimeout(r, 0)); }
  }
  gif.finish(); onProgress?.(1);
  return new Blob([gif.bytes()], { type: "image/gif" });
}

// ---------- WhatsApp stickers: 512x512, transparent, white outline ----------
export function drawSticker(ctx, st, size = 512) {
  const S = size;
  ctx.clearRect(0, 0, S, S);
  const layer = document.createElement("canvas"); layer.width = S; layer.height = S;
  const l = layer.getContext("2d");
  const hasText = !!st.text;
  const { a, mouth } = actorFor(st.char, st.expr);
  const unit = S * (hasText ? 0.78 : 0.95);
  drawActor(l, a, S / 2, S * (hasText ? 0.72 : 0.96), unit, { mouth, t: 0, shadow: false });
  // remove the floor shadow so the outline hugs the character
  if (hasText) {
    const rtl = isRtl(st.text);
    const font = rtl ? URDU_FONT : UI_FONT;
    const fit = fitText(l, st.text, { maxW: S * 0.9, maxLines: 2, size: rtl ? S * 0.11 : S * 0.13, minSize: 30, weight: rtl ? 700 : 900, font });
    const lineH = fit.size * (rtl ? 1.6 : 1.05);
    const y0 = S * 0.975 - lineH * fit.lines.length;
    l.font = `${rtl ? 700 : 900} ${fit.size}px ${font}`;
    l.textAlign = "center"; l.textBaseline = "middle"; l.direction = rtl ? "rtl" : "ltr"; l.lineJoin = "round";
    fit.lines.forEach((ln, i) => {
      const y = y0 + lineH * (i + 0.5);
      l.lineWidth = fit.size * 0.22; l.strokeStyle = "#111"; l.strokeText(ln, S / 2, y);
      l.fillStyle = st.color || "#ffffff"; l.fillText(ln, S / 2, y);
    });
  }
  // white die-cut outline: stamp a white silhouette around the layer
  const sil = document.createElement("canvas"); sil.width = S; sil.height = S;
  const si = sil.getContext("2d");
  si.drawImage(layer, 0, 0);
  si.globalCompositeOperation = "source-in"; si.fillStyle = "#fff"; si.fillRect(0, 0, S, S);
  const r = S * 0.018;
  for (let k = 0; k < 16; k++) { const an = (k / 16) * Math.PI * 2; ctx.drawImage(sil, Math.cos(an) * r, Math.sin(an) * r); }
  ctx.drawImage(layer, 0, 0);
}

export async function stickerWebp(st) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 512;
  drawSticker(c.getContext("2d"), st, 512);
  // WhatsApp wants static stickers under 100 KB
  for (const q of [0.9, 0.75, 0.6, 0.45]) {
    const b = await new Promise((r) => c.toBlob(r, "image/webp", q));
    if (b && b.type === "image/webp" && b.size < 100 * 1024) return b;
    if (b && b.type !== "image/webp") return new Promise((r) => c.toBlob(r, "image/png"));
  }
  return new Promise((r) => c.toBlob(r, "image/webp", 0.35));
}

export async function trayPng(st) {
  const big = document.createElement("canvas"); big.width = 512; big.height = 512;
  drawSticker(big.getContext("2d"), { ...st, text: "" }, 512);
  const c = document.createElement("canvas"); c.width = 96; c.height = 96;
  c.getContext("2d").drawImage(big, 0, 0, 96, 96);
  return new Promise((r) => c.toBlob(r, "image/png"));
}

// ---------- tiny ZIP writer (stored, no compression) ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

export async function makeZip(files) {
  const enc = new TextEncoder();
  const parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const data = new Uint8Array(await (f.blob || new Blob([f.text || ""])).arrayBuffer());
    const name = enc.encode(f.name);
    const crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(8, 0, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
    lh.setUint16(26, name.length, true);
    parts.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
    ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const csize = central.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, csize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: "application/zip" });
}
