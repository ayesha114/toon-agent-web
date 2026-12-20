"use client";
import { useEffect, useRef, useState } from "react";
import { buildPlan, drawFrame, loadFonts, recordVideo, makeGif, scheduleVoices } from "../lib/animatic";
import { prepareVoices, sceneItems } from "../lib/voices";
import { demoScript } from "../lib/demo";
import { characterFromLook } from "../lib/chargen";
import Publish from "./Publish";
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

const SAMPLE_PROJECTS = MODES.map(([m], i) => {
  const s = demoScript({ mode: m, scenes: 3, aspect: "9:16", language: "urdu", narration: true });
  s.__id = `sample-${m}`;
  return { id: s.__id, sample: true, at: "2026-12-20T00:00:00Z", mode: m, language: "urdu", aspect: "9:16", name: s.title, script: s, clips: {} };
});

export default function Home() {
  const [page, setPage] = useState("create");
  const [cfg, setCfg] = useState(null);
  const [password, setPassword] = useLocal("ta_pass", "");
  const [passInput, setPassInput] = useState("");
  const [handle, setHandle] = useLocal("ta_handle", "");
  const [narrVoice, setNarrVoice] = useLocal("ta_narrator", "male");
  const [chars, setChars, charsReady] = useLocal("ta_chars", STARTER_CHARACTERS);

  const [topic, setTopic] = useState("");
  const [mode, setMode] = useState("funny");
  const [language, setLanguage] = useState("urdu");
  const [scenes, setScenes] = useState(3);
  const [aspect, setAspect] = useState("9:16");
  const [castIds, setCastIds] = useState([]);
  const [narration, setNarration] = useState(true);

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
    fetch("/api/config").then((r) => r.json()).then(setCfg).catch(() => setCfg({}));
    loadFonts();
    return () => { Object.values(timers.current).forEach(clearTimeout); cancelAnimationFrame(rafRef.current); audioRef.current?.stop(); };
  }, []);

  // keep selected cast valid
  useEffect(() => { if (charsReady) setCastIds((ids) => ids.filter((id) => chars.some((c) => c.id === id))); }, [chars, charsReady]);

  const headers = { "Content-Type": "application/json", "x-app-password": password || "" };
  const locked = cfg?.passwordRequired && !password;
  const profiles = script?.profiles || {};

  const vKey = script ? `${script.__id}|${language}|${narrVoice}|${JSON.stringify(script.scenes.map(sceneItems))}|${JSON.stringify(profiles)}` : "";
  const vd = voiceData && voiceData.forKey === vKey ? voiceData : null;
  const currentPlan = (data) => buildPlan(script, { mode, language, aspect, handle, style, voices: data?.voices, cast: data?.cast || fallbackCast() });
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
  }, [script, mode, language, aspect, handle, view, studio, style, voiceData]);

  // storyboard thumbnails (cartoon frames)
  useEffect(() => {
    if (!script || view !== "storyboard" || studio !== "demo") return;
    let cancel = false;
    loadFonts().then(() => {
      if (cancel) return;
      const p = buildPlan(script, { mode, language, aspect, handle, style: "cartoon", voices: vd?.voices, cast: vd?.cast || fallbackCast() });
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
  }, [script, view, studio, aspect, language, voiceData]);

  useEffect(() => { if (script && studio === "demo" && style === "cartoon") ensureVoices(); /* eslint-disable-next-line */ }, [vKey, style, studio]);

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
        body: JSON.stringify({ topic, mode, language, scenes, aspect, narration, cast: cast.map((c) => ({ name: c.name, look: describe(c), personality: c.personality })) }),
      });
      const raw = await r.text();
      let j;
      try { j = JSON.parse(raw); } catch { throw new Error(r.status === 504 || /timeout|An error occurred/i.test(raw) ? "The free story AI took too long to answer. Please press Run agent again." : `Server error (${r.status}). Please try again.`); }
      if (r.status === 401) { setPassword(""); throw new Error("Wrong password. Enter it again."); }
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

  function stopPlay() { cancelAnimationFrame(rafRef.current); audioRef.current?.stop(); audioRef.current = null; setPlaying(false); }

  async function play() {
    if (!script) return;
    if (playing) return stopPlay();
    const data = style === "cartoon" ? await ensureVoices() : null;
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
    const data = style === "cartoon" ? await ensureVoices() : null;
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
    const data = style === "cartoon" ? await ensureVoices() : null;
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

  const fileUrl = (uri) => `/api/video/file?uri=${encodeURIComponent(uri)}&p=${encodeURIComponent(password || "")}`;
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
      <div className="panel lock">
        <div className="brand" style={{ padding: 0, marginBottom: 16 }}><span className="mark" />Toon Agent</div>
        <label className="f">Access password</label>
        <input type="password" value={passInput} onChange={(e) => setPassInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && setPassword(passInput)} />
        <button className="btn primary block" onClick={() => setPassword(passInput)}>Continue</button>
      </div>
    );
  }

  const NAV = [["create", "Create"], ["characters", "Characters"], ["publish", "Publish"], ["library", "Library"], ["settings", "Settings"]];
  const scriptOk = cfg?.script && cfg.script !== "demo";
  const busyMedia = !!exporting || voiceState === "loading";

  return (
    <div className="app">
      <aside className="side">
        <div className="brand"><span className="mark" />Toon Agent</div>
        {NAV.map(([k, l]) => (
          <button key={k} className={page === k ? "on" : ""} onClick={() => setPage(k)}>
            {l}{k === "library" && <span className="count">{library.length}</span>}{k === "characters" && <span className="count">{chars.length}</span>}
          </button>
        ))}
        <div className="foot">
          <div style={{ color: "var(--muted)", fontWeight: 500, marginBottom: 4 }}>Modes</div>
          <div><span className="dot ok" />Free demo: on</div>
          <div><span className={`dot ${cfg?.video ? "ok" : "warn"}`} />AI video: {cfg?.video ? "on" : "premium"}</div>
        </div>
      </aside>

      <div>
        <div className="mtop">{NAV.map(([k, l]) => <button key={k} className={page === k ? "on" : ""} onClick={() => setPage(k)}>{l}</button>)}</div>
        <main className="main">
          {page === "create" && (
            <>
              <div className="head">
                <div><h1>Create</h1><p>Brief → storyboard → preview video → export. Free demo mode works with no paid services.</p></div>
              </div>
              <div className="work">
                <section className="panel">
                  <div className="ph"><h2>Brief</h2></div>
                  <div className="pb">
                    <label className="f">Content type</label>
                    <div className="seg">{MODES.map(([k, l]) => <button key={k} className={mode === k ? "on" : ""} onClick={() => setMode(k)}>{l}</button>)}</div>
                    <label className="f">Language</label>
                    <div className="seg">{LANGS.map(([k, l]) => <button key={k} className={language === k ? "on" : ""} onClick={() => setLanguage(k)}>{l}</button>)}</div>
                    <label className="f">Cast <span style={{ color: "var(--faint)" }}>{castIds.length ? `(${castIds.length} selected)` : "(none: agent creates new characters)"}</span></label>
                    <div className="castpick">
                      {chars.map((c) => {
                        const on = castIds.includes(c.id);
                        return (
                          <button key={c.id} className={on ? "on" : ""} onClick={() => setCastIds((ids) => (on ? ids.filter((x) => x !== c.id) : ids.length < 4 ? [...ids, c.id] : ids))} title={describe(c)}>
                            <Portrait c={c} size={44} />
                            <span>{c.name}</span>
                          </button>
                        );
                      })}
                      <button className="add" onClick={() => setPage("characters")}>+<span>New</span></button>
                    </div>
                    <label className="f">Idea <span style={{ color: "var(--faint)" }}>(optional)</span></label>
                    <textarea value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Leave empty and the agent picks one" />
                    {cfg && cfg.script === "demo" && (
                      <div className="note" style={{ marginTop: 8, marginBottom: 0, color: "var(--warn)" }}>
                        Example mode: the agent shows ready-made example stories.
                      </div>
                    )}
                    <div className="chips">{IDEAS[mode].map((i) => <button key={i} className="chip" onClick={() => setTopic(i)}>{i}</button>)}</div>
                    <label className="f">Scenes</label>
                    <div className="seg">{[2, 3, 4, 6].map((n) => <button key={n} className={scenes === n ? "on" : ""} onClick={() => setScenes(n)}>{n}</button>)}</div>
                    <label className="f">Format</label>
                    <div className="seg">{FORMATS.map(([k, l]) => <button key={k} className={aspect === k ? "on" : ""} onClick={() => setAspect(k)}>{l}</button>)}</div>
                    <label className="f">Narrator</label>
                    <div className="seg">
                      <button className={narration ? "on" : ""} onClick={() => setNarration(true)}>On</button>
                      <button className={!narration ? "on" : ""} onClick={() => setNarration(false)}>Dialogue only</button>
                    </div>
                    <button className="btn primary block" disabled={busy} onClick={runAgent}>{busy ? <><span className="spin" /> Writing storyboard…</> : "Run agent"}</button>
                    {err && <div className="note err" style={{ marginTop: 12, marginBottom: 0 }}>{err}</div>}
                  </div>
                </section>

                <section className="panel">
                  <div className="ph">
                    <div className="modes">
                      <button className={studio === "demo" ? "on" : ""} onClick={() => setStudio("demo")}>Free demo mode</button>
                      <button className={studio === "ai" ? "on" : ""} onClick={() => { stopPlay(); setStudio("ai"); }}>AI video mode {!cfg?.video && <span className="lockb">premium</span>}</button>
                    </div>
                    {script && <button className="btn" onClick={downloadScript}>Download script</button>}
                  </div>
                  {studio === "demo" && script && (
                    <div className="subtabs">
                      {[["storyboard", "Storyboard"], ["preview", "Preview video"], ["captions", "Captions"]].map(([k, l]) => (
                        <button key={k} className={view === k ? "on" : ""} onClick={() => setView(k)}>{l}</button>
                      ))}
                    </div>
                  )}
                  <div className="pb">
                    {!script && !busy && (
                      <div className="empty"><b>No project open</b>Fill in the brief and run the agent, or open a sample project from the Library.
                        <div style={{ marginTop: 16 }}><button className="btn" onClick={() => setPage("library")}>Open samples</button></div>
                      </div>
                    )}
                    {busy && <div className="empty"><span className="spin" /><br /><br />Picking the strongest idea, writing scenes, dialogue and camera directions…</div>}

                    {script && (
                      <div style={{ marginBottom: 16 }}>
                        {source === "demo" && <div className="note">Example story</div>}
                        <p className="stitle">{script.title}</p>
                        <p className="shook">{script.hook}</p>
                      </div>
                    )}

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
                        <p style={{ gridColumn: "1/-1", fontSize: 12, color: "var(--faint)", margin: 0 }}>Storyboard frames are drawn by the free demo renderer. In AI video mode each scene becomes a real 8-second AI clip.</p>
                      </div>
                    )}

                    {script && studio === "demo" && view === "preview" && (
                      <div className="stage">
                        <div className={`canvas-wrap v${aspect.replace(":", "")}`}><canvas ref={canvasRef} /></div>
                        <div>
                          <div className="seg" style={{ maxWidth: 360, marginBottom: 14 }}>
                            <button className={style === "cartoon" ? "on" : ""} onClick={() => { stopPlay(); setStyle("cartoon"); }}>Cartoon + voice</button>
                            <button className={style === "captions" ? "on" : ""} onClick={() => { stopPlay(); setStyle("captions"); }}>Text story</button>
                          </div>
                          <p style={{ margin: "0 0 6px", fontWeight: 600 }}>Demo preview · {Math.round(plan.duration)}s</p>
                          <p style={{ margin: "0 0 14px", color: "var(--muted)", lineHeight: 1.6 }}>
                            {style === "cartoon"
                              ? "2D cartoon characters act out the full story with free AI voices, lip movement, narration and subtitles. This is a demo render, not AI-generated video."
                              : "Animated text story with subtitles and no characters or voice."}
                          </p>
                          {style === "cartoon" && (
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
                </section>
              </div>
            </>
          )}

          {page === "characters" && <CharacterStudio chars={chars} setChars={setChars} />}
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
                    <li><b>Password:</b> {cfg?.passwordRequired ? "on" : <>off. Set <code>APP_PASSWORD</code> before sharing.</>}</li>
                  </ul>
                  </div>
                  </details>
                  {cfg?.passwordRequired && <button className="btn" style={{ marginTop: 12 }} onClick={() => setPassword("")}>Sign out</button>}
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
