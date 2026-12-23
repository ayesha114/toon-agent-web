// Image posts, GIFs and WhatsApp stickers drawn on canvas with the same cartoon characters.
import { drawSet, drawActor, profileToActor } from "./cartoon";
import { MOODS, moodFromText } from "./mood";
import { isProduce } from "./produce";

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

export const EXPRESSIONS = { auto: { label: "Match the text" }, ...MOODS };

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

// "auto" reads the feeling from the caption text
export function resolveExpr(expr, ...texts) {
  if (expr && expr !== "auto" && MOODS[expr]) return expr;
  return moodFromText(...texts) || "happy";
}

function actorFor(c, expr) {
  const e = MOODS[expr] || MOODS.happy;
  const a = profileToActor(c);
  if (e.eyes) a.eyes = e.eyes;
  if (e.smile) a.smile = e.smile;
  return { a, mouth: e.mouth ?? 0, mood: e.mood || null };
}

// Characters standing on a baseline; motion adds per-frame movement.
function drawCast(ctx, chars, expr, cx, baseY, unit, t, motion) {
  const n = chars.length || 0;
  if (!n) return;
  const gap = unit * (n > 2 ? 0.42 : 0.5);
  chars.forEach((c, i) => {
    const { a, mouth, mood } = actorFor(c, expr);
    let x = cx + (i - (n - 1) / 2) * gap;
    let y = baseY;
    let m = mouth;
    if (motion === "bounce") y -= Math.abs(Math.sin(t * Math.PI * 2 + i * 0.6)) * unit * 0.07;
    if (motion === "shake") x += Math.sin(t * 60 + i) * unit * 0.012;
    if (motion === "talk" || expr === "talk") m = 0.15 + Math.abs(Math.sin(t * 14 + i * 1.7)) * 0.85;
    drawActor(ctx, a, x, y, unit, { mouth: m, talking: motion === "talk", t: t * 3, facing: n > 1 ? (i < n / 2 ? 1 : -1) : 0, mood });
  });
}

export const TEMPLATES = {
  bottom: "Bold bottom",
  banner: "Top banner",
  quote: "Quote",
  thumb: "Thumbnail",
  clean: "Picture only",
};

export const FILTERS = {
  none: { label: "Original", css: "none" },
  vivid: { label: "Vivid", css: "saturate(1.35) contrast(1.08)" },
  warm: { label: "Warm", css: "sepia(.25) saturate(1.2) brightness(1.03)" },
  cool: { label: "Cool", css: "hue-rotate(-12deg) saturate(1.1)" },
  bw: { label: "B&W", css: "grayscale(1) contrast(1.1)" },
};

function drawCover(ctx, img, W, H, zoom = 1, filter = "none", focusY = 0.45) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const s = Math.max(W / iw, H / ih) * zoom;
  const dw = iw * s, dh = ih * s;
  ctx.save();
  ctx.filter = FILTERS[filter]?.css || "none";
  ctx.drawImage(img, (W - dw) / 2, (H - dh) * focusY, dw, dh);
  ctx.restore();
}

function measureText(ctx, str, opts) {
  if (!str) return 0;
  const rtl = isRtl(str);
  const font = rtl ? URDU_FONT : UI_FONT;
  const fit = fitText(ctx, str, { maxW: opts.maxW, maxLines: opts.maxLines || 4, size: rtl ? opts.size * 0.8 : opts.size, weight: rtl ? 400 : opts.weight || 800, font });
  return fit.size * (rtl ? 1.9 : opts.lh || 1.18) * fit.lines.length;
}

// Image post, banner, quote, thumbnail. t lets GIFs reuse the same layout.
export function drawDesign(ctx, d, t = 0) {
  const { W, H } = designSize(d);
  ctx.clearRect(0, 0, W, H);
  const tpl = d.template || "bottom";
  const motion = d.motion;
  const th = THEMES[d.theme] || THEMES.sunset;
  const accent = d.accent || th.accent || "#f5a524";
  const zoom = motion === "zoom" ? 1 + 0.1 * Math.min(1, t / 2.4) : 1;
  const m = Math.min(W, H);
  const pop = motion === "pop" ? Math.min(1, t * 2.2) : 1;
  const popS = motion === "pop" ? 0.6 + 0.4 * (1 - Math.pow(1 - pop, 3)) + Math.sin(pop * Math.PI) * 0.08 : 1;
  const shakeX = motion === "shake" ? Math.sin(t * 60) * m * 0.006 : 0;
  const chars = (d.chars || []).slice(0, 3);
  d = { ...d, expr: resolveExpr(d.expr, d.headline, d.sub, d.english) };

  // 1) picture
  ctx.save();
  ctx.translate(shakeX, 0);
  if (d.photo) {
    drawCover(ctx, d.photo, W, H, zoom * (d.photoZoom || 1), d.filter, d.focusY ?? 0.45);
  } else {
    if (zoom !== 1) { ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2); }
    background(ctx, W, H, d.theme, t);
    const wide = W > H;
    if (tpl === "thumb" || wide) drawCast(ctx, chars, d.expr, W * 0.72, H * 1.02, H * 0.95, t, motion);
    else if (tpl === "quote") { if (chars.length) drawCast(ctx, chars.slice(0, 1), d.expr, W * 0.8, H * 0.97, m * 0.42, t, motion); }
    else if (tpl === "banner") drawCast(ctx, chars, d.expr, W / 2, H * 0.98, Math.min(W, H * 0.7) * (chars.length > 2 ? 0.6 : 0.7), t, motion);
    else if (tpl === "bottom") drawCast(ctx, chars, d.expr, W / 2, H * 0.7, Math.min(W, H * 0.62) * (chars.length > 2 ? 0.58 : 0.68), t, motion);
    else drawCast(ctx, chars, d.expr, W / 2, H * 0.97, Math.min(W, H * 0.8) * 0.72, t, motion);
  }
  ctx.restore();

  const head = (x, y, opts) => {
    ctx.save();
    if (popS !== 1) { ctx.translate(x, y); ctx.scale(popS, popS); ctx.translate(-x, -y); ctx.globalAlpha = pop; }
    const h = textBlock(ctx, d.headline, x, y, opts);
    ctx.restore();
    return h;
  };

  // 2) text treatment
  if (tpl === "bottom") {
    const g = ctx.createLinearGradient(0, H * 0.42, 0, H);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.45, "rgba(0,0,0,.55)"); g.addColorStop(1, "rgba(0,0,0,.88)");
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.42, W, H * 0.58);
    const hOpts = { maxW: W * 0.86, maxLines: 3, size: W * 0.08, weight: 900, color: "#ffffff", lh: 1.1 };
    const sOpts = { maxW: W * 0.82, maxLines: 2, size: W * 0.036, weight: 500, color: "rgba(255,255,255,.85)" };
    const hh = measureText(ctx, d.headline, hOpts), sh = measureText(ctx, d.sub, sOpts);
    const bottomPad = H * (d.handle ? 0.11 : 0.07);
    const y0 = H - bottomPad - sh - (sh ? H * 0.015 : 0) - hh;
    ctx.fillStyle = accent; ctx.fillRect(W / 2 - W * 0.05, y0 - H * 0.03, W * 0.1, Math.max(4, H * 0.006));
    head(W / 2, y0, hOpts);
    textBlock(ctx, d.sub, W / 2, y0 + hh + H * 0.015, sOpts);
  } else if (tpl === "banner") {
    const hOpts = { maxW: W * 0.86, maxLines: 3, size: W * 0.072, weight: 900, color: "#111111", lh: 1.1 };
    const sOpts = { maxW: W * 0.8, maxLines: 2, size: W * 0.032, weight: 600, color: "rgba(17,17,17,.75)" };
    const hh = measureText(ctx, d.headline, hOpts), sh = measureText(ctx, d.sub, sOpts);
    const bandH = H * 0.06 + hh + (sh ? sh + H * 0.015 : 0) + H * 0.05;
    ctx.fillStyle = accent; ctx.fillRect(0, 0, W, bandH);
    ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(0, bandH, W, Math.max(3, H * 0.004));
    head(W / 2, H * 0.06, hOpts);
    textBlock(ctx, d.sub, W / 2, H * 0.06 + hh + H * 0.015, sOpts);
  } else if (tpl === "quote") {
    ctx.fillStyle = "rgba(10,10,12,.55)"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = accent; ctx.font = `900 ${m * 0.24}px Georgia, serif`; ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillText("\u201C", W / 2, H * 0.1);
    const hOpts = { maxW: W * 0.78, maxLines: 6, size: W * 0.068, weight: 700, color: "#ffffff", lh: 1.28 };
    const hh = measureText(ctx, d.headline, hOpts);
    const y0 = H * 0.5 - hh / 2;
    head(W / 2, y0, hOpts);
    if (d.sub) { ctx.fillStyle = accent; ctx.fillRect(W / 2 - W * 0.04, y0 + hh + H * 0.03, W * 0.08, Math.max(3, H * 0.004)); }
    textBlock(ctx, d.sub ? `\u2014 ${d.sub}` : "", W / 2, y0 + hh + H * 0.05, { maxW: W * 0.7, maxLines: 2, size: W * 0.032, weight: 500, color: "rgba(255,255,255,.85)" });
  } else if (tpl === "thumb") {
    const g = ctx.createLinearGradient(0, 0, W * 0.65, 0);
    g.addColorStop(0, "rgba(0,0,0,.7)"); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const hh = head(W * 0.05, H * 0.12, { maxW: W * 0.5, maxLines: 4, size: H * 0.14, weight: 900, color: "#111111", align: "left", highlight: accent, lh: 1.12 });
    textBlock(ctx, d.sub, W * 0.05, H * 0.12 + hh + H * 0.04, { maxW: W * 0.46, maxLines: 2, size: H * 0.055, weight: 700, color: "#ffffff", align: "left", shadow: true });
  }

  if (d.handle) {
    ctx.save();
    ctx.font = `600 ${m * 0.026}px ${UI_FONT}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const tw = ctx.measureText(d.handle).width, pad = m * 0.018;
    const cx = tpl === "thumb" ? W - tw / 2 - pad * 2.5 : W / 2, cy = H - pad * 2.6;
    ctx.fillStyle = "rgba(0,0,0,.5)";
    ctx.beginPath(); ctx.roundRect(cx - tw / 2 - pad, cy - pad * 1.2, tw + pad * 2, pad * 2.4, pad * 1.2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillText(d.handle, cx, cy);
    ctx.restore();
  }
}

export function designSize(d) { return d.template === "thumb" ? SIZES.thumb : SIZES[d.size] || SIZES.square; }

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
export const STICKER_MOTIONS = { bounce: "Bounce", talk: "Talking", shake: "Shake", wiggle: "Wiggle", pulse: "Heartbeat", pop: "Pop in" };

function outlined(S, draw) {
  const layer = document.createElement("canvas"); layer.width = S; layer.height = S;
  draw(layer.getContext("2d"));
  const out = document.createElement("canvas"); out.width = S; out.height = S;
  const o = out.getContext("2d");
  const sil = document.createElement("canvas"); sil.width = S; sil.height = S;
  const si = sil.getContext("2d");
  si.drawImage(layer, 0, 0);
  si.globalCompositeOperation = "source-in"; si.fillStyle = "#fff"; si.fillRect(0, 0, S, S);
  const r = S * 0.018;
  for (let k = 0; k < 12; k++) { const an = (k / 12) * Math.PI * 2; o.drawImage(sil, Math.cos(an) * r, Math.sin(an) * r); }
  o.drawImage(layer, 0, 0);
  return out;
}

// st: { char | img, expr, text, roman, english, motion, t (0..1 loop position) }
export function drawSticker(ctx, st, size = 512, cache = null) {
  const S = size;
  ctx.clearRect(0, 0, S, S);
  const hasText = !!st.text;
  const p = st.t ?? 0.3; // loop position 0..1
  const motion = st.motion;
  const img = st.img;
  // the character only changes per frame when it talks; otherwise draw it once and move it
  const reuse = cache && cache.ch && motion !== "talk";
  const ch = reuse ? cache.ch : outlined(S, (l) => {
    if (img) {
      const box = S * (hasText ? 0.72 : 0.9);
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      const k = Math.min(box / iw, box / ih);
      const w = iw * k, h = ih * k;
      l.drawImage(img, (S - w) / 2, S * (hasText ? 0.04 : 0.05) + (box - h) / 2, w, h);
    } else {
      const { a, mouth, mood } = actorFor(st.char, resolveExpr(st.expr, st.text, st.roman, st.english));
      const talking = motion === "talk";
      const m = talking ? 0.15 + Math.abs(Math.sin(p * Math.PI * 6)) * 0.85 : mouth;
      // fruits fit whole; people are framed from the chest up so the face reads at sticker size
      const produce = isProduce(a.species);
      const unit = S * (produce ? (hasText ? 0.74 : 0.9) : hasText ? 1.05 : 1.2);
      const baseY = S * (produce ? (hasText ? 0.7 : 0.93) : hasText ? 0.98 : 1.1);
      drawActor(l, a, S / 2, baseY, unit, { mouth: m, t: motion ? p * 2.4 : 0.3, shadow: false, mood, talking });
    }
  });
  if (cache) cache.ch = ch;
  // character movement
  const cy = S * (hasText ? 0.4 : 0.5);
  ctx.save();
  let dx = 0, dy = 0, rot = 0, sc = 1;
  const wave = Math.sin(p * Math.PI * 2);
  if (motion === "bounce") dy = -Math.abs(Math.sin(p * Math.PI * 2)) * S * 0.06;
  if (motion === "shake") dx = Math.sin(p * Math.PI * 16) * S * 0.015;
  if (motion === "wiggle") rot = wave * 0.12;
  if (motion === "pulse") sc = 1 + Math.max(0, Math.sin(p * Math.PI * 4)) * 0.07;
  if (motion === "pop") sc = Math.min(1, 0.4 + p * 2.4) + (p < 0.4 ? Math.sin((p / 0.4) * Math.PI) * 0.12 : 0);
  ctx.translate(S / 2 + dx, cy + dy); ctx.rotate(rot); ctx.scale(sc, sc); ctx.translate(-S / 2, -cy);
  ctx.drawImage(ch, 0, 0);
  ctx.restore();
  if (hasText) {
    const tx = cache?.tx || outlined(S, (l) => {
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
    });
    if (cache) cache.tx = tx;
    ctx.save();
    if (motion) {
      // text pops in during the first part of the loop, then gently breathes
      const tp = Math.min(1, p * 3);
      const ts = (motion === "pop" ? 0.3 + 0.7 * tp : 1) + Math.sin(p * Math.PI * 2) * 0.03;
      ctx.translate(S / 2, S * 0.88); ctx.scale(ts, ts); ctx.translate(-S / 2, -S * 0.88);
    }
    ctx.drawImage(tx, 0, 0);
    ctx.restore();
  }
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


// Removes a plain (near-white or flat) background by flood-filling from the edges. Returns a canvas, trimmed.
export function cutOut(img, tolerance = 38) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const k = Math.min(1, 640 / Math.max(iw, ih));
  const w = Math.round(iw * k), h = Math.round(ih * k);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(img, 0, 0, w, h);
  const id = x.getImageData(0, 0, w, h), px = id.data;
  // background colour = average of the four corners
  const corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([cx, cy]) => (cy * w + cx) * 4);
  const bg = [0, 1, 2].map((ch) => corners.reduce((n, i) => n + px[i + ch], 0) / 4);
  const seen = new Uint8Array(w * h);
  let removed = 0;
  const stack = [];
  for (let i = 0; i < w; i++) stack.push(i, (h - 1) * w + i);
  for (let j = 0; j < h; j++) stack.push(j * w, j * w + w - 1);
  const near = (i) => Math.abs(px[i * 4] - bg[0]) + Math.abs(px[i * 4 + 1] - bg[1]) + Math.abs(px[i * 4 + 2] - bg[2]) < tolerance * 3;
  while (stack.length) {
    const i = stack.pop();
    if (seen[i] || !near(i)) continue;
    seen[i] = 1; px[i * 4 + 3] = 0; removed++;
    const cx = i % w, cy = (i / w) | 0;
    if (cx > 0) stack.push(i - 1); if (cx < w - 1) stack.push(i + 1);
    if (cy > 0) stack.push(i - w); if (cy < h - 1) stack.push(i + w);
  }
  // busy background: nothing sensible to remove, use a round crop instead
  if (removed < w * h * 0.06) {
    const r = document.createElement("canvas"); const side = Math.min(iw, ih) * k;
    r.width = side; r.height = side;
    const rx = r.getContext("2d");
    rx.beginPath(); rx.arc(side / 2, side / 2, side / 2, 0, 7); rx.clip();
    rx.drawImage(img, (w - side) / 2 / k, (h - side) / 2 / k, side / k, side / k, 0, 0, side, side);
    return r;
  }
  // soften the edge by one pixel
  for (let i = 0; i < w * h; i++) if (!seen[i] && px[i * 4 + 3] && ((i % w > 0 && seen[i - 1]) || (i % w < w - 1 && seen[i + 1]) || seen[i - w] || seen[i + w])) px[i * 4 + 3] = 170;
  x.putImageData(id, 0, 0);
  // trim
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (px[(j * w + i) * 4 + 3]) { if (i < minX) minX = i; if (i > maxX) maxX = i; if (j < minY) minY = j; if (j > maxY) maxY = j; }
  if (maxX <= minX || maxY <= minY) return c;
  const out = document.createElement("canvas"); out.width = maxX - minX + 1; out.height = maxY - minY + 1;
  out.getContext("2d").drawImage(c, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

export function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

// Shrinks an uploaded file to a data URL (used for AI references, max side px).
export async function fileToDataUrl(file, max = 1600) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.9);
}

export async function shrinkDataUrl(src, max = 500) {
  const img = await loadImage(src);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}


// ---------- animated stickers: WhatsApp animated WebP + transparent GIF ----------
function riffChunks(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const out = [];
  let o = 12;
  while (o + 8 <= u8.length) {
    const id = String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]);
    const size = dv.getUint32(o + 4, true);
    out.push({ id, bytes: u8.subarray(o, o + 8 + size + (size & 1)) });
    o += 8 + size + (size & 1);
  }
  return out;
}
const u24 = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255];
function chunk(id, payload) {
  const n = payload.length;
  const head = new Uint8Array(8);
  for (let i = 0; i < 4; i++) head[i] = id.charCodeAt(i);
  new DataView(head.buffer).setUint32(4, n, true);
  return n & 1 ? [head, payload, new Uint8Array(1)] : [head, payload];
}

export async function stickerFrames(st, { frames = 20, size = 512 } = {}) {
  const c = document.createElement("canvas"); c.width = size; c.height = size;
  const x = c.getContext("2d", { willReadFrequently: true });
  const cache = {};
  const out = [];
  for (let i = 0; i < frames; i++) { drawSticker(x, { ...st, t: i / frames }, size, cache); out.push(x.getImageData(0, 0, size, size)); if (i % 6 === 0) await new Promise((r) => setTimeout(r, 0)); }
  return out;
}

// WhatsApp: 512x512, under 500 KB, loops, at least 8 ms a frame.
export async function animatedStickerWebp(st, { frames = 20, fps = 10 } = {}) {
  const S = 512;
  const imgs = await stickerFrames(st, { frames, size: S });
  const c = document.createElement("canvas"); c.width = S; c.height = S;
  const x = c.getContext("2d");
  for (const q of [0.6, 0.42, 0.3]) {
    const parts = [];
    for (const im of imgs) {
      x.clearRect(0, 0, S, S); x.putImageData(im, 0, 0);
      const b = await new Promise((r) => c.toBlob(r, "image/webp", q));
      if (!b || b.type !== "image/webp") throw new Error("This browser can't make WebP stickers. Use Chrome or Edge.");
      const data = riffChunks(new Uint8Array(await b.arrayBuffer())).filter((k) => ["ALPH", "VP8 ", "VP8L"].includes(k.id)).map((k) => k.bytes);
      const len = data.reduce((n, d) => n + d.length, 0);
      const pay = new Uint8Array(16 + len);
      pay.set([...u24(0), ...u24(0), ...u24(S - 1), ...u24(S - 1), ...u24(Math.round(1000 / fps)), 0b11], 0);
      let o = 16; for (const d of data) { pay.set(d, o); o += d.length; }
      parts.push(...chunk("ANMF", pay));
    }
    const vp8x = chunk("VP8X", new Uint8Array([0x12, 0, 0, 0, ...u24(S - 1), ...u24(S - 1)]));
    const anim = chunk("ANIM", new Uint8Array([0, 0, 0, 0, 0, 0]));
    const body = [...vp8x, ...anim, ...parts];
    const total = 4 + body.reduce((n, p) => n + p.length, 0);
    const head = new Uint8Array(12);
    head.set([82, 73, 70, 70]); new DataView(head.buffer).setUint32(4, total, true); head.set([87, 69, 66, 80], 8);
    const blob = new Blob([head, ...body], { type: "image/webp" });
    if (blob.size < 500 * 1024) return blob;
  }
  throw new Error("Sticker is too detailed for WhatsApp's 500 KB limit. Try shorter text or a simpler picture.");
}

export async function animatedStickerGif(st, { frames = 20, fps = 10, size = 320 } = {}) {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const imgs = await stickerFrames(st, { frames, size });
  // sample every 4th frame for the shared palette
  const sample = imgs.filter((_, i) => i % 4 === 0);
  const all = new Uint8ClampedArray(sample.reduce((n, im) => n + im.data.length, 0));
  let o = 0; for (const im of sample) { all.set(im.data, o); o += im.data.length; }
  const palette = quantize(all, 256, { format: "rgba4444", oneBitAlpha: true });
  const ti = palette.findIndex((p) => p[3] === 0);
  const gif = GIFEncoder();
  imgs.forEach((im, i) => gif.writeFrame(applyPalette(im.data, palette, "rgba4444"), size, size, { palette: i === 0 ? palette : undefined, delay: 1000 / fps, transparent: ti >= 0, transparentIndex: Math.max(0, ti), dispose: 2 }));
  gif.finish();
  return new Blob([gif.bytes()], { type: "image/gif" });
}
