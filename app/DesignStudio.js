"use client";
import { useEffect, useRef, useState } from "react";
import { SIZES, THEMES, EXPRESSIONS, MOTIONS, TEMPLATES, FILTERS, STICKER_MOTIONS, drawDesign, designSize, designPng, designGif, drawSticker, stickerWebp, trayPng, makeZip, cutOut, loadImage, fileToDataUrl, shrinkDataUrl, animatedStickerWebp, animatedStickerGif } from "../lib/design";
import { STYLES, SCENES, SUBJECT_IDEAS, buildImagePrompt, photoToCartoonPrompt } from "../lib/imageprompt";
import { Portrait } from "./CharacterStudio";
import { loadFonts } from "../lib/animatic";

const LANGS = [["urdu", "Urdu"], ["punjabi", "Punjabi"], ["english", "English"]];
const MODES = [["funny", "Funny"], ["informative", "Informative"], ["emotional", "Emotional"]];
const ACCENTS = ["#f5a524", "#ffffff", "#ff5a5f", "#22c55e", "#38bdf8", "#facc15"];
const SUBJECT_TABS = [["produce", "Fruits & veg"], ["things", "Daily things"], ["people", "People"], ["animals", "Animals"]];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function DesignCanvas({ d, animate }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const { W, H } = designSize(d);
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    let raf = 0, cancel = false;
    loadFonts().then(() => {
      if (cancel) return;
      if (!animate) return drawDesign(ctx, d, 0.6);
      const t0 = performance.now();
      const loop = () => {
        const s = ((performance.now() - t0) / 1000) % 2.4;
        drawDesign(ctx, d, d.motion === "pop" || d.motion === "zoom" ? s : s / 2.4);
        raf = requestAnimationFrame(loop);
      };
      loop();
    });
    return () => { cancel = true; cancelAnimationFrame(raf); };
  }, [d, animate]);
  const { W, H } = designSize(d);
  return <canvas ref={ref} className="dcanvas" style={{ aspectRatio: `${W}/${H}` }} />;
}

function StickerCanvas({ st, size = 160, animate = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    c.width = 512; c.height = 512;
    let raf = 0, cancel = false;
    loadFonts().then(() => {
      if (cancel) return;
      if (!animate) return drawSticker(c.getContext("2d"), st, 512);
      const t0 = performance.now();
      const loop = () => { drawSticker(c.getContext("2d"), { ...st, t: (((performance.now() - t0) / 1000) % 2) / 2 }, 512); raf = requestAnimationFrame(loop); };
      loop();
    });
    return () => { cancel = true; cancelAnimationFrame(raf); };
  }, [st, animate]);
  return <canvas ref={ref} style={{ width: size, height: size }} />;
}

export default function DesignStudio({ cfg, chars, headers, handle, onManageChars }) {
  const aiOn = !!cfg?.images;
  const [tab, setTab] = useState("image");
  const [topic, setTopic] = useState("");
  const [mode, setMode] = useState("funny");
  const [language, setLanguage] = useState("urdu");
  const [roman, setRoman] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  // picture source
  const [source, setSource] = useState(aiOn ? "ai" : "photo");
  useEffect(() => { if (cfg) setSource((s) => (s === "ai" && !aiOn ? "photo" : s)); }, [cfg, aiOn]);
  const [subjTab, setSubjTab] = useState("produce");
  const [subject, setSubject] = useState("a proud tomato aunty wearing a small white dupatta");
  const [style, setStyle] = useState("3d");
  const [scene, setScene] = useState("auto");
  const [refImg, setRefImg] = useState(null); // data URL used as AI reference
  const [results, setResults] = useState([]); // data URLs
  const [picked, setPicked] = useState(null); // data URL in use
  const [photo, setPhoto] = useState(null); // uploaded photo data URL
  const [picImg, setPicImg] = useState(null); // loaded image for the canvas

  const [d, setD] = useState({ template: "bottom", size: "square", theme: "sunset", filter: "none", accent: "#f5a524", focusY: 0.45, headline: "جب ٹماٹر کی قیمت بڑھ جائے", sub: "Tag the sabzi lover", expr: "auto", motion: "zoom", charIds: chars.slice(0, 2).map((c) => c.id) });
  const set = (k, v) => setD((o) => ({ ...o, [k]: v }));

  // sticker state
  const [stSource, setStSource] = useState(aiOn ? "ai" : "drawn");
  useEffect(() => { if (aiOn) setStSource((x) => (x === "drawn" ? "ai" : x)); }, [aiOn]);
  const [stChar, setStChar] = useState(chars[0]?.id);
  const [stImg, setStImg] = useState(null); // cut-out canvas
  const [stSubject, setStSubject] = useState("a cute mango character");
  const [stickers, setStickers] = useState([
    { text: "واہ کیا بات ہے", roman: "Wah kya baat hai", expr: "auto" },
    { text: "ہاہاہا", roman: "Hahaha", expr: "auto" },
    { text: "کیا؟؟", roman: "Kya??", expr: "auto" },
    { text: "بس کر دو", roman: "Bas kar do", expr: "auto" },
    { text: "سو رہا ہوں", roman: "So raha hoon", expr: "auto" },
    { text: "جزاک اللہ", roman: "JazakAllah", expr: "auto" },
  ]);
  const [stMotion, setStMotion] = useState("bounce");
  const [gifP, setGifP] = useState(null);

  const current = source === "ai" ? picked : source === "photo" ? photo : null;
  useEffect(() => {
    let ok = true;
    if (!current) { setPicImg(null); return; }
    loadImage(current).then((im) => ok && setPicImg(im)).catch(() => {});
    return () => { ok = false; };
  }, [current]);

  const design = { ...d, handle, photo: source === "drawn" ? null : picImg, chars: source === "drawn" ? d.charIds.map((id) => chars.find((c) => c.id === id)).filter(Boolean) : [] };
  const stCharObj = chars.find((c) => c.id === stChar) || chars[0];
  const stView = (s) => ({ char: stCharObj, img: stSource === "drawn" ? null : s.img || stImg, expr: s.expr, english: s.english, roman: s.roman, text: roman ? s.roman || s.text : s.text, motion: tab === "animated" ? stMotion : null });

  async function post(url, body) {
    const r = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Please try again in a moment");
    return j;
  }

  async function writeImageText() {
    setBusy("text"); setMsg("");
    try {
      const j = await post("/api/text", { kind: "image", topic: topic || subject, mode, language, layout: d.template });
      setD((o) => ({ ...o, headline: roman && j.roman ? j.roman : j.headline, sub: j.sub || o.sub }));
    } catch (e) { setMsg(e.message); }
    setBusy("");
  }

  // about one megapixel keeps each picture cheap on the free daily allowance
  const dims = () => { const { W, H } = designSize(d); const k = Math.sqrt(1048576 / (W * H)); return { width: Math.round((W * k) / 16) * 16, height: Math.round((H * k) / 16) * 16 }; };

  async function generatePictures() {
    setBusy("ai"); setMsg("");
    try {
      const refs = refImg ? [await shrinkDataUrl(refImg, 500)] : [];
      const base = refImg ? `Use the subject from image 0 (keep its face, look and colours). ${subject}` : subject;
      // the picture acts out the caption: action + feeling come from the text
      let art = { action: "", mood: "" };
      if (d.headline?.trim()) { try { art = await post("/api/text", { kind: "scene", caption: d.headline, sub: d.sub, subject }); } catch {} }
      for (let i = 0; i < 2; i++) {
        const prompt = buildImagePrompt({ subject: base, action: art.action, mood: art.mood, style, scene: scene === "auto" ? pick(SCENES) : scene, layout: d.template });
        const j = await post("/api/image", { prompt, ...dims(), refs });
        setResults((r) => [j.image, ...r].slice(0, 8));
        if (i === 0) setPicked(j.image);
      }
    } catch (e) { setMsg(e.message); }
    setBusy("");
  }

  async function cartoonizePhoto() {
    if (!photo) return;
    setBusy("toon"); setMsg("");
    try {
      const j = await post("/api/image", { prompt: photoToCartoonPrompt(style), ...dims(), refs: [await shrinkDataUrl(photo, 500)] });
      setResults((r) => [j.image, ...r].slice(0, 8)); setPicked(j.image); setSource("ai");
    } catch (e) { setMsg(e.message); }
    setBusy("");
  }

  async function onUpload(e, target) {
    const f = e.target.files?.[0]; if (!f) return;
    const url = await fileToDataUrl(f, 1600);
    if (target === "photo") { setPhoto(url); setSource("photo"); }
    if (target === "ref") setRefImg(url);
    if (target === "sticker") { const im = await loadImage(url); setStImg(cutOut(im)); setStSource("photo"); }
    e.target.value = "";
  }

  async function aiSticker() {
    setBusy("stimg"); setMsg("");
    try {
      const j = await post("/api/image", { prompt: buildImagePrompt({ subject: stSubject, style: "3d", sticker: true }), width: 768, height: 768 });
      setStImg(cutOut(await loadImage(j.image))); setStSource("ai");
    } catch (e) { setMsg(e.message); }
    setBusy("");
  }

  // one AI picture per sticker, same character (reference), face matching each phrase
  async function aiFaces() {
    if (!stImg) return;
    setBusy("faces"); setMsg("");
    try {
      const ref = stImg.toDataURL ? stImg.toDataURL("image/png") : null;
      const refs = ref ? [await shrinkDataUrl(ref, 480)] : [];
      const f = await post("/api/text", { kind: "faces", items: stickers.map((x) => x.english || x.roman || x.text) });
      for (let i = 0; i < stickers.length; i++) {
        const it = f.items?.[i] || {};
        const prompt = buildImagePrompt({ subject: "the same character as in image 0, same colours and design", action: it.action, mood: it.mood || "happy", style: "3d", sticker: true });
        const j = await post("/api/image", { prompt, width: 768, height: 768, refs });
        const cut = cutOut(await loadImage(j.image));
        setStickers((L) => L.map((x, k) => (k === i ? { ...x, img: cut, english: x.english || it.english } : x)));
      }
    } catch (e) { setMsg(e.message); }
    setBusy("");
  }

  async function writeStickers() {
    setBusy("stickers"); setMsg("");
    try {
      const j = await post("/api/text", { kind: "stickers", topic, language });
      setStickers(j.items.slice(0, 12).map((x) => ({ text: x.text, roman: x.roman, english: x.english, expr: EXPRESSIONS[x.expr] ? x.expr : "auto" })));
    } catch (e) { setMsg(e.message); }
    setBusy("");
  }

  const fname = () => (d.headline || "").replace(/[^\w]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 40) || `toon-design-${Date.now() % 100000}`;
  async function exportPng() { await loadFonts(); download(await designPng(design), `${fname()}.png`); }
  async function exportGif() {
    setGifP(0);
    try { await loadFonts(); const w = d.template === "thumb" ? 640 : 480; download(await designGif(design, { width: w, onProgress: setGifP }), `${fname()}.gif`); }
    catch (e) { setMsg(String(e.message || e)); }
    setGifP(null);
  }
  async function exportSticker(s, i) { await loadFonts(); const b = await stickerWebp(stView(s)); download(b, `sticker-${i + 1}.${b.type === "image/webp" ? "webp" : "png"}`); }
  async function exportAnimated(s, i, kind) {
    setBusy(`anim${i}`); setMsg("");
    try {
      await loadFonts();
      const b = kind === "gif" ? await animatedStickerGif(stView(s)) : await animatedStickerWebp(stView(s));
      download(b, `animated-sticker-${i + 1}.${kind === "gif" ? "gif" : "webp"}`);
    } catch (e) { setMsg(String(e.message || e)); }
    setBusy("");
  }
  async function exportPack() {
    setBusy("pack");
    await loadFonts();
    const files = [];
    try {
      for (let i = 0; i < stickers.length; i++) setBusy(`pack ${i + 1}/${stickers.length}`), files.push({ name: `sticker-${String(i + 1).padStart(2, "0")}.webp`, blob: tab === "animated" ? await animatedStickerWebp(stView(stickers[i])) : await stickerWebp(stView(stickers[i])) });
    } catch (e) { setMsg(String(e.message || e)); setBusy(""); return; }
    files.push({ name: "tray.png", blob: await trayPng(stView(stickers[0] || { expr: "happy" })) });
    files.push({ name: "HOW-TO-ADD.txt", text: "WhatsApp on phone: install a free sticker app such as 'Sticker Maker', create a pack, add these .webp files and tap 'Add to WhatsApp'.\nWhatsApp Web / Desktop: open a chat > emoji > Stickers > Create > upload an image.\nA WhatsApp pack needs at least 3 stickers.\n" });
    download(await makeZip(files), tab === "animated" ? "toon-animated-stickers.zip" : "toon-stickers.zip");
    setBusy("");
  }

  const castPicker = (multi) => (
    <div className="castpick sm">
      {chars.map((c) => {
        const on = multi ? d.charIds.includes(c.id) : stChar === c.id;
        return (
          <button key={c.id} className={on ? "on" : ""} title={c.name}
            onClick={() => multi ? set("charIds", on ? d.charIds.filter((x) => x !== c.id) : d.charIds.length < 3 ? [...d.charIds, c.id] : d.charIds) : setStChar(c.id)}>
            <Portrait c={c} size={40} /><span>{c.name}</span>
          </button>
        );
      })}
      <button className="add" onClick={onManageChars}><b>+</b><span>New</span></button>
    </div>
  );

  const pictureControls = (
    <div className="fgroup">
      <label className="f">Picture</label>
      <div className="seg">
        {aiOn && <button className={source === "ai" ? "on" : ""} onClick={() => setSource("ai")}>AI picture</button>}
        <button className={source === "photo" ? "on" : ""} onClick={() => setSource("photo")}>My photo</button>
        <button className={source === "drawn" ? "on" : ""} onClick={() => setSource("drawn")}>Characters</button>
      </div>

      {source === "ai" && (
        <div className="sub">
          <div className="minitabs">{SUBJECT_TABS.map(([k, l]) => <button key={k} className={subjTab === k ? "on" : ""} onClick={() => setSubjTab(k)}>{l}</button>)}</div>
          <div className="chips">{SUBJECT_IDEAS[subjTab].slice(0, 8).map((x) => <button key={x} className="chip" onClick={() => setSubject(x)}>{x.replace(/^an? /, "").replace(/ character.*$/, "")}</button>)}</div>
          <textarea rows={2} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Describe the picture, e.g. a lazy potato uncle on a charpai" />
          <div className="seg">{Object.entries(STYLES).map(([k, v]) => <button key={k} className={style === k ? "on" : ""} onClick={() => setStyle(k)}>{v.label}</button>)}</div>
          <select value={scene} onChange={(e) => setScene(e.target.value)}>
            <option value="auto">Setting: surprise me</option>
            {SCENES.map((x) => <option key={x} value={x}>{x.replace(/^an? /, "")}</option>)}
          </select>
          <div className="refrow">
            {refImg ? <img src={refImg} alt="" /> : null}
            <label className="btn sm">{refImg ? "Change reference" : "Add reference photo"}<input type="file" accept="image/*" hidden onChange={(e) => onUpload(e, "ref")} /></label>
            {refImg && <button className="btn sm ghost" onClick={() => setRefImg(null)}>Remove</button>}
          </div>
          <p className="hint" style={{ margin: 0 }}>A reference keeps the same face, product or character in every picture.</p>
          <button className="btn primary block" disabled={busy === "ai" || !subject.trim()} onClick={generatePictures}>{busy === "ai" ? <><span className="spin dark" /> Creating pictures…</> : "Create 2 pictures"}</button>
          {results.length > 0 && (
            <div className="picgrid">{results.map((r, i) => <button key={i} className={picked === r ? "on" : ""} onClick={() => setPicked(r)}><img src={r} alt="" /></button>)}</div>
          )}
        </div>
      )}

      {source === "photo" && (
        <div className="sub">
          <label className="drop">
            {photo ? <img src={photo} alt="" /> : <span><b>Upload a photo</b>Your product, shop, food, family or selfie. JPG or PNG.</span>}
            <input type="file" accept="image/*" hidden onChange={(e) => onUpload(e, "photo")} />
          </label>
          {photo && (
            <>
              <label className="f">Filter</label>
              <div className="chips">{Object.entries(FILTERS).map(([k, v]) => <button key={k} className={`chip ${d.filter === k ? "on" : ""}`} onClick={() => set("filter", k)}>{v.label}</button>)}</div>
              <label className="f">Position</label>
              <input type="range" min="0" max="1" step="0.01" value={d.focusY} onChange={(e) => set("focusY", Number(e.target.value))} />
              {aiOn && <div className="seg">{Object.entries(STYLES).map(([k, v]) => <button key={k} className={style === k ? "on" : ""} onClick={() => setStyle(k)}>{v.label}</button>)}</div>}
              {aiOn && <button className="btn block" disabled={busy === "toon"} onClick={cartoonizePhoto}>{busy === "toon" ? <><span className="spin" /> Working…</> : `Turn my photo into ${STYLES[style].label.toLowerCase()}`}</button>}
            </>
          )}
        </div>
      )}

      {source === "drawn" && (
        <div className="sub">
          {castPicker(true)}
          <div className="chips">{Object.entries(EXPRESSIONS).map(([k, e]) => <button key={k} className={`chip ${d.expr === k ? "on" : ""}`} onClick={() => set("expr", k)}>{e.label}</button>)}</div>
          <div className="swatches">
            {Object.entries(THEMES).map(([k, t]) => (
              <button key={k} className={d.theme === k ? "on" : ""} title={t.label} onClick={() => set("theme", k)}
                style={{ background: t.g ? `linear-gradient(135deg, ${t.g[0]}, ${t.g[1]})` : "linear-gradient(#9fc6e8 55%, #b98a5e 55%)" }}>
                {t.scene && <span>{t.label.split(" ")[0]}</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const textControls = (
    <div className="fgroup">
      <label className="f">Text</label>
      <div className="row">
        <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Idea, e.g. tomato prices, Eid, exams" />
        <button className="btn" disabled={busy === "text"} onClick={writeImageText}>{busy === "text" ? <span className="spin" /> : "Write for me"}</button>
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <select value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select value={language} onChange={(e) => setLanguage(e.target.value)}>{LANGS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      <textarea rows={2} style={{ marginTop: 8 }} value={d.headline} onChange={(e) => set("headline", e.target.value)} placeholder="Headline" />
      <input style={{ marginTop: 8 }} value={d.sub} onChange={(e) => set("sub", e.target.value)} placeholder="Second line (optional)" />
    </div>
  );

  const layoutControls = (
    <div className="fgroup">
      <label className="f">Layout</label>
      <div className="tplgrid">{Object.entries(TEMPLATES).map(([k, l]) => <button key={k} className={`tpl t-${k} ${d.template === k ? "on" : ""}`} onClick={() => set("template", k)}><i /><span>{l}</span></button>)}</div>
      {d.template !== "thumb" && (
        <div className="seg" style={{ marginTop: 10 }}>{["square", "portrait", "story"].map((k) => <button key={k} className={d.size === k ? "on" : ""} onClick={() => set("size", k)}>{SIZES[k].label}</button>)}</div>
      )}
      <label className="f" style={{ marginTop: 10 }}>Accent colour</label>
      <div className="accents">{ACCENTS.map((c) => <button key={c} className={d.accent === c ? "on" : ""} style={{ background: c }} onClick={() => set("accent", c)} />)}</div>
    </div>
  );

  return (
    <>
      <div className="head">
        <div><h1>Design</h1><p>Make posts, thumbnails, GIFs and WhatsApp stickers from your own photo, an AI picture or your characters.</p></div>
      </div>
      <div className="wstabs">
        {[["image", "Image post"], ["gif", "GIF"], ["stickers", "WhatsApp stickers"], ["animated", "Animated stickers"]].map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {msg && <div className="note err" style={{ marginBottom: 16 }}>{msg}</div>}

      {(tab === "image" || tab === "gif") && (
        <div className="dgrid">
          <aside className="dctl">
            {pictureControls}
            {layoutControls}
            {textControls}
            {tab === "gif" && (
              <div className="fgroup">
                <label className="f">Animation</label>
                <div className="chips">{Object.entries(MOTIONS).filter(([k]) => source === "drawn" || !["talk", "bounce"].includes(k)).map(([k, l]) => <button key={k} className={`chip ${d.motion === k ? "on" : ""}`} onClick={() => set("motion", k)}>{l}</button>)}</div>
              </div>
            )}
          </aside>
          <section className="dstage">
            <div className="dprev">
              <DesignCanvas d={tab === "gif" ? design : { ...design, motion: null }} animate={tab === "gif"} />
              {source !== "drawn" && !picImg && <div className="prevnote">{source === "photo" ? "Upload a photo to start" : busy === "ai" ? "Creating your picture…" : "Describe a picture and press Create"}</div>}
            </div>
            <div className="row center">
              {tab === "image" ? (
                <button className="btn primary" onClick={exportPng}>Download PNG</button>
              ) : (
                <button className="btn primary" disabled={gifP != null} onClick={exportGif}>{gifP != null ? `Making GIF ${Math.round(gifP * 100)}%` : "Download GIF"}</button>
              )}
            </div>
            <p className="hint center">{tab === "image" ? `${designSize(d).W}×${designSize(d).H} PNG for Instagram, Facebook, WhatsApp status or YouTube.` : "2.4 second loop for WhatsApp, Instagram stories, X and Telegram."}</p>
          </section>
        </div>
      )}

      {(tab === "stickers" || tab === "animated") && (
        <div className="dgrid">
          <aside className="dctl">
            <div className="fgroup">
              <label className="f">Sticker picture</label>
              <div className="seg">
                <button className={stSource === "drawn" ? "on" : ""} onClick={() => setStSource("drawn")}>Character</button>
                {aiOn && <button className={stSource === "ai" ? "on" : ""} onClick={() => setStSource("ai")}>AI picture</button>}
                <button className={stSource === "photo" ? "on" : ""} onClick={() => setStSource("photo")}>My photo</button>
              </div>
              <div className="sub">
                {stSource === "drawn" && castPicker(false)}
                {stSource === "ai" && (
                  <>
                    <div className="chips">{[...SUBJECT_IDEAS.produce.slice(0, 5), ...SUBJECT_IDEAS.things.slice(0, 3)].map((x) => <button key={x} className="chip" onClick={() => setStSubject(x)}>{x.replace(/^an? /, "").replace(/ character.*$/, "")}</button>)}</div>
                    <input value={stSubject} onChange={(e) => setStSubject(e.target.value)} />
                    <button className="btn block" disabled={busy === "stimg"} onClick={aiSticker}>{busy === "stimg" ? <><span className="spin" /> Creating…</> : "Create sticker character"}</button>
                  </>
                )}
                {stSource === "photo" && (
                  <label className="btn block">Upload a photo<input type="file" accept="image/*" hidden onChange={(e) => onUpload(e, "sticker")} /></label>
                )}
                {stSource !== "drawn" && <p className="hint" style={{ margin: 0 }}>Plain backgrounds are removed automatically for a clean die-cut sticker.</p>}
                {stSource !== "drawn" && aiOn && stImg && <button className="btn block" disabled={busy === "faces"} onClick={aiFaces}>{busy === "faces" ? <><span className="spin" /> Making each face…</> : "Match each sticker's face to its words"}</button>}
              </div>
            </div>
            {tab === "animated" && (
              <div className="fgroup">
                <label className="f">Animation</label>
                <div className="chips">{Object.entries(STICKER_MOTIONS).map(([k, l]) => <button key={k} className={`chip ${stMotion === k ? "on" : ""}`} onClick={() => setStMotion(k)}>{l}</button>)}</div>
              </div>
            )}
            <div className="fgroup">
              <label className="f">Sticker words</label>
              <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Theme, e.g. Eid, office, friends, chai" />
              <div className="row" style={{ marginTop: 8 }}>
                <select value={language} onChange={(e) => setLanguage(e.target.value)}>{LANGS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                <button className="btn" disabled={busy === "stickers"} onClick={writeStickers}>{busy === "stickers" ? <span className="spin" /> : "Generate 8"}</button>
              </div>
              {language !== "english" && (
                <div className="seg" style={{ marginTop: 8 }}><button className={!roman ? "on" : ""} onClick={() => setRoman(false)}>اردو script</button><button className={roman ? "on" : ""} onClick={() => setRoman(true)}>Roman</button></div>
              )}
            </div>
            <div className="fgroup">
              <label className="f">Add to WhatsApp</label>
              <p className="hint" style={{ marginTop: 0 }}>Phone: open the pack in a free app like "Sticker Maker" and tap Add to WhatsApp. WhatsApp Web or Desktop: Stickers, then Create, then upload a sticker.</p>
            </div>
          </aside>
          <section className="dstage">
            <div className="sgrid">
              {stickers.map((s, i) => (
                <div key={i} className="scard">
                  <div className="checker"><StickerCanvas st={stView(s)} size={150} animate={tab === "animated"} /></div>
                  <input value={roman ? s.roman || s.text : s.text} onChange={(e) => setStickers((L) => L.map((x, k) => (k === i ? (roman ? { ...x, roman: e.target.value } : { ...x, text: e.target.value }) : x)))} placeholder="Text (optional)" />
                  <div className="row">
                    {stSource === "drawn" && !s.img ? <select value={s.expr} onChange={(e) => setStickers((L) => L.map((x, k) => (k === i ? { ...x, expr: e.target.value } : x)))}>{Object.entries(EXPRESSIONS).map(([k, e]) => <option key={k} value={k}>{e.label}</option>)}</select> : <span style={{ flex: 1 }} />}
                    {tab === "animated" ? (
                      <>
                        <button className="btn sm" disabled={busy === `anim${i}`} onClick={() => exportAnimated(s, i, "webp")} title="WhatsApp animated sticker">{busy === `anim${i}` ? "…" : "WebP"}</button>
                        <button className="btn sm" onClick={() => exportAnimated(s, i, "gif")} title="GIF sticker">GIF</button>
                      </>
                    ) : <button className="btn sm" onClick={() => exportSticker(s, i)} title="Download">↓</button>}
                    <button className="btn sm ghost" onClick={() => setStickers((L) => L.filter((_, k) => k !== i))} title="Remove">✕</button>
                  </div>
                </div>
              ))}
              {stickers.length < 30 && <button className="scard addst" onClick={() => setStickers((L) => [...L, { text: "", roman: "", expr: "auto" }])}><b>+</b>Add sticker</button>}
            </div>
            <div className="row center" style={{ marginTop: 20 }}>
              <button className="btn primary" disabled={busy.startsWith("pack") || stickers.length < 3} onClick={exportPack}>{busy.startsWith("pack") ? `Packing ${busy.slice(5)}…` : tab === "animated" ? `Download animated pack (${stickers.length})` : `Download sticker pack (${stickers.length})`}</button>
            </div>
            <p className="hint center">{tab === "animated" ? "Animated WebP, 512×512, under 500 KB each, as WhatsApp requires. A pack must be all animated. GIF versions work on Telegram, Instagram and X." : "512×512 transparent WebP under 100 KB each, as WhatsApp requires. A pack needs at least 3 stickers."}</p>
          </section>
        </div>
      )}
    </>
  );
}
