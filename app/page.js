"use client";
import { useEffect, useRef, useState } from "react";
import { buildPlan, drawFrame, loadFonts, recordVideo, makeGif, scheduleVoices } from "../lib/animatic";
import { prepareVoices } from "../lib/voices";

const MODES = [["funny", "Funny"], ["informative", "Informative"], ["emotional", "Emotional"]];
const LANGS = [["urdu", "Urdu"], ["english", "English"], ["punjabi", "Punjabi"]];
const IDEAS = {
  funny: ["Ammi finds my online shopping parcel", "Waiting for food at a shaadi", "Load shedding in a cricket final", "Boss calls on Eid day"],
  informative: ["Don't charge your phone overnight", "3 money habits for students", "What happens if you skip breakfast", "Spot a fake WhatsApp message"],
  emotional: ["A father's old bicycle", "Mother waiting for a call", "Friend who paid my fee secretly", "Rickshaw driver returns a wallet"],
};

function useLocal(key, init) {
  const [v, setV] = useState(init);
  useEffect(() => {
    try { const s = localStorage.getItem(key); if (s) setV(JSON.parse(s)); } catch {}
  }, [key]);
  const set = (nv) => setV((old) => {
    const val = typeof nv === "function" ? nv(old) : nv;
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
    return val;
  });
  return [v, set];
}

function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export default function Home() {
  const [page, setPage] = useState("create");
  const [cfg, setCfg] = useState(null);
  const [password, setPassword] = useLocal("ta_pass", "");
  const [passInput, setPassInput] = useState("");
  const [handle, setHandle] = useLocal("ta_handle", "");

  const [topic, setTopic] = useState("");
  const [mode, setMode] = useState("funny");
  const [language, setLanguage] = useState("urdu");
  const [scenes, setScenes] = useState(3);
  const [aspect, setAspect] = useState("9:16");

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [script, setScript] = useState(null);
  const [source, setSource] = useState("");
  const [view, setView] = useState("preview");
  const [clips, setClips] = useState({});
  const [library, setLibrary] = useLocal("ta_library", []);
  const [copied, setCopied] = useState("");
  const [exporting, setExporting] = useState(null); // {kind, p}
  const [playing, setPlaying] = useState(false);
  const [style, setStyle] = useState("cartoon");
  const [voiceData, setVoiceData] = useState(null); // {voices, cast, forKey}
  const [voiceState, setVoiceState] = useState(""); // "", "loading", "ok", "failed"
  const [voiceP, setVoiceP] = useState(0);
  const audioRef = useRef(null);
  const timers = useRef({});
  const canvasRef = useRef(null);
  const rafRef = useRef(0);

  useEffect(() => {
    fetch("/api/config").then((r) => r.json()).then(setCfg).catch(() => setCfg({}));
    loadFonts();
    return () => { Object.values(timers.current).forEach(clearTimeout); cancelAnimationFrame(rafRef.current); };
  }, []);

  const vKey = script ? `${script.__id}|${language}|${JSON.stringify(script.scenes.map((x) => x.lines))}` : "";
  const vd = voiceData && voiceData.forKey === vKey ? voiceData : null;
  const plan = script ? buildPlan(script, { mode, language, aspect, handle, style, voices: vd?.voices, cast: vd?.cast }) : null;

  async function ensureVoices() {
    if (!script || vd || voiceState === "failed") return vd;
    setVoiceState("loading"); setVoiceP(0);
    try {
      const r = await prepareVoices(script, language, headers, setVoiceP);
      const data = { ...r, forKey: vKey };
      setVoiceData(data); setVoiceState("ok");
      return data;
    } catch (e) {
      setVoiceState("failed"); setErr(`Free voice is not available right now (${e.message}). The video will play without voice.`);
      return null;
    }
  }
  function currentPlan(data) {
    return buildPlan(script, { mode, language, aspect, handle, style, voices: data?.voices, cast: data?.cast });
  }

  // draw first frame whenever the script/settings change
  useEffect(() => {
    if (!plan || !canvasRef.current || playing || exporting) return;
    const c = canvasRef.current;
    c.width = plan.W; c.height = plan.H;
    loadFonts().then(() => drawFrame(c.getContext("2d"), plan, 1.2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script, mode, language, aspect, handle, view, style, voiceData]);

  // fetch voices as soon as a script arrives
  useEffect(() => { if (script && style === "cartoon") ensureVoices(); /* eslint-disable-next-line */ }, [vKey, style]);

  useEffect(() => {
    if (script && Object.values(clips).some((c) => c.state === "done")) saveToLibrary(script, clips);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clips]);

  const headers = { "Content-Type": "application/json", "x-app-password": password || "" };
  const locked = cfg?.passwordRequired && !password;

  async function runAgent() {
    setBusy(true); setErr(""); setScript(null); setClips({});
    try {
      const r = await fetch("/api/script", { method: "POST", headers, body: JSON.stringify({ topic, mode, language, scenes, aspect }) });
      const j = await r.json();
      if (r.status === 401) { setPassword(""); throw new Error("Wrong password. Enter it again."); }
      if (!r.ok) throw new Error(j.error || "Script failed");
      setScript(j.script); setSource(j.source); setView("preview");
      saveToLibrary(j.script, {});
    } catch (e) { setErr(String(e.message || e)); }
    setBusy(false);
  }

  function saveToLibrary(s, c) {
    const id = s.__id || Date.now();
    s.__id = id;
    const item = { id, at: new Date().toISOString(), mode, language, aspect, script: s, clips: c };
    setLibrary((old) => [item, ...old.filter((x) => x.id !== id)].slice(0, 50));
  }

  function stopPlay() { cancelAnimationFrame(rafRef.current); audioRef.current?.stop(); audioRef.current = null; setPlaying(false); }

  async function play() {
    if (!script) return;
    if (playing) return stopPlay();
    const data = style === "cartoon" ? await ensureVoices() : null;
    const p = currentPlan(data);
    await loadFonts();
    const c = canvasRef.current; c.width = p.W; c.height = p.H;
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
    stopPlay();
    setErr("");
    const data = style === "cartoon" ? await ensureVoices() : null;
    const p0 = currentPlan(data);
    setExporting({ kind: "video", p: 0 });
    try {
      await loadFonts();
      const c = canvasRef.current; c.width = p0.W; c.height = p0.H;
      const { blob, ext } = await recordVideo(c, p0, (p) => setExporting({ kind: "video", p }));
      download(blob, `${slug()}.${ext}`);
    } catch (e) { setErr(String(e.message || e)); }
    setExporting(null);
  }

  async function exportGif() {
    setExporting({ kind: "gif", p: 0 }); setErr("");
    try {
      await loadFonts();
      const data = style === "cartoon" ? await ensureVoices() : null;
      const blob = await makeGif(currentPlan(data), { width: aspect === "16:9" ? 480 : 300, fps: 10, onProgress: (p) => setExporting({ kind: "gif", p }) });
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
      ...s.scenes.flatMap((sc) => [`SCENE ${sc.n}: ${sc.setting}`, sc.action, ...sc.lines.map((l) => `${l.speaker}: ${l.text}\n  ${l.roman || ""}\n  (${l.english || ""})`), `VIDEO PROMPT: ${sc.video_prompt}`, ""]),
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

  const NAV = [["create", "Create"], ["library", "Library"], ["settings", "Settings"]];
  const scriptOk = cfg?.script && cfg.script !== "demo";

  return (
    <div className="app">
      <aside className="side">
        <div className="brand"><span className="mark" />Toon Agent</div>
        {NAV.map(([k, l]) => (
          <button key={k} className={page === k ? "on" : ""} onClick={() => setPage(k)}>
            {l}{k === "library" && <span className="count">{library.length}</span>}
          </button>
        ))}
        <div className="foot">
          <div><span className={`dot ${scriptOk ? "ok" : "warn"}`} />Script AI {scriptOk ? cfg.script : "demo"}</div>
          <div><span className={`dot ${cfg?.video ? "ok" : "warn"}`} />Real video {cfg?.video ? "on" : "off"}</div>
        </div>
      </aside>

      <div>
        <div className="mtop">{NAV.map(([k, l]) => <button key={k} className={page === k ? "on" : ""} onClick={() => setPage(k)}>{l}</button>)}</div>
        <main className="main">
          {page === "create" && (
            <>
              <div className="head">
                <div><h1>Create</h1><p>Write a script, preview it as a video, export MP4 or GIF.</p></div>
              </div>
              <div className="work">
                <section className="panel">
                  <div className="ph"><h2>Brief</h2></div>
                  <div className="pb">
                    <label className="f">Content type</label>
                    <div className="seg">{MODES.map(([k, l]) => <button key={k} className={mode === k ? "on" : ""} onClick={() => setMode(k)}>{l}</button>)}</div>
                    <label className="f">Language</label>
                    <div className="seg">{LANGS.map(([k, l]) => <button key={k} className={language === k ? "on" : ""} onClick={() => setLanguage(k)}>{l}</button>)}</div>
                    <label className="f">Idea <span style={{ color: "var(--faint)" }}>(optional)</span></label>
                    <textarea value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Leave empty and the agent picks one" />
                    <div className="chips">{IDEAS[mode].map((i) => <button key={i} className="chip" onClick={() => setTopic(i)}>{i}</button>)}</div>
                    <label className="f">Length</label>
                    <div className="seg">{[2, 3, 4, 6].map((n) => <button key={n} className={scenes === n ? "on" : ""} onClick={() => setScenes(n)}>{n} scenes</button>)}</div>
                    <label className="f">Format</label>
                    <div className="seg">
                      <button className={aspect === "9:16" ? "on" : ""} onClick={() => setAspect("9:16")}>9:16 vertical</button>
                      <button className={aspect === "16:9" ? "on" : ""} onClick={() => setAspect("16:9")}>16:9 wide</button>
                    </div>
                    <button className="btn primary block" disabled={busy} onClick={runAgent}>{busy ? <><span className="spin" /> Writing…</> : "Run agent"}</button>
                    {err && <div className="note err" style={{ marginTop: 12, marginBottom: 0 }}>{err}</div>}
                  </div>
                </section>

                <section className="panel">
                  <div className="ph">
                    <div className="tabs">
                      {[["preview", "Free video"], ["script", "Script"], ["ai", "Real AI clips"], ["captions", "Captions"]].map(([k, l]) => (
                        <button key={k} className={view === k ? "on" : ""} disabled={!script} onClick={() => setView(k)}>{l}</button>
                      ))}
                    </div>
                    {script && <button className="btn" onClick={downloadScript}>Download script</button>}
                  </div>
                  <div className="pb">
                    {!script && !busy && <div className="empty"><b>No script yet</b>Fill in the brief and run the agent.</div>}
                    {busy && <div className="empty"><span className="spin" /><br /><br />Picking the strongest idea and writing scenes…</div>}

                    {script && (
                      <>
                        {source === "demo" && <div className="note">Demo script. Add a free <code>GROQ_API_KEY</code> in Vercel for a new script every run.</div>}
                        <p className="stitle">{script.title}</p>
                        <p className="shook">{script.hook}</p>
                      </>
                    )}

                    {script && view === "preview" && (
                      <div className="stage" style={{ marginTop: 18 }}>
                        <div className={`canvas-wrap ${aspect === "16:9" ? "v169" : "v916"}`}><canvas ref={canvasRef} /></div>
                        <div>
                          <div className="seg" style={{ maxWidth: 360, marginBottom: 14 }}>
                            <button className={style === "cartoon" ? "on" : ""} onClick={() => { stopPlay(); setStyle("cartoon"); }}>Cartoon + voice</button>
                            <button className={style === "captions" ? "on" : ""} onClick={() => { stopPlay(); setStyle("captions"); }}>Text story</button>
                          </div>
                          <p style={{ margin: "0 0 16px", color: "var(--muted)", lineHeight: 1.6 }}>
                            {style === "cartoon"
                              ? <>Free test video: cartoon characters act out your script and talk with an AI voice, mouths moving with the words. {Math.round(plan.duration)} seconds. Real AI video replaces this once the API is on.</>
                              : <>Animated text story with no characters or voice, {Math.round(plan.duration)} seconds.</>}
                          </p>
                          {style === "cartoon" && (
                            <p style={{ margin: "0 0 14px", fontSize: 13, color: voiceState === "failed" ? "var(--warn)" : "var(--muted)" }}>
                              <span className={`dot ${voiceState === "ok" ? "ok" : "warn"}`} />
                              {voiceState === "loading" ? `Recording voices… ${Math.round(voiceP * 100)}%` : voiceState === "ok" ? "Voices ready" : voiceState === "failed" ? "Voice unavailable, plays silent" : "Voices load when you press Play"}
                            </p>
                          )}
                          <div className="row">
                            <button className="btn" disabled={!!exporting || voiceState === "loading"} onClick={play}>{playing ? "Stop" : "Play"}</button>
                            <button className="btn primary" disabled={!!exporting || voiceState === "loading"} onClick={exportVideo}>Export video</button>
                            <button className="btn" disabled={!!exporting || voiceState === "loading"} onClick={exportGif}>Export GIF</button>
                          </div>
                          {exporting && (
                            <div style={{ marginTop: 14, color: "var(--muted)", fontSize: 13 }}>
                              {exporting.kind === "video" ? "Recording video in real time, keep this tab open…" : "Building GIF…"} {Math.round(exporting.p * 100)}%
                              <div className="bar"><i style={{ width: `${exporting.p * 100}%` }} /></div>
                            </div>
                          )}
                          <p style={{ marginTop: 16, fontSize: 12, color: "var(--faint)" }}>Video exports as MP4 with sound in Chrome and Edge (WebM in some browsers). It records in real time, so keep the tab open. GIFs have no sound. Set your @handle in Settings.</p>
                        </div>
                      </div>
                    )}

                    {script && view === "script" && (
                      <>
                        <div className="cast">{(script.characters || []).map((c) => <div key={c.name}><b>{c.name}</b>{c.look}</div>)}</div>
                        {script.scenes.map((sc) => (
                          <div key={sc.n} style={{ borderTop: "1px solid var(--line)", padding: "14px 0" }}>
                            <div className="scene" style={{ border: 0, padding: 0, display: "block" }}>
                              <div className="lbl">Scene {sc.n} · {sc.setting}</div>
                              <div className="act">{sc.action}</div>
                              {sc.lines?.map((l, k) => (
                                <div className="ln" key={k}>
                                  <div className="who">{l.speaker}</div>
                                  {language !== "english" && <div className="ur">{l.text}</div>}
                                  <div>{language === "english" ? l.text : l.roman}</div>
                                  {language !== "english" && <div className="en">{l.english}</div>}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </>
                    )}

                    {script && view === "ai" && (
                      <>
                        {!cfg?.video && <div className="note" style={{ marginTop: 16 }}>Real AI video is off. Add <code>GEMINI_API_KEY</code> in Vercel, then redeploy. Until then you can copy each prompt into Google Flow.</div>}
                        {script.scenes.map((sc, i) => {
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
                                    <span>8-second clip</span>
                                    <button className="btn" disabled={!cfg?.video} onClick={() => makeClip(sc)}>Generate</button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </>
                    )}

                    {script && view === "captions" && (
                      <div style={{ marginTop: 16 }}>
                        {Object.entries(script.captions || {}).map(([k, v]) => (
                          <div className="kv" key={k}><b style={{ textTransform: "capitalize" }}>{k}</b><span>{v}</span><button className="btn" onClick={() => copy(`${v}\n\n${(script.hashtags || []).join(" ")}`, k)}>{copied === k ? "Copied" : "Copy"}</button></div>
                        ))}
                        <div className="kv"><b>Hashtags</b><span>{(script.hashtags || []).join(" ")}</span><span /></div>
                        <p style={{ color: "var(--faint)", fontSize: 12 }}>Turn on the platform's "AI-generated" label when you post.</p>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}

          {page === "library" && (
            <>
              <div className="head"><div><h1>Library</h1><p>Saved in this browser.</p></div></div>
              {library.length === 0 ? <div className="panel empty"><b>Empty</b>Run the agent once.</div> : (
                <div className="lib">
                  {library.map((it) => (
                    <div className="panel" key={it.id} onClick={() => { setScript(it.script); setClips(it.clips || {}); setMode(it.mode); setLanguage(it.language); setAspect(it.aspect); setView("preview"); setPage("create"); }}>
                      <div><span className="tag">{it.mode}</span><span className="tag">{it.language}</span><span className="tag">{it.aspect}</span></div>
                      <p style={{ fontWeight: 600, margin: "12px 0 4px" }}>{it.script.title}</p>
                      <p style={{ color: "var(--muted)", margin: 0 }}>{it.script.hook}</p>
                      <p style={{ color: "var(--faint)", fontSize: 12, margin: "10px 0 0" }}>{new Date(it.at).toLocaleString()}</p>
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
                </div>
              </div>
              <div className="panel" style={{ maxWidth: 640, marginTop: 16 }}>
                <div className="ph"><h2>Connections</h2></div>
                <div className="pb">
                  <ul className="list" style={{ margin: 0, paddingLeft: 18 }}>
                    <li><b>Script AI:</b> {scriptOk ? `connected (${cfg.script})` : <>demo. Add <code>GROQ_API_KEY</code> (free at console.groq.com/keys) in Vercel, then redeploy.</>}</li>
                    <li><b>Real AI video:</b> {cfg?.video ? `connected (${cfg.veoModel})` : <>off. Add <code>GEMINI_API_KEY</code> (Google AI Studio, billing on), then redeploy.</>}</li>
                    <li><b>Password:</b> {cfg?.passwordRequired ? "on" : <>off. Set <code>APP_PASSWORD</code> before sharing.</>}</li>
                  </ul>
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
