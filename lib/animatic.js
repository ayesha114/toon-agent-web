import { moodFromText } from "./mood";
import { makeActors, drawSet, drawActor } from "./cartoon";
import { sceneItems } from "./voices";

// Free in-browser video: animated caption-style short built from the script.
// Draws on a <canvas>; exports MP4/WebM with MediaRecorder and GIF with gifenc.

const PALETTES = {
  funny: [["#2a1a12", "#5a3218"], ["#e8a25c", "#d9674a"]],
  informative: [["#0f1b1f", "#16343a"], ["#5fb3b3", "#3d7f9a"]],
  emotional: [["#1a1218", "#3a1f2e"], ["#c98aa0", "#8f5a78"]],
};

const URDU_FONT = '"Noto Nastaliq Urdu", serif';
const UI_FONT = '"Inter", system-ui, sans-serif';

export function buildPlan(script, { mode = "funny", language = "urdu", aspect = "9:16", handle = "", style = "captions", voices = null, cast = null, pictures = null } = {}) {
  const segs = [];
  let li = 0;
  let t = 0;
  const push = (seg, dur) => { segs.push({ ...seg, start: t, dur }); t += dur; };
  push({ type: "title", title: script.title || "", hook: script.hook || "" }, 3);
  (script.scenes || []).forEach((sc, si) => {
    sceneItems(sc).forEach((l) => {
      const words = (l.roman || l.text || "").split(/\s+/).length;
      const v = voices?.[li++] || null;
      const dur = v ? v.dur + 0.6 : Math.min(7, Math.max(3, words * 0.5 + 1));
      push({ type: "line", scene: si + 1, total: script.scenes.length, setting: sc.setting || "", speaker: l.speaker, text: l.text, roman: l.roman, english: l.english, voice: v, narr: !!l.narr, camera: sc.camera || "", sceneSpeakers: [...new Set((sc.lines || []).map((x) => x.speaker))] }, dur);
    });
  });
  push({ type: "end", handle }, 2.5);
  const [W, H] = aspect === "16:9" ? [1280, 720] : aspect === "1:1" ? [960, 960] : [720, 1280];
  const actors = style === "cartoon" ? makeActors(script, cast) : [];
  return { segs, duration: t, W, H, mode, style, actors, pictures, rtl: language !== "english", pal: PALETTES[mode] || PALETTES.funny };
}

export async function loadFonts() {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all([
    document.fonts.load(`48px ${URDU_FONT}`, "اردو"),
    document.fonts.load(`600 48px ${UI_FONT}`),
    document.fonts.load(`400 48px ${UI_FONT}`),
  ]).catch(() => {});
}

const ease = (x) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);

function wrap(ctx, text, maxW) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? cur + " " + w : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawBg(ctx, plan, t) {
  const { W, H, pal } = plan;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, pal[0][0]);
  g.addColorStop(1, pal[0][1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // two slow drifting light orbs
  const orbs = [
    [0.25 + 0.12 * Math.sin(t * 0.25), 0.3 + 0.08 * Math.cos(t * 0.2), pal[1][0]],
    [0.75 + 0.1 * Math.cos(t * 0.18), 0.72 + 0.1 * Math.sin(t * 0.22), pal[1][1]],
  ];
  ctx.globalCompositeOperation = "screen";
  for (const [x, y, c] of orbs) {
    const r = Math.max(W, H) * 0.55;
    const rg = ctx.createRadialGradient(x * W, y * H, 0, x * W, y * H, r);
    rg.addColorStop(0, c + "55");
    rg.addColorStop(1, c + "00");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.globalCompositeOperation = "source-over";
  // vignette
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

function text(ctx, str, x, y, { size, weight = 400, color = "#fff", font = UI_FONT, align = "center", rtl = false, alpha = 1 }) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
  ctx.restore();
}

function block(ctx, str, cx, cy, maxW, opt) {
  ctx.save();
  ctx.font = `${opt.weight || 400} ${opt.size}px ${opt.font || UI_FONT}`;
  const lines = wrap(ctx, str, maxW);
  ctx.restore();
  const lh = opt.size * (opt.lh || 1.3);
  const top = cy - ((lines.length - 1) * lh) / 2;
  lines.forEach((ln, i) => text(ctx, ln, cx, top + i * lh, opt));
  return lines.length * lh;
}

function drawCartoon(ctx, plan, t, seg, lt, a) {
  const { W, H, rtl } = plan;
  const s = Math.min(W, H) / 720;
  if (seg.type !== "line") {
    drawBg(ctx, plan, t);
    return false;
  }
  // gentle camera push-in per line
  const zoom = 1 + Math.min(lt / seg.dur, 1) * 0.04;
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2);
  const floorY = drawSet(ctx, W, H, seg.setting, t);
  const names = seg.sceneSpeakers.slice(0, 3);
  plan.actors.forEach((ac) => { if (!names.includes(ac.name) && names.length < 2) names.push(ac.name); });
  names.sort((x, y) => plan.actors.findIndex((ac) => ac.name === x) - plan.actors.findIndex((ac) => ac.name === y));
  const shown = names.map((n) => plan.actors.find((ac) => ac.name === n) || { name: n, skin: "#d9a074", cloth: "#4f7cb3", hair: "#1f1a17", scarf: "#d07a8c" }).slice(0, 3);
  const u = Math.min(W * (shown.length > 2 ? 0.62 : shown.length === 2 ? 0.85 : 1.0), H * 0.62);
  shown.forEach((ac, i) => {
    const x = W * (shown.length === 1 ? 0.5 : shown.length === 2 ? 0.3 + i * 0.4 : 0.2 + i * 0.3);
    const talking = ac.name === seg.speaker;
    let mouth = 0;
    if (talking) {
      const vt = lt - 0.25;
      if (seg.voice && vt >= 0 && vt < seg.voice.dur) mouth = seg.voice.env[Math.floor(vt * 30)] || 0;
      else if (!seg.voice && vt >= 0 && vt < seg.dur - 0.6) mouth = 0.35 + 0.35 * Math.sin(vt * 18);
    }
    // the speaker shows the feeling of their line; everyone laughs at a joke
    const lineMood = seg.narr ? null : moodFromText(seg.english, seg.roman, seg.text);
    const mood = talking ? lineMood : lineMood === "laugh" ? "laugh" : lineMood === "angry" || lineMood === "shocked" ? "worried" : null;
    const look = mood === "laugh" ? { ...ac, eyes: "happy" } : mood === "shocked" || mood === "worried" ? { ...ac, eyes: "big" } : mood === "sleepy" ? { ...ac, eyes: "sleepy" } : ac;
    drawActor(ctx, look, x, H * (rtl ? 0.8 : 0.84), u, { mouth, talking, t, facing: x < W / 2 ? 1 : -1, mood });
  });
  ctx.restore();
  // subtitle band
  const bandH = rtl ? 210 * s : 140 * s;
  const g = ctx.createLinearGradient(0, H - bandH - 40 * s, 0, H);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.35, "rgba(0,0,0,.6)"); g.addColorStop(1, "rgba(0,0,0,.8)");
  ctx.fillStyle = g; ctx.fillRect(0, H - bandH - 40 * s, W, bandH + 40 * s);
  text(ctx, seg.narr ? "NARRATOR" : seg.speaker || "", W / 2, H - bandH + 4 * s, { size: 20 * s, weight: 600, color: seg.narr ? "#9fd3ff" : "#ffd479", alpha: a });
  if (rtl) {
    block(ctx, seg.text, W / 2, H - bandH * 0.55, W * 0.88, { size: 32 * s, font: URDU_FONT, rtl: true, lh: 1.8, alpha: a });
    block(ctx, seg.roman, W / 2, H - 34 * s, W * 0.88, { size: 20 * s, weight: 500, color: "rgba(255,255,255,.85)", alpha: a });
  } else {
    block(ctx, seg.text, W / 2, H - bandH * 0.45, W * 0.88, { size: 32 * s, weight: 600, lh: 1.25, alpha: a });
  }
  return true;
}

// "AI pictures" style: one AI picture per scene, slow Ken Burns camera, subtitles over it
function drawPicture(ctx, plan, t, seg, lt, a) {
  const { W, H, rtl, pictures } = plan;
  const s = Math.min(W, H) / 720;
  const img = seg.type === "line" ? pictures?.[seg.scene - 1] : seg.type === "title" ? pictures?.[0] : pictures?.[pictures.length - 1];
  if (!img || !img.width) return false;
  const sceneSegs = plan.segs.filter((g) => g.type === "line" && g.scene === seg.scene);
  const sStart = seg.type === "line" ? sceneSegs[0].start : seg.start;
  const sDur = seg.type === "line" ? sceneSegs.reduce((n, g) => n + g.dur, 0) : seg.dur;
  const p = Math.min(Math.max((t - sStart) / sDur, 0), 1);
  const k = (seg.scene || 0) % 4; // each scene gets a different camera move
  const zoom = 1.06 + (k % 2 ? 0.1 * (1 - p) : 0.1 * p);
  const cover = Math.max(W / img.width, H / img.height) * zoom;
  const dw = img.width * cover, dh = img.height * cover;
  const dx = (W - dw) / 2 + (k === 2 ? 1 : k === 3 ? -1 : 0) * (p - 0.5) * (dw - W) * 0.8;
  const dy = (H - dh) / 2 + (k === 0 ? -0.3 : 0.3) * (p - 0.5) * (dh - H);
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(img, dx, dy, dw, dh);
  if (seg.type === "title") {
    const g = ctx.createLinearGradient(0, H * 0.35, 0, H);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.85)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    block(ctx, seg.title, W / 2, H * 0.72, W * 0.86, { size: 58 * s, weight: 700, lh: 1.15, alpha: a });
    block(ctx, seg.hook, W / 2, H * 0.84, W * 0.8, { size: 26 * s, color: "rgba(255,255,255,.85)", alpha: a });
    return true;
  }
  if (seg.type === "end") {
    ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(0, 0, W, H);
    text(ctx, "Follow for more", W / 2, H * 0.46, { size: 44 * s, weight: 700, alpha: a });
    if (seg.handle) text(ctx, seg.handle, W / 2, H * 0.54, { size: 30 * s, color: "rgba(255,255,255,0.85)", alpha: a });
    return true;
  }
  const bandH = (rtl ? 190 : 150) * s;
  const g = ctx.createLinearGradient(0, H - bandH - 90 * s, 0, H);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.35, "rgba(0,0,0,.6)"); g.addColorStop(1, "rgba(0,0,0,.88)");
  ctx.fillStyle = g; ctx.fillRect(0, H - bandH - 90 * s, W, bandH + 90 * s);
  text(ctx, seg.narr ? "NARRATOR" : seg.speaker || "", W / 2, H - bandH + 4 * s, { size: 20 * s, weight: 600, color: seg.narr ? "#9fd3ff" : "#ffd479", alpha: a });
  if (rtl) {
    block(ctx, seg.text, W / 2, H - bandH * 0.55, W * 0.88, { size: 32 * s, font: URDU_FONT, rtl: true, lh: 1.8, alpha: a });
    block(ctx, seg.roman, W / 2, H - 34 * s, W * 0.88, { size: 20 * s, weight: 500, color: "rgba(255,255,255,.85)", alpha: a });
  } else {
    block(ctx, seg.text, W / 2, H - bandH * 0.45, W * 0.88, { size: 32 * s, weight: 600, lh: 1.25, alpha: a });
  }
  return true;
}

export function drawFrame(ctx, plan, t) {
  const { W, H, segs, duration, rtl } = plan;
  const s = Math.min(W, H) / 720; // scale
  const seg = segs.find((g) => t >= g.start && t < g.start + g.dur) || segs[segs.length - 1];
  const lt = t - seg.start;
  const fadeIn = ease(lt / 0.5);
  const fadeOut = 1 - ease((lt - (seg.dur - 0.35)) / 0.35);
  const a = Math.min(fadeIn, fadeOut);
  if (plan.style === "cartoon" || plan.style === "picture") {
    if (plan.style === "picture" ? drawPicture(ctx, plan, t, seg, lt, a) : drawCartoon(ctx, plan, t, seg, lt, a)) {
      ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(W * 0.06, 40 * s, W * 0.88, 4 * s);
      ctx.fillStyle = "rgba(255,255,255,0.95)"; ctx.fillRect(W * 0.06, 40 * s, W * 0.88 * Math.min(t / duration, 1), 4 * s);
      // quick fade between lines
      if (fadeIn < 1) { ctx.fillStyle = `rgba(0,0,0,${(1 - fadeIn) * 0.6})`; ctx.fillRect(0, 0, W, H); }
      return;
    }
  } else drawBg(ctx, plan, t);
  const rise = (1 - fadeIn) * 30 * s;
  const maxW = W * 0.84;

  // progress bar
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(W * 0.06, 40 * s, W * 0.88, 4 * s);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fillRect(W * 0.06, 40 * s, W * 0.88 * Math.min(t / duration, 1), 4 * s);

  if (seg.type === "title") {
    text(ctx, "NEW", W / 2, H * 0.36 + rise, { size: 22 * s, weight: 600, color: "rgba(255,255,255,0.7)", alpha: a });
    block(ctx, seg.title, W / 2, H * 0.45 + rise, maxW, { size: 64 * s, weight: 700, alpha: a, lh: 1.15 });
    block(ctx, seg.hook, W / 2, H * 0.6 + rise, maxW * 0.9, { size: 30 * s, color: "rgba(255,255,255,0.8)", alpha: a });
  } else if (seg.type === "line") {
    text(ctx, `SCENE ${seg.scene}/${seg.total}  ·  ${String(seg.setting).toUpperCase()}`.slice(0, 60), W / 2, 90 * s, { size: 18 * s, weight: 600, color: "rgba(255,255,255,0.6)", alpha: a });
    // speaker chip
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `600 ${24 * s}px ${UI_FONT}`;
    const sw = ctx.measureText(seg.speaker || "").width + 36 * s;
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    const cy = H * 0.36 + rise;
    ctx.beginPath();
    ctx.roundRect(W / 2 - sw / 2, cy - 22 * s, sw, 44 * s, 22 * s);
    ctx.fill();
    ctx.restore();
    text(ctx, seg.speaker || "", W / 2, H * 0.36 + rise, { size: 24 * s, weight: 600, alpha: a });
    if (rtl) {
      block(ctx, seg.text, W / 2, H * 0.5 + rise, maxW, { size: 46 * s, font: URDU_FONT, rtl: true, lh: 1.9, alpha: a });
      block(ctx, seg.roman, W / 2, H * 0.66 + rise, maxW, { size: 28 * s, weight: 500, color: "rgba(255,255,255,0.9)", alpha: a });
      block(ctx, seg.english, W / 2, H * 0.74 + rise, maxW, { size: 22 * s, color: "rgba(255,255,255,0.6)", alpha: a });
    } else {
      block(ctx, seg.text, W / 2, H * 0.52 + rise, maxW, { size: 50 * s, weight: 700, lh: 1.2, alpha: a });
    }
  } else {
    text(ctx, "Follow for more", W / 2, H * 0.46, { size: 44 * s, weight: 700, alpha: a });
    if (seg.handle) text(ctx, seg.handle, W / 2, H * 0.54, { size: 30 * s, color: "rgba(255,255,255,0.8)", alpha: a });
  }
  if (plan.segs[plan.segs.length - 1].handle && seg.type !== "end")
    text(ctx, plan.segs[plan.segs.length - 1].handle, W - 24 * s, H - 30 * s, { size: 18 * s, color: "rgba(255,255,255,0.55)", align: "right" });
}

export function pickMime() {
  if (typeof MediaRecorder === "undefined") return null;
  for (const m of ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"]) if (MediaRecorder.isTypeSupported(m)) return m;
  return null;
}

// Plays all voice lines at their times. Returns {ac, dest, stop}
export function scheduleVoices(plan, { toSpeakers = true, record = false } = {}) {
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const dest = record ? ac.createMediaStreamDestination() : null;
  const t0 = ac.currentTime + 0.1;
  const srcs = [];
  for (const seg of plan.segs) {
    if (!seg.voice) continue;
    const src = ac.createBufferSource();
    src.buffer = seg.voice.buffer;
    if (toSpeakers) src.connect(ac.destination);
    if (dest) src.connect(dest);
    src.start(t0 + seg.start + 0.25);
    srcs.push(src);
  }
  return { ac, dest, t0, stop: () => { srcs.forEach((x) => { try { x.stop(); } catch {} }); ac.close(); } };
}

export const hasVoices = (plan) => plan.segs.some((g) => g.voice);

// Records in real time. onProgress(0..1)
export function recordVideo(canvas, plan, onProgress) {
  return new Promise((resolve, reject) => {
    const mime = pickMime();
    if (!mime) return reject(new Error("This browser can't record video. Use Chrome or Edge on a computer."));
    const ctx = canvas.getContext("2d");
    const stream = canvas.captureStream(30);
    let audio = null;
    if (hasVoices(plan)) {
      audio = scheduleVoices(plan, { toSpeakers: true, record: true });
      audio.dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
    }
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => { audio?.stop(); resolve({ blob: new Blob(chunks, { type: mime.split(";")[0] }), ext: mime.includes("mp4") ? "mp4" : "webm" }); };
    rec.start(250);
    const t0 = performance.now() + 100;
    const loop = () => {
      const t = audio ? audio.ac.currentTime - audio.t0 : (performance.now() - t0) / 1000;
      drawFrame(ctx, plan, Math.max(0, Math.min(t, plan.duration - 0.001)));
      onProgress?.(Math.max(0, Math.min(t / plan.duration, 1)));
      if (t < plan.duration) requestAnimationFrame(loop);
      else setTimeout(() => rec.stop(), 150);
    };
    loop();
  });
}

export async function makeGif(plan, { width = 300, fps = 10, onProgress } = {}) {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const scale = width / plan.W;
  const w = Math.round(plan.W * scale), h = Math.round(plan.H * scale);
  const big = document.createElement("canvas");
  big.width = plan.W; big.height = plan.H;
  const bctx = big.getContext("2d");
  const small = document.createElement("canvas");
  small.width = w; small.height = h;
  const sctx = small.getContext("2d", { willReadFrequently: true });
  const frames = Math.ceil(plan.duration * fps);
  // one shared palette from a few sample frames
  const samples = [];
  for (let i = 0; i < 6; i++) {
    drawFrame(bctx, plan, (plan.duration * (i + 0.5)) / 6);
    sctx.drawImage(big, 0, 0, w, h);
    samples.push(sctx.getImageData(0, 0, w, h).data);
  }
  const merged = new Uint8ClampedArray(samples.reduce((n, d) => n + d.length, 0));
  let off = 0;
  for (const d of samples) { merged.set(d, off); off += d.length; }
  const palette = quantize(merged, 256);
  const gif = GIFEncoder();
  for (let i = 0; i < frames; i++) {
    drawFrame(bctx, plan, Math.min(i / fps, plan.duration - 0.001));
    sctx.drawImage(big, 0, 0, w, h);
    const data = sctx.getImageData(0, 0, w, h).data;
    gif.writeFrame(applyPalette(data, palette), w, h, { palette: i === 0 ? palette : undefined, delay: 1000 / fps });
    if (i % 5 === 0) { onProgress?.(i / frames); await new Promise((r) => setTimeout(r, 0)); }
  }
  gif.finish();
  onProgress?.(1);
  return new Blob([gif.bytes()], { type: "image/gif" });
}
