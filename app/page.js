"use client";
import { useEffect, useRef, useState } from "react";
import { buildPlan, drawFrame, loadFonts, recordVideo, makeGif, scheduleVoices } from "../lib/animatic";
import { prepareVoices, sceneItems } from "../lib/voices";
import { demoScript } from "../lib/demo";
import { characterFromLook } from "../lib/chargen";
import { STYLES, MOOD_WORDS } from "../lib/imageprompt";
import { moodFromText } from "../lib/mood";
import { loadImage, shrinkDataUrl } from "../lib/design";
import Publish from "./Publish";
import DesignStudio from "./DesignStudio";
import Autopilot from "./Autopilot";
import CharacterStudio, { STARTER_CHARACTERS, describe, Portrait } from "./CharacterStudio";

const MODES = [["funny", "Funny"], ["informative", "Informative"], ["emotional", "Emotional"]];
const LANGS = [["urdu", "Urdu"], ["english", "English"], ["punjabi", "Punjabi"]];
const FORMATS = [["9:16", "9:16"], ["1:1", "1:1"], ["16:9", "16:9"]];
const IDEAS = {
  funny: ["Ammi finds my online shopping parcel", "Waiting for food at a shaadi", "Load shedding in a cricket final", "Boss calls on Eid day"],
  informative: ["Don't charge your phone overnight", "3 money habits for students", "What happens if you skip breakfast", "Spot a fake WhatsApp message"],
  emotional: ["A father's old bicycle", "Mother waiting for a call", "Friend who paid my fee secretly", "Rickshaw driver returns a wallet"],
};

function useLocal(key, init) {
  const [v, setV] = useState(init);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { const s = localStorage.getItem(key); if (s) setV(JSON.parse(s)); } catch {}
    setReady(true);
  }, [key]);
  const set = (nv) => setV((old) => {
    const val = typeof nv === "function" ? nv(old) : nv;
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
    return val;
  });
  return [v, set, ready];
}

function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

const SAMPLE_PROJECTS = [["funny", "produce"], ...MODES.map(([m]) => [m, "people"])].map(([m, ct]) => {
  const s = demoScript({ mode: m, scenes: ct === "produce" ? 4 : 3, aspect: "9:16", language: "urdu", narration: true, castType: ct });
  s.__id = `sample-${ct === "produce" ? "produce" : m}`;
  if (ct === "produce") { s.profiles = Object.fromEntries(s.characters.map((c, i) => [c.name, characterFromLook(c.name, c.look, 4242 + i * 101)])); s.autoCast = true; }
  return { id: s.__id, sample: true, at: "2026-12-20T00:00:00Z", mode: m, language: "urdu", aspect: "9:16", name: s.title, script: s, clips: {} };
});

export default function Home() {
  const [page, setPage] = useState("create");
  const [cfg, setCfg] = useState(null);
  const [passInput, setPassInput] = useState("");
  const [pics, setPics] = useState(null);
  const [picImgs, setPicImgs] = useState(null);
  const [picBusy, setPicBusy] = useState(false);
  const [picProgress, setPicProgress] = useState("");
  const [loginErr, setLoginErr] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [handle, setHandle] = useLocal("ta_handle", "");
  const [narrVoice, setNarrVoice] = useLocal("ta_narrator", "male");
  const [chars, setChars, charsReady] = useLocal("ta_chars", STARTER_CHARACTERS);
  // add the newer ready-made characters once for people who saved the old list
  useEffect(() => {
    if (!charsReady) return;
    try {
      if (localStorage.getItem("ta_starters_v2")) return;
      localStorage.setItem("ta_starters_v2", "1");
      setChars((old) => [...old, ...STARTER_CHARACTERS.filter((c) => !old.some((x) => x.id === c.id || x.name === c.name))]);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [charsReady]);

  const [topic, setTopic] = useState("");
  const [mode, setMode] = useState("funny");
  const [language, setLanguage] = useState("urdu");
  const [scenes, setScenes] = useState(5);
  const [aspect, setAspect] = useState("9:16");
  const [castIds, setCastIds] = useState([]);
  const [narration, setNarration] = useState(true);
  const [castType, setCastType] = useState("people");

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [script, setScript] = useState(null);
  const [source, setSource] = useState("");
  const [studio, setStudio] = useState("demo"); // demo | ai
  const [view, setView] = useState("storyboard");
  const [clips, setClips] = useState({});
  const [library, setLibrary] = useLocal("ta_library", []);
  const [copied, setCopied] = useState("");
  const [exporting, setExporting] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [style, setStyle] = useState("cartoon");
  const [subs, setSubs] = useLocal("ta_subs", "simple");
  const [voiceData, setVoiceData] = useState(null);
  const [voiceState, setVoiceState] = useState("");
  const [voiceP, setVoiceP] = useState(0);
  const [thumbs, setThumbs] = useState({});
  const [lastExport, setLastExport] = useState(null);
  const audioRef = useRef(null);
  const timers = useRef({});
  const canvasRef = useRef(null);
  const rafRef = useRef(0);

  useEffect(() => {
    try { localStorage.removeItem("ta_pass"); } catch {} // old builds kept the password here
    fetch("/api/config", { cache: "no-store" }).then((r) => r.json()).then(setCfg).catch(() => setCfg({}));
    loadFonts();
    return () => { Object.values(timers.current).forEach(clearTimeout); cancelAnimationFrame(rafRef.current); audioRef.current?.stop(); };
  }, []);

  // keep selected cast valid
  useEffect(() => { if (charsReady) setCastIds((ids) => ids.filter((id) => chars.some((c) => c.id === id))); }, [chars, charsReady]);

  const headers = { "Content-Type": "application/json" };
  const locked = cfg?.passwordRequired && !cfg?.authed;

  async function login() {
    setLoggingIn(true); setLoginErr("");
    try {
      const r = await fetch("/api/login", { method: "POST", headers, body: JSON.stringify({ password: passInput }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Could not sign in");
      setPassInput("");
      setCfg(await (await fetch("/api/config", { cache: "no-store" })).json());
    } catch (e) { setLoginErr(String(e.message || e)); }
    setLoggingIn(false);
  }
  async function logout() {
    await fetch("/api/logout", { method: "POST" }).catch(() => {});
    setCfg((c) => ({ ...c, authed: false }));
  }
  // any API call that says the session ended sends you back to the sign-in screen
  useEffect(() => {
    const orig = window.fetch;
    window.fetch = async (...a) => {
      const res = await orig(...a);
      if (res.status === 401 && String(a[0]).startsWith("/api/") && !String(a[0]).startsWith("/api/login")) setCfg((c) => (c ? { ...c, authed: false } : c));
      return res;
    };
    return () => { window.fetch = orig; };
  }, []);
  const profiles = script?.profiles || {};

  const vKey = script ? `${script.__id}|${language}|${narrVoice}|${JSON.stringify(script.scenes.map(sceneItems))}|${JSON.stringify(profiles, (k, v) => (k === "aiImage" || k === "refImage" ? undefined : v))}` : "";
  const vd = voiceData && voiceData.forKey === vKey ? voiceData : null;
  const currentPlan = (data) => buildPlan(script, { mode, language, aspect, handle, style: style === "picture" && !picImgs ? "cartoon" : style, voices: data?.voices, cast: data?.cast || fallbackCast(), pictures: picImgs, subtitles: subs });
  const plan = script ? currentPlan(vd) : null;

  function fallbackCast() {
    // traits for drawing before voices load
    const out = {};
    for (const [n, p] of Object.entries(profiles)) out[n] = { female: p.gender === "female", child: p.age === "child", old: p.age === "elder", beard: p.beard, glasses: p.glasses, hijab: p.hijab && p.gender === "female", profile: p };
    return out;
  }

  async function ensureVoices() {
    if (!script) return null;
    if (vd) return vd;
    if (voiceState === "failed") return null;
    setVoiceState("loading"); setVoiceP(0);
    try {
      const r = await prepareVoices(script, language, headers, setVoiceP, profiles, narrVoice);
      const data = { ...r, forKey: vKey };
      setVoiceData(data); setVoiceState("ok");
      return data;
    } catch (e) {
      setVoiceState("failed"); setErr(`Free voice is not available right now (${e.message}). Preview plays without voice.`);
      return null;
    }
  }

  // first frame on the preview canvas
  useEffect(() => {
    if (!plan || !canvasRef.current || playing || exporting) return;
    const c = canvasRef.current;
    c.width = plan.W; c.height = plan.H;
    const firstLine = plan.segs.find((g) => g.type === "line");
    loadFonts().then(() => drawFrame(c.getContext("2d"), plan, firstLine ? firstLine.start + 0.9 : 1.2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script, mode, language, aspect, handle, view, studio, style, voiceData, picImgs, subs]);

  // storyboard thumbnails (cartoon frames)
  useEffect(() => {
    if (!script || view !== "storyboard" || studio !== "demo") return;
    let cancel = false;
    loadFonts().then(() => {
      if (cancel) return;
      const p = buildPlan(script, { mode, language, aspect, handle, style: picImgs ? "picture" : "cartoon", voices: vd?.voices, cast: vd?.cast || fallbackCast(), pictures: picImgs, subtitles: subs });
      const cv = document.createElement("canvas"); cv.width = p.W; cv.height = p.H;
      const ctx = cv.getContext("2d");
      const out = {};
      script.scenes.forEach((sc, i) => {
        const seg = p.segs.find((g) => g.type === "line" && g.scene === i + 1 && !g.narr) || p.segs.find((g) => g.type === "line" && g.scene === i + 1);
        if (!seg) return;
        drawFrame(ctx, p, seg.start + Math.min(1.0, seg.dur / 2));
        out[i] = cv.toDataURL("image/jpeg", 0.8);
      });
      setThumbs(out);
    });
    return () => { cancel = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script, view, studio, aspect, language, voiceData, picImgs, subs]);

  useEffect(() => { if (script && studio === "demo" && style !== "captions") ensureVoices(); /* eslint-disable-next-line */ }, [vKey, style, studio]);

  useEffect(() => {
    if (script && Object.values(clips).some((c) => c.state === "done")) saveToLibrary(script, clips);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clips]);

  async function runAgent() {
    stopPlay();
    setBusy(true); setErr(""); setScript(null); setClips({}); setVoiceState(""); setThumbs({});
    const cast = chars.filter((c) => castIds.includes(c.id));
    try {
      const r = await fetch("/api/script", {
        method: "POST", headers,
        body: JSON.stringify({ topic, mode, language, scenes, aspect, narration, castType, cast: cast.map((c) => ({ name: c.name, look: describe(c), personality: c.personality })) }),
      });
      const raw = await r.text();
      let j;
      try { j = JSON.parse(raw); } catch { throw new Error(r.status === 504 || /timeout|An error occurred/i.test(raw) ? "The free story AI took too long to answer. Please press Run agent again." : `Server error (${r.status}). Please try again.`); }
      if (r.status === 401) throw new Error("Please sign in again.");
      if (!r.ok) throw new Error(j.error || "Script failed");
      const s = j.script;
      if (cast.length) s.profiles = Object.fromEntries(cast.map((c) => [c.name, c]));
      else {
        // brand-new characters for this story, generated from the script's descriptions
        const seed = Date.now();
        s.profiles = Object.fromEntries((s.characters || []).map((c, i) => [c.name, characterFromLook(c.name, c.look, seed + i * 101)]));
        s.autoCast = true;
      }
      setScript(s); setSource(j.source); setStudio("demo"); setView("storyboard");
      saveToLibrary(s, {});
    } catch (e) { setErr(String(e.message || e)); }
    setBusy(false);
  }

  function saveToLibrary(s, c) {
    if (String(s.__id || "").startsWith("sample-")) return;
    const id = s.__id || Date.now();
    s.__id = id;
    setLibrary((old) => {
      const prev = old.find((x) => x.id === id);
      const item = { id, at: prev?.at || new Date().toISOString(), name: prev?.name || s.title, mode, language, aspect, script: s, clips: c };
      return [item, ...old.filter((x) => x.id !== id)].slice(0, 60);
    });
  }

  function openProject(it) {
    stopPlay();
    setScript(it.script); setClips(it.clips || {}); setMode(it.mode); setLanguage(it.language); setAspect(it.aspect);
    setSource(it.sample ? "sample" : ""); setStudio("demo"); setView("storyboard"); setVoiceState(""); setPage("create");
  }
  function renameProject(it) {
    const name = window.prompt("Project name", it.name || it.script.title);
    if (name) setLibrary((old) => old.map((x) => (x.id === it.id ? { ...x, name } : x)));
  }
  function duplicateProject(it) {
    const id = Date.now();
    const s = JSON.parse(JSON.stringify(it.script)); s.__id = id;
    setLibrary((old) => [{ ...it, sample: false, id, at: new Date().toISOString(), name: `${it.name || it.script.title} (copy)`, script: s, clips: {} }, ...old]);
  }
  function deleteProject(it) {
    if (window.confirm(`Delete "${it.name || it.script.title}"?`)) setLibrary((old) => old.filter((x) => x.id !== it.id));
  }

  // ---- AI picture story: one AI picture per scene, same characters across scenes ----
  const picKey = script ? `${script.__id || script.title}|${aspect}` : "";
  useEffect(() => {
    if (!pics || pics.key !== picKey || pics.urls.some((u) => !u)) { setPicImgs(null); return; }
    let off = false;
    Promise.all(pics.urls.map(loadImage)).then((imgs) => { if (!off) setPicImgs(imgs); }).catch(() => {});
    return () => { off = true; };
  }, [pics, picKey]);

  async function makePictures() {
    if (!script || picBusy) return;
    setPicBusy(true); setErr("");
    const [width, height] = aspect === "16:9" ? [1344, 768] : aspect === "1:1" ? [1024, 1024] : [768, 1344];
    const urls = pics?.key === picKey ? [...pics.urls] : script.scenes.map(() => "");
    const cast = (script.characters || []).map((c) => `${c.name}: ${c.look || ""}`).join("; ");
    const look = STYLES["3d"].text;
    try {
      let ref = urls.find(Boolean) ? await shrinkDataUrl(urls.find(Boolean), 500) : null;
      // saved 3D characters keep the exact same face in every scene
      const castRefs = await Promise.all(Object.values(script.profiles || {}).filter((c) => c.aiImage).slice(0, 3).map((c) => shrinkDataUrl(c.aiImage, 384)));
      const castNames = Object.values(script.profiles || {}).filter((c) => c.aiImage).slice(0, 3).map((c) => c.name);
      for (let i = 0; i < script.scenes.length; i++) {
        if (urls[i]) continue;
        setPicProgress(`${i + 1}/${script.scenes.length}`);
        const sc = script.scenes[i];
        const mood = moodFromText(...(sc.lines || []).map((l) => l.english || l.roman || ""));
        const prompt = [
          "A single cinematic still frame from an animated short film",
          mode === "funny" && "a hilarious comedy moment, exaggerated cartoon expressions and body language, comic timing, playful and colourful",
          mode === "emotional" && "a touching heartfelt moment, warm soft light",
          sc.action,
          sc.video_prompt || sc.setting,
          cast && `Characters: ${cast}`,
          MOOD_WORDS[mood] && `the speaking character looks ${MOOD_WORDS[mood]}`,
          castRefs.length ? `the characters must look exactly like the reference images (${castNames.map((n, k) => `image ${k} is ${n}`).join(", ")})` : ref && "keep the exact same characters, faces, clothes and art style as image 0",
          "appealing attractive character design, beautiful lighting, high detail",
          aspect === "9:16" ? "vertical composition, characters in the upper two-thirds" : "wide composition",
          look, "no text, no letters, no subtitles, no watermark",
        ].filter(Boolean).join(". ");
        const r = await fetch("/api/image", { method: "POST", headers, body: JSON.stringify({ prompt, width, height, refs: castRefs.length ? castRefs : ref ? [ref] : [] }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || "Picture failed. Please try again.");
        urls[i] = j.image;
        if (!ref) ref = await shrinkDataUrl(j.image, 500);
        setPics({ key: picKey, urls: [...urls] });
      }
    } catch (e) { setErr(String(e.message || e)); }
    setPicProgress(""); setPicBusy(false);
  }

  // when AI pictures are on, 3D pictures are the default and the agent paints them by itself
  useEffect(() => { if (cfg?.images) setStyle((st) => (st === "cartoon" ? "picture" : st)); }, [cfg?.images]);
  useEffect(() => {
    if (cfg?.images && style === "picture" && script && studio === "demo" && !picBusy && pics?.key !== picKey) makePictures();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picKey, style, cfg?.images, studio]);

  function stopPlay() { cancelAnimationFrame(rafRef.current); audioRef.current?.stop(); audioRef.current = null; setPlaying(false); }

  async function play() {
    if (!script) return;
    if (playing) return stopPlay();
    const data = style !== "captions" ? await ensureVoices() : null;
    const p = currentPlan(data);
    await loadFonts();
    const c = canvasRef.current; if (!c) return;
    c.width = p.W; c.height = p.H;
    const ctx = c.getContext("2d");
    stopPlay();
    setPlaying(true);
    const audio = data ? scheduleVoices(p) : null;
    audioRef.current = audio;
    const t0 = performance.now() + 100;
    const loop = () => {
      const t = audio ? audio.ac.currentTime - audio.t0 : (performance.now() - t0) / 1000;
      drawFrame(ctx, p, Math.max(0, Math.min(t, p.duration - 0.001)));
      if (t < p.duration) rafRef.current = requestAnimationFrame(loop);
      else stopPlay();
    };
    loop();
  }

  async function exportVideo() {
    stopPlay(); setErr("");
    const data = style !== "captions" ? await ensureVoices() : null;
    const p0 = currentPlan(data);
    setExporting({ kind: "video", p: 0 });
    try {
      await loadFonts();
      const c = canvasRef.current; c.width = p0.W; c.height = p0.H;
      const { blob, ext } = await recordVideo(c, p0, (p) => setExporting({ kind: "video", p }));
      const name = `${slug()}-${aspect.replace(":", "x")}.${ext}`;
      download(blob, name);
      setLastExport({ blob, name });
    } catch (e) { setErr(String(e.message || e)); }
    setExporting(null);
  }

  async function exportGif() {
    setErr("");
    const data = style !== "captions" ? await ensureVoices() : null;
    setExporting({ kind: "gif", p: 0 });
    try {
      await loadFonts();
      const blob = await makeGif(currentPlan(data), { width: aspect === "16:9" ? 480 : aspect === "1:1" ? 400 : 300, fps: 10, onProgress: (p) => setExporting({ kind: "gif", p }) });
      download(blob, `${slug()}.gif`);
    } catch (e) { setErr(String(e.message || e)); }
    setExporting(null);
  }

  const slug = () => (script?.title || "video").replace(/[^\w]+/g, "-").toLowerCase();

  function editPrompt(i, text) {
    setScript((s) => ({ ...s, scenes: s.scenes.map((sc, k) => (k === i ? { ...sc, video_prompt: text } : sc)) }));
  }

  async function makeClip(sc) {
    const n = sc.n;
    setClips((c) => ({ ...c, [n]: { state: "starting" } }));
    try {
      const r = await fetch("/api/video", { method: "POST", headers, body: JSON.stringify({ prompt: sc.video_prompt, aspect }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      poll(n, j.operation);
    } catch (e) { setClips((c) => ({ ...c, [n]: { state: "error", error: String(e.message || e) } })); }
  }

  function poll(n, op) {
    setClips((c) => ({ ...c, [n]: { state: "rendering", op } }));
    const tick = async () => {
      try {
        const r = await fetch(`/api/video/status?op=${encodeURIComponent(op)}`, { headers });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        if (!j.done) { timers.current[n] = setTimeout(tick, 10000); return; }
        if (j.error) throw new Error(j.error);
        setClips((c) => ({ ...c, [n]: { state: "done", uri: j.uri } }));
      } catch (e) { setClips((c) => ({ ...c, [n]: { state: "error", error: String(e.message || e) } })); }
    };
    timers.current[n] = setTimeout(tick, 10000);
  }

  const fileUrl = (uri) => `/api/video/file?uri=${encodeURIComponent(uri)}`;
  function copy(text, key) { navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(""), 1500); }

  function downloadScript() {
    const s = script;
    const txt = [s.title, s.hook, "",
      ...s.scenes.flatMap((sc) => [`SCENE ${sc.n}: ${sc.setting}`, sc.camera ? `CAMERA: ${sc.camera}` : "", sc.action,
        ...sceneItems(sc).map((l) => `${l.speaker}: ${l.text}\n  ${l.roman || ""}\n  (${l.english || ""})`), `VIDEO PROMPT: ${sc.video_prompt}`, ""]),
      "CAPTIONS", ...Object.entries(s.captions || {}).map(([k, v]) => `${k}: ${v}`), "", (s.hashtags || []).join(" ")].join("\n");
    download(new Blob([txt], { type: "text/plain" }), `${slug()}.txt`);
  }

  if (locked) {
    return (
      <div className="lockwrap">
        <form className="lockcard" onSubmit={(e) => { e.preventDefault(); login(); }}>
          <div className="logo" style={{ marginBottom: 20 }}><span className="mark" />Toon Agent</div>
          <h2>Sign in</h2>
          <p>Enter the access password to open the studio.</p>
          <input type="password" autoComplete="current-password" autoFocus value={passInput} onChange={(e) => setPassInput(e.target.value)} placeholder="Password" />
          {loginErr && <div className="note err">{loginErr}</div>}
          <button className="btn primary block" disabled={loggingIn || !passInput}>{loggingIn ? "Signing in…" : "Continue"}</button>
        </form>
      </div>
    );
  }

  const NAV = [["create", "Video"], ["design", "Design"], ["autopilot", "Autopilot"], ["characters", "Characters"], ["publish", "Publish"], ["library", "Library"], ["settings", "Settings"]];
  const scriptOk = cfg?.script && cfg.script !== "demo";
  const busyMedia = !!exporting || voiceState === "loading";

  const TEMPLATES = [
    { mode: "funny", t: "Tamatar's price goes up and she becomes proud", d: "Fruit & veg drama", ct: "produce" },
    { mode: "emotional", t: "Old aloo is left alone in the fridge", d: "Fruit & veg drama", ct: "produce" },
    { mode: "informative", t: "Karela teacher explains why vegetables are healthy", d: "Fruit & veg lesson", ct: "produce" },
    { mode: "funny", t: "Ammi finds my online shopping parcel", d: "Desi family comedy" },
    { mode: "funny", t: "Load shedding in a cricket final", d: "Relatable humour" },
    { mode: "informative", t: "3 money habits for students", d: "Quick tips" },
    { mode: "informative", t: "Spot a fake WhatsApp message", d: "Explainer" },
    { mode: "emotional", t: "A father's old bicycle", d: "Heart-touching story" },
    { mode: "emotional", t: "Rickshaw driver returns a wallet", d: "Kindness story" },
  ];
  const MODE_ICON = { funny: "😄", informative: "💡", emotional: "❤️", produce: "🍅" };

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topin">
          <button className="logo" onClick={() => { setPage("create"); }}><span className="mark" />Toon Agent</button>
          <nav className="tnav">
            {NAV.map(([k, l]) => (
              <button key={k} className={page === k ? "on" : ""} onClick={() => setPage(k)}>{l}</button>
            ))}
          </nav>
          <div className="tright">
            <span className="pillx"><span className="dot ok" />Free demo</span>
            <button className="btn primary sm" onClick={() => { stopPlay(); setScript(null); setPage("create"); }}>New video</button>
          </div>
        </div>
      </header>

      <main className="main">
          {page === "create" && !script && (
            <div className="hero">
              <h1 className="h-title">What <span className="grad">video</span> do you want to make?</h1>
              <p className="h-sub">Describe an idea. The agent writes the story, draws the storyboard and makes a preview video in Urdu, English or Punjabi.</p>
              <div className="composer">
                <textarea value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Ammi finds out I ordered shoes online…" onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) runAgent(); }} />
                <div className="ctools">
                  <label className="sel"><span>Type</span><select value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                  <label className="sel"><span>Language</span><select value={language} onChange={(e) => setLanguage(e.target.value)}>{LANGS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                  <label className="sel"><span>Format</span><select value={aspect} onChange={(e) => setAspect(e.target.value)}>{FORMATS.map(([k]) => <option key={k} value={k}>{k === "9:16" ? "9:16 Vertical" : k === "1:1" ? "1:1 Square" : "16:9 Wide"}</option>)}</select></label>
                  <label className="sel"><span>Scenes</span><select value={scenes} onChange={(e) => setScenes(Number(e.target.value))}>{[3, 4, 5, 6, 8].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
                  <label className="sel"><span>Characters</span><select value={castIds.length ? "mine" : castType} disabled={!!castIds.length} onChange={(e) => setCastType(e.target.value)}>{castIds.length ? <option value="mine">My picks</option> : null}<option value="people">People</option><option value="produce">Fruits & veg</option><option value="animals">Animals</option></select></label>
                  <label className="sel"><span>Narrator</span><select value={narration ? "on" : "off"} onChange={(e) => setNarration(e.target.value === "on")}><option value="on">On</option><option value="off">Off</option></select></label>
                  <button className="btn primary gen" disabled={busy} onClick={runAgent}>{busy ? <><span className="spin dark" /> Generating…</> : "Generate"}</button>
                </div>
              </div>
              {err && <div className="note err" style={{ marginTop: 12 }}>{err}</div>}
              {busy && <p className="h-wait">Writing the story, scenes and dialogue. This takes 10–30 seconds…</p>}

              <div className="castrow">
                <div className="sechead"><h3>Characters <span>optional</span></h3><button className="link" onClick={() => setPage("characters")}>Manage →</button></div>
                <div className="castpick">
                  {chars.map((c) => {
                    const on = castIds.includes(c.id);
                    return (
                      <button key={c.id} className={on ? "on" : ""} onClick={() => setCastIds((ids) => (on ? ids.filter((x) => x !== c.id) : ids.length < 4 ? [...ids, c.id] : ids))} title={describe(c)}>
                        <Portrait c={c} size={52} />
                        <span>{c.name}</span>
                      </button>
                    );
                  })}
                  <button className="add" onClick={() => setPage("characters")}><b>+</b><span>New</span></button>
                </div>
                <p className="hint">{castIds.length ? `${castIds.length} selected. The story will use them.` : "None selected. The agent creates new characters for this story."}</p>
              </div>

              <div className="sechead" style={{ marginTop: 36 }}><h3>Start from an idea</h3></div>
              <div className="tgrid">
                {TEMPLATES.slice(0, 9).map((x) => (
                  <button key={x.t} className={`tcard m-${x.mode}`} onClick={() => { setMode(x.mode); setTopic(x.t); setCastType(x.ct || "people"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                    <span className="ticon">{MODE_ICON[x.ct || x.mode]}</span>
                    <b>{x.t}</b>
                    <span>{x.d}</span>
                  </button>
                ))}
              </div>

              {(library.length > 0 || SAMPLE_PROJECTS.length > 0) && (
                <>
                  <div className="sechead" style={{ marginTop: 36 }}><h3>Recent projects</h3><button className="link" onClick={() => setPage("library")}>View all →</button></div>
                  <div className="rgrid">
                    {[...library.slice(0, 3), ...SAMPLE_PROJECTS].slice(0, 4).map((it) => (
                      <button key={it.id} className="rcard" onClick={() => openProject(it)}>
                        <span className="rtags"><span className="tag">{it.sample ? "sample" : it.mode}</span><span className="tag">{it.language}</span></span>
                        <b>{it.name || it.script.title}</b>
                        <span>{it.script.hook}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {page === "create" && script && (
            <div className="ws">
              <div className="wshead">
                <div className="wstitle">
                  <button className="link" onClick={() => { stopPlay(); setScript(null); }}>← New video</button>
                  <h1>{script.title}</h1>
                  <p>{script.hook}</p>
                  <div className="rtags" style={{ marginTop: 8 }}>
                    <span className="tag">{mode}</span><span className="tag">{language}</span><span className="tag">{aspect}</span><span className="tag">{script.scenes.length} scenes</span>
                    {source === "demo" && <span className="tag">example story</span>}
                  </div>
                </div>
                <div className="row">
                  <button className="btn" onClick={downloadScript}>Download script</button>
                  <button className="btn primary" onClick={() => { setStudio("demo"); setView("preview"); }}>Preview & export</button>
                </div>
              </div>
              <div className="wstabs">
                {[["storyboard", "Storyboard"], ["preview", "Preview video"], ["captions", "Captions"]].map(([k, l]) => (
                  <button key={k} className={studio === "demo" && view === k ? "on" : ""} onClick={() => { setStudio("demo"); setView(k); }}>{l}</button>
                ))}
                <button className={studio === "ai" ? "on" : ""} onClick={() => { stopPlay(); setStudio("ai"); }}>AI video <span className="lockb">premium</span></button>
              </div>
              <div className="wsbody">
{script && studio === "demo" && view === "storyboard" && script.autoCast && (
                      <div className="newcast">
                        <div>
                          <b>New characters for this story</b>
                          <span>Generated from the script. Save them to reuse in a series.</span>
                        </div>
                        <div className="row">
                          {Object.values(profiles).map((c) => <div key={c.name} className="nc"><Portrait c={c} size={56} /><span>{c.name}</span></div>)}
                          <button className="btn" onClick={() => {
                            const add = Object.values(profiles).filter((c) => !chars.some((x) => x.name === c.name)).map((c, i) => ({ ...c, id: `c${Date.now()}${i}` }));
                            setChars((old) => [...old, ...add]);
                            setScript((sc) => ({ ...sc, autoCast: false }));
                          }}>Save to library</button>
                        </div>
                      </div>
                    )}
                    {script && studio === "demo" && view === "storyboard" && (
                      <div className="board">
                        {script.scenes.map((sc, i) => (
                          <div className="card" key={sc.n}>
                            <div className={`thumb a${aspect.replace(":", "")}`}>{thumbs[i] ? <img src={thumbs[i]} alt={`Scene ${sc.n}`} /> : <span className="spin" />}</div>
                            <div className="cb">
                              <div className="lbl">Scene {sc.n} · {sc.setting}</div>
                              {sc.camera && <div className="cam">🎥 {sc.camera}</div>}
                              <div className="act">{sc.action}</div>
                              {sceneItems(sc).map((l, k) => (
                                <div className="ln" key={k}>
                                  <div className="who" style={l.narr ? { color: "#9fd3ff" } : {}}>{l.narr ? "Narrator" : l.speaker}</div>
                                  {language !== "english" && <div className="ur">{l.text}</div>}
                                  <div>{language === "english" ? l.text : l.roman}</div>
                                  {language !== "english" && <div className="en">{l.english}</div>}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                        <p style={{ gridColumn: "1/-1", fontSize: 12, color: "var(--faint)", margin: 0 }}>{picImgs ? "Each scene is painted by the agent in 3D with the same characters." : picBusy ? `The agent is painting 3D scenes… ${picProgress}` : "Quick sketch frames. Open Preview to see the final video."}</p>
                      </div>
                    )}

                    {script && studio === "demo" && view === "preview" && (
                      <div className="stage">
                        <div className={`canvas-wrap v${aspect.replace(":", "")}`}><canvas ref={canvasRef} /></div>
                        <div>
                          <div className="seg" style={{ maxWidth: 360, marginBottom: 14 }}>
                            <button className={style === "cartoon" ? "on" : ""} onClick={() => { stopPlay(); setStyle("cartoon"); }}>Cartoon + voice</button>
                            {cfg?.images && <button className={style === "picture" ? "on" : ""} onClick={() => { stopPlay(); setStyle("picture"); }}>AI pictures + voice</button>}
                            <button className={style === "captions" ? "on" : ""} onClick={() => { stopPlay(); setStyle("captions"); }}>Text story</button>
                          </div>
                          <p style={{ margin: "0 0 6px", fontWeight: 600 }}>Demo preview · {Math.round(plan.duration)}s</p>
                          <p style={{ margin: "0 0 14px", color: "var(--muted)", lineHeight: 1.6 }}>
                            {style === "picture"
                              ? "Every scene gets its own AI picture with the same characters, a slow cinematic camera move, free AI voices and subtitles."
                              : style === "cartoon"
                              ? "2D cartoon characters act out the full story with free AI voices, lip movement, narration and subtitles. This is a demo render, not AI-generated video."
                              : "Animated text story with subtitles and no characters or voice."}
                          </p>
                          <div className="row" style={{ margin: "0 0 14px", alignItems: "center", gap: 10 }}>
                            <span style={{ fontSize: 13, color: "var(--muted)" }}>On-screen text</span>
                            <div className="seg" style={{ width: 260 }}>
                              {[["off", "None"], ["simple", "Clean subtitle"], ["full", "Full script"]].map(([k, l]) => <button key={k} className={subs === k ? "on" : ""} onClick={() => setSubs(k)}>{l}</button>)}
                            </div>
                          </div>
                          {style === "picture" && (
                            <div style={{ margin: "0 0 14px" }}>
                              {!picImgs && <button className="btn primary" disabled={picBusy} onClick={makePictures}>
                                {picBusy ? `Painting scenes… ${picProgress}` : pics?.key === picKey ? "Finish painting scenes" : "Paint scenes with AI"}
                              </button>}
                              {picImgs && <button className="btn" disabled={picBusy} onClick={() => { stopPlay(); setPics(null); }}>Paint new pictures</button>}
                              {!picImgs && !picBusy && <p style={{ fontSize: 13, color: "var(--muted)", margin: "8px 0 0" }}>About 20 seconds per scene. Until then the preview uses the cartoon.</p>}
                            </div>
                          )}
                          {style !== "captions" && (
                            <p style={{ margin: "0 0 14px", fontSize: 13, color: voiceState === "failed" ? "var(--warn)" : "var(--muted)" }}>
                              <span className={`dot ${voiceState === "ok" ? "ok" : "warn"}`} />
                              {voiceState === "loading" ? `Recording voices… ${Math.round(voiceP * 100)}%` : voiceState === "ok" ? "Voices ready" : voiceState === "failed" ? "Voice unavailable, plays silent" : "Voices load when you press Play"}
                            </p>
                          )}
                          <div className="row">
                            <button className="btn" disabled={busyMedia} onClick={play}>{playing ? "Stop" : "Play"}</button>
                            <button className="btn primary" disabled={busyMedia} onClick={exportVideo}>Export MP4</button>
                            <button className="btn" disabled={busyMedia} onClick={exportGif}>Export GIF</button>
                          </div>
                          {lastExport && !exporting && (
                            <div className="row" style={{ marginTop: 12 }}><span style={{ fontSize: 13, color: "var(--muted)" }}>Exported {lastExport.name}</span><button className="btn" onClick={() => setPage("publish")}>Publish →</button></div>
                          )}
                          {exporting && (
                            <div style={{ marginTop: 14, color: "var(--muted)", fontSize: 13 }}>
                              {exporting.kind === "video" ? "Recording in real time, keep this tab open…" : "Building GIF…"} {Math.round(exporting.p * 100)}%
                              <div className="bar"><i style={{ width: `${exporting.p * 100}%` }} /></div>
                            </div>
                          )}
                          <p style={{ marginTop: 16, fontSize: 12, color: "var(--faint)", lineHeight: 1.6 }}>Format {aspect}: {aspect === "9:16" ? "Shorts, Reels, TikTok" : aspect === "1:1" ? "Instagram and Facebook feed" : "YouTube, LinkedIn"}. MP4 with sound in Chrome and Edge. GIFs have no sound.</p>
                        </div>
                      </div>
                    )}

                    {script && studio === "demo" && view === "captions" && (
                      <div>
                        {Object.entries(script.captions || {}).map(([k, v]) => (
                          <div className="kv" key={k}><b style={{ textTransform: "capitalize" }}>{k}</b><span>{v}</span><button className="btn" onClick={() => copy(`${v}\n\n${(script.hashtags || []).join(" ")}`, k)}>{copied === k ? "Copied" : "Copy"}</button></div>
                        ))}
                        <div className="kv"><b>Hashtags</b><span>{(script.hashtags || []).join(" ")}</span><span /></div>
                        <p style={{ color: "var(--faint)", fontSize: 12 }}>Turn on the platform's "AI-generated" label when you post.</p>
                      </div>
                    )}

                    {studio === "ai" && (
                      <>
                        {!cfg?.video && (
                          <div className="note">
                            <b style={{ color: "var(--ink)" }}>AI video is a premium feature.</b> It turns each scene into a real AI-generated 8-second clip with motion, lip-sync and voice. The scene prompts below are already prepared for it.
                          </div>
                        )}
                        {!script && <div className="empty" style={{ padding: 40 }}>Run the agent first.</div>}
                        {script && aspect === "1:1" && <div className="note">AI video supports 9:16 and 16:9 only. 1:1 clips will be made as 9:16.</div>}
                        {script?.scenes.map((sc, i) => {
                          const c = clips[sc.n] || {};
                          return (
                            <div className="scene" key={sc.n}>
                              <div>
                                <div className="lbl">Scene {sc.n} · {sc.setting}</div>
                                <div className="act">{sc.action}</div>
                                <details>
                                  <summary>Video prompt</summary>
                                  <textarea value={sc.video_prompt} onChange={(e) => editPrompt(i, e.target.value)} />
                                </details>
                                <div className="row" style={{ marginTop: 8 }}>
                                  <button className="btn" onClick={() => copy(sc.video_prompt, `p${sc.n}`)}>{copied === `p${sc.n}` ? "Copied" : "Copy prompt"}</button>
                                </div>
                              </div>
                              <div className="clip">
                                {c.state === "done" ? (
                                  <><video src={fileUrl(c.uri)} controls playsInline /><a className="btn" href={fileUrl(c.uri)} download={`scene-${sc.n}.mp4`}>Download</a></>
                                ) : c.state === "starting" || c.state === "rendering" ? (
                                  <><span className="spin" />Rendering, 1–3 min</>
                                ) : (
                                  <>
                                    {c.state === "error" && <span style={{ color: "var(--err)" }}>{c.error}</span>}
                                    <span>{cfg?.video ? "8-second AI clip" : "Premium"}</span>
                                    <button className="btn" disabled={!cfg?.video} onClick={() => makeClip(sc)}>Generate</button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </>
                    )}
              </div>
            </div>
          )}

          {page === "design" && <DesignStudio cfg={cfg} chars={chars} headers={headers} handle={handle} onManageChars={() => setPage("characters")} />}
          {page === "autopilot" && <Autopilot cfg={cfg} chars={chars} headers={headers} handle={handle} narrator={narrVoice} onSaveProject={(s, meta) => setLibrary((old) => [{ id: s.__id, at: new Date().toISOString(), name: s.title, ...meta, script: s, clips: {} }, ...old].slice(0, 60))} />}
          {page === "characters" && <CharacterStudio chars={chars} setChars={setChars} cfg={cfg} />}
          {page === "publish" && <Publish cfg={cfg} script={script} lastExport={lastExport} />}

          {page === "library" && (
            <>
              <div className="head"><div><h1>Library</h1><p>Your projects are saved in this browser. Sample projects are for client demos.</p></div></div>
              <h3 className="sec">Sample projects</h3>
              <div className="lib">
                {SAMPLE_PROJECTS.map((it) => (
                  <div className="panel proj" key={it.id}>
                    <div onClick={() => openProject(it)}>
                      <div><span className="tag">sample</span><span className="tag">{it.mode}</span><span className="tag">{it.language}</span></div>
                      <p className="pt">{it.name}</p>
                      <p className="ps">{it.script.hook}</p>
                    </div>
                    <div className="row pa"><button className="btn" onClick={() => openProject(it)}>Open</button><button className="btn" onClick={() => duplicateProject(it)}>Duplicate</button></div>
                  </div>
                ))}
              </div>
              <h3 className="sec">My projects</h3>
              {library.length === 0 ? <div className="panel empty"><b>No projects yet</b>Run the agent once and it is saved here.</div> : (
                <div className="lib">
                  {library.map((it) => (
                    <div className="panel proj" key={it.id}>
                      <div onClick={() => openProject(it)}>
                        <div><span className="tag">{it.mode}</span><span className="tag">{it.language}</span><span className="tag">{it.aspect}</span></div>
                        <p className="pt">{it.name || it.script.title}</p>
                        <p className="ps">{it.script.hook}</p>
                        <p style={{ color: "var(--faint)", fontSize: 12, margin: "8px 0 0" }}>{new Date(it.at).toLocaleString()} · {it.script.scenes.length} scenes</p>
                      </div>
                      <div className="row pa">
                        <button className="btn" onClick={() => openProject(it)}>Open</button>
                        <button className="btn" onClick={() => renameProject(it)}>Rename</button>
                        <button className="btn" onClick={() => duplicateProject(it)}>Duplicate</button>
                        <button className="btn" onClick={() => deleteProject(it)}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {page === "settings" && (
            <>
              <div className="head"><div><h1>Settings</h1></div></div>
              <div className="panel" style={{ maxWidth: 640 }}>
                <div className="ph"><h2>Brand</h2></div>
                <div className="pb">
                  <label className="f">Your @handle (shown on videos)</label>
                  <input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@yourchannel" />
                  <label className="f">Narrator voice</label>
                  <div className="seg" style={{ maxWidth: 300 }}>
                    <button className={narrVoice === "male" ? "on" : ""} onClick={() => setNarrVoice("male")}>Male</button>
                    <button className={narrVoice === "female" ? "on" : ""} onClick={() => setNarrVoice("female")}>Female</button>
                  </div>
                </div>
              </div>
              <div className="panel" style={{ maxWidth: 640, marginTop: 16 }}>
                <div className="ph"><h2>Owner setup</h2><span style={{ fontSize: 12, color: "var(--faint)" }}>Only the site owner needs this</span></div>
                <div className="pb">
                  <details>
                  <summary>Show connection status</summary>
                  <div style={{ marginTop: 12 }}>
                  <ul className="list" style={{ margin: 0, paddingLeft: 18 }}>
                    <li><b>Free demo mode:</b> always on. Storyboards, cartoon preview, free voices, MP4 and GIF export.</li>
                    <li><b>Script AI:</b> {scriptOk ? `connected (${cfg.script})` : <>using sample scripts. Add <code>OPENROUTER_API_KEY</code> (free at openrouter.ai/keys) or <code>GROQ_API_KEY</code> in Vercel, then redeploy.</>}</li>
                    <li><b>AI video mode:</b> {cfg?.video ? `connected (${cfg.veoModel})` : <>not connected. Later: add <code>GEMINI_API_KEY</code> (Google AI Studio, billing on), then redeploy.</>}</li>
                    <li><b>YouTube auto-post:</b> {cfg?.youtubeClientId ? "ready" : <>add <code>GOOGLE_CLIENT_ID</code> (Google Cloud OAuth client, free) in Vercel, then redeploy.</>}</li>
                    <li><b>Password:</b> {cfg?.passwordRequired ? "on (secure sign-in, 30-day session)" : <>off. Set <code>APP_PASSWORD</code> in Vercel. Until then AI pictures and AI video stay switched off so nobody else can use up your quota.</>}</li>
                    <li><b>AI pictures:</b> {cfg?.images ? "connected" : cfg?.imagesKeys ? "keys added, needs APP_PASSWORD" : <>add <code>CF_ACCOUNT_ID</code> and <code>CF_API_TOKEN</code> (free Cloudflare Workers AI).</>}</li>
                  </ul>
                  </div>
                  </details>
                  {cfg?.security && (
                    <ul style={{ margin: "12px 0 0", paddingLeft: 18, lineHeight: 1.8, color: "var(--muted)" }}>
                      <li><b>Password strength:</b> {cfg.security.weakPassword ? <span style={{ color: "var(--warn)" }}>weak. Use 12+ characters, e.g. four random words.</span> : "good"}</li>
                      <li><b>Shared protection store:</b> {cfg.security.sharedStore ? "connected (limits and lockouts work across all servers)" : <>not connected. Optional: add a free Upstash Redis store in Vercel (Storage → Upstash) for stronger brute-force protection.</>}</li>
                      <li><b>Session secret:</b> {cfg.security.sessionSecret ? "set" : <>optional. Add <code>SESSION_SECRET</code> (long random text) in Vercel.</>}</li>
                    </ul>
                  )}
                  {cfg?.passwordRequired && (
                    <div className="row" style={{ marginTop: 12 }}>
                      <button className="btn" onClick={logout}>Sign out</button>
                      <button className="btn" onClick={async () => { if (!window.confirm("Sign out on every phone and computer?")) return; await fetch("/api/logout?all=1", { method: "POST" }).catch(() => {}); setCfg((c) => ({ ...c, authed: false })); }}>Sign out all devices</button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
      </main>
    </div>
  );
}
