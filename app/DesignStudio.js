"use client";
import { useEffect, useRef, useState } from "react";
import { SIZES, THEMES, EXPRESSIONS, MOTIONS, drawDesign, designSize, designPng, designGif, drawSticker, stickerWebp, trayPng, makeZip } from "../lib/design";
import { Portrait } from "./CharacterStudio";
import { loadFonts } from "../lib/animatic";

const LAYOUTS = [["post", "Post"], ["quote", "Quote"], ["thumb", "Thumbnail"]];
const LANGS = [["urdu", "Urdu"], ["punjabi", "Punjabi"], ["english", "English"]];
const MODES = [["funny", "Funny"], ["informative", "Informative"], ["emotional", "Emotional"]];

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

function StickerCanvas({ st, size = 160 }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    c.width = 512; c.height = 512;
    loadFonts().then(() => drawSticker(c.getContext("2d"), st, 512));
  }, [st]);
  return <canvas ref={ref} style={{ width: size, height: size }} />;
}

export default function DesignStudio({ chars, headers, handle, onManageChars }) {
  const [tab, setTab] = useState("image");
  const [topic, setTopic] = useState("");
  const [mode, setMode] = useState("funny");
  const [language, setLanguage] = useState("urdu");
  const [roman, setRoman] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [d, setD] = useState({ layout: "post", size: "square", theme: "sunset", headline: "جب امی کو آن لائن آرڈر کا پتہ چلے", sub: "Tag that friend", expr: "shocked", motion: "talk", charIds: chars.slice(0, 2).map((c) => c.id) });
  const [stChar, setStChar] = useState(chars[0]?.id);
  const [stickers, setStickers] = useState([
    { text: "واہ کیا بات ہے", roman: "Wah kya baat hai", expr: "happy" },
    { text: "ہاہاہا", roman: "Hahaha", expr: "laugh" },
    { text: "کیا؟؟", roman: "Kya??", expr: "shocked" },
    { text: "چائے پی لیں؟", roman: "Chai pee lein?", expr: "happy" },
  ]);
  const [gifP, setGifP] = useState(null);

  const set = (k, v) => setD((o) => ({ ...o, [k]: v }));
  const design = { ...d, handle, chars: d.charIds.map((id) => chars.find((c) => c.id === id)).filter(Boolean), size: d.layout === "thumb" ? "thumb" : d.size === "thumb" ? "square" : d.size };
  const stCharObj = chars.find((c) => c.id === stChar) || chars[0];
  const stView = (s) => ({ char: stCharObj, expr: s.expr, text: roman ? s.roman || s.text : s.text });

  async function ask(body) {
    const r = await fetch("/api/text", { method: "POST", headers, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Could not write text right now");
    return j;
  }

  async function writeImageText() {
    setBusy("text"); setMsg("");
    try {
      const j = await ask({ kind: "image", topic, mode, language, layout: d.layout });
      setD((o) => ({ ...o, headline: roman && j.roman ? j.roman : j.headline, sub: j.sub || o.sub }));
    } catch (e) { setMsg(e.message); }
    setBusy("");
  }

  async function writeStickers() {
    setBusy("stickers"); setMsg("");
    try {
      const j = await ask({ kind: "stickers", topic, language });
      setStickers(j.items.slice(0, 12).map((x) => ({ text: x.text, roman: x.roman, expr: EXPRESSIONS[x.expr] ? x.expr : "happy" })));
    } catch (e) { setMsg(e.message); }
    setBusy("");
  }

  const fname = () => (d.headline || "").replace(/[^\w]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 40) || `toon-design-${Date.now() % 100000}`;

  async function exportPng() { await loadFonts(); download(await designPng(design), `${fname()}.png`); }
  async function exportGif() {
    setGifP(0);
    try { await loadFonts(); const w = design.size === "thumb" ? 640 : 480; download(await designGif(design, { width: w, onProgress: setGifP }), `${fname()}.gif`); }
    catch (e) { setMsg(String(e.message || e)); }
    setGifP(null);
  }
  async function exportSticker(s, i) { await loadFonts(); const b = await stickerWebp(stView(s)); download(b, `sticker-${i + 1}.${b.type === "image/webp" ? "webp" : "png"}`); }
  async function exportPack() {
    setBusy("pack");
    await loadFonts();
    const files = [];
    for (let i = 0; i < stickers.length; i++) files.push({ name: `sticker-${String(i + 1).padStart(2, "0")}.webp`, blob: await stickerWebp(stView(stickers[i])) });
    files.push({ name: "tray.png", blob: await trayPng(stView(stickers[0] || { expr: "happy" })) });
    files.push({ name: "HOW-TO-ADD.txt", text: "WhatsApp on phone: install a free sticker app such as 'Sticker Maker', create a pack, add these .webp files and tap 'Add to WhatsApp'.\nWhatsApp Web / Desktop: open a chat > emoji > Stickers > Create > upload an image.\nA WhatsApp pack needs at least 3 stickers.\n" });
    download(await makeZip(files), `${(stCharObj?.name || "toon").toLowerCase()}-stickers.zip`);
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

  const textControls = (
    <>
      <div className="fgroup">
        <label className="f">Idea for the text</label>
        <div className="row">
          <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. exams, Eid, load shedding" />
          <button className="btn" disabled={busy === "text"} onClick={writeImageText}>{busy === "text" ? <span className="spin" /> : "Write for me"}</button>
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <select value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>{LANGS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </div>
      </div>
      <div className="fgroup">
        <label className="f">Headline</label>
        <textarea rows={2} value={d.headline} onChange={(e) => set("headline", e.target.value)} />
        <label className="f" style={{ marginTop: 10 }}>Second line</label>
        <input value={d.sub} onChange={(e) => set("sub", e.target.value)} />
      </div>
    </>
  );

  const looks = (
    <>
      <div className="fgroup">
        <label className="f">Layout</label>
        <div className="seg">{LAYOUTS.map(([k, l]) => <button key={k} className={d.layout === k ? "on" : ""} onClick={() => set("layout", k)}>{l}</button>)}</div>
        {d.layout !== "thumb" && (
          <>
            <label className="f" style={{ marginTop: 10 }}>Size</label>
            <div className="seg">{["square", "portrait", "story"].map((k) => <button key={k} className={design.size === k ? "on" : ""} onClick={() => set("size", k)}>{SIZES[k].label}</button>)}</div>
          </>
        )}
      </div>
      <div className="fgroup">
        <label className="f">Background</label>
        <div className="swatches">
          {Object.entries(THEMES).map(([k, t]) => (
            <button key={k} className={d.theme === k ? "on" : ""} title={t.label} onClick={() => set("theme", k)}
              style={{ background: t.g ? `linear-gradient(135deg, ${t.g[0]}, ${t.g[1]})` : "linear-gradient(#9fc6e8 55%, #b98a5e 55%)" }}>
              {t.scene && <span>{t.label.split(" ")[0]}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="fgroup">
        <label className="f">Characters <span className="muted">up to 3</span></label>
        {castPicker(true)}
        <label className="f" style={{ marginTop: 10 }}>Expression</label>
        <div className="chips">{Object.entries(EXPRESSIONS).map(([k, e]) => <button key={k} className={`chip ${d.expr === k ? "on" : ""}`} onClick={() => set("expr", k)}>{e.label}</button>)}</div>
      </div>
    </>
  );

  return (
    <>
      <div className="head">
        <div><h1>Design</h1><p>Make image posts, animated GIFs and WhatsApp stickers with your characters. Everything here is free.</p></div>
      </div>
      <div className="wstabs">
        {[["image", "Image post"], ["gif", "GIF"], ["stickers", "WhatsApp stickers"]].map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {msg && <div className="note err" style={{ marginBottom: 16 }}>{msg}</div>}

      {(tab === "image" || tab === "gif") && (
        <div className="dgrid">
          <aside className="dctl">
            {textControls}
            {looks}
            {tab === "gif" && (
              <div className="fgroup">
                <label className="f">Animation</label>
                <div className="chips">{Object.entries(MOTIONS).map(([k, l]) => <button key={k} className={`chip ${d.motion === k ? "on" : ""}`} onClick={() => set("motion", k)}>{l}</button>)}</div>
              </div>
            )}
          </aside>
          <section className="dstage">
            <div className="dprev"><DesignCanvas d={tab === "gif" ? design : { ...design, motion: null }} animate={tab === "gif"} /></div>
            <div className="row center">
              {tab === "image" ? (
                <button className="btn primary" onClick={exportPng}>Download PNG</button>
              ) : (
                <button className="btn primary" disabled={gifP != null} onClick={exportGif}>{gifP != null ? `Making GIF ${Math.round(gifP * 100)}%` : "Download GIF"}</button>
              )}
            </div>
            <p className="hint center">{tab === "image" ? `${designSize(design).W}×${designSize(design).H} PNG, ready for Instagram, Facebook, WhatsApp status or YouTube.` : "2.4 second loop. Works on WhatsApp, Instagram stories, X and Telegram."}</p>
          </section>
        </div>
      )}

      {tab === "stickers" && (
        <div className="dgrid">
          <aside className="dctl">
            <div className="fgroup">
              <label className="f">Character</label>
              {castPicker(false)}
            </div>
            <div className="fgroup">
              <label className="f">Sticker theme</label>
              <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Eid, office, friends, chai" />
              <div className="row" style={{ marginTop: 8 }}>
                <select value={language} onChange={(e) => setLanguage(e.target.value)}>{LANGS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                <button className="btn" disabled={busy === "stickers"} onClick={writeStickers}>{busy === "stickers" ? <span className="spin" /> : "Generate 8"}</button>
              </div>
              {language !== "english" && (
                <>
                  <label className="f" style={{ marginTop: 10 }}>Text style</label>
                  <div className="seg"><button className={!roman ? "on" : ""} onClick={() => setRoman(false)}>اردو script</button><button className={roman ? "on" : ""} onClick={() => setRoman(true)}>Roman</button></div>
                </>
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
                  <div className="checker"><StickerCanvas st={stView(s)} size={150} /></div>
                  <input value={roman ? s.roman || s.text : s.text} onChange={(e) => setStickers((L) => L.map((x, k) => (k === i ? (roman ? { ...x, roman: e.target.value } : { ...x, text: e.target.value }) : x)))} placeholder="Text (optional)" />
                  <div className="row">
                    <select value={s.expr} onChange={(e) => setStickers((L) => L.map((x, k) => (k === i ? { ...x, expr: e.target.value } : x)))}>{Object.entries(EXPRESSIONS).map(([k, e]) => <option key={k} value={k}>{e.label}</option>)}</select>
                    <button className="btn sm" onClick={() => exportSticker(s, i)} title="Download">↓</button>
                    <button className="btn sm ghost" onClick={() => setStickers((L) => L.filter((_, k) => k !== i))} title="Remove">✕</button>
                  </div>
                </div>
              ))}
              {stickers.length < 30 && <button className="scard addst" onClick={() => setStickers((L) => [...L, { text: "", roman: "", expr: "happy" }])}><b>+</b>Add sticker</button>}
            </div>
            <div className="row center" style={{ marginTop: 20 }}>
              <button className="btn primary" disabled={busy === "pack" || stickers.length < 3} onClick={exportPack}>{busy === "pack" ? "Packing…" : `Download sticker pack (${stickers.length})`}</button>
            </div>
            <p className="hint center">512×512 transparent WebP under 100 KB each, as WhatsApp requires. A pack needs at least 3 stickers.</p>
          </section>
        </div>
      )}
    </>
  );
}
