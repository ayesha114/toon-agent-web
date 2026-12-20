"use client";
import { useEffect, useRef, useState } from "react";

const MODES = [
  ["funny", "Funny"],
  ["informative", "Informative"],
  ["emotional", "Emotional"],
];
const LANGS = [
  ["urdu", "Urdu"],
  ["english", "English"],
  ["punjabi", "Punjabi"],
];
const IDEAS = {
  funny: ["Ammi finds my online shopping parcel", "Shaadi mein khana khulnay ka intezar", "Load shedding during a cricket final", "Boss calls on Eid day"],
  informative: ["Why you should not charge your phone overnight", "3 money habits every student should start", "What happens if you skip breakfast", "How to spot a fake WhatsApp message"],
  emotional: ["A father's old bicycle", "Mother waiting for her son's call", "Friend who paid my university fee secretly", "Rickshaw driver returns a lost wallet"],
};

function useLocal(key, init) {
  const [v, setV] = useState(init);
  useEffect(() => {
    try {
      const s = localStorage.getItem(key);
      if (s) setV(JSON.parse(s));
    } catch {}
  }, [key]);
  const set = (nv) => {
    setV((old) => {
      const val = typeof nv === "function" ? nv(old) : nv;
      try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
      return val;
    });
  };
  return [v, set];
}

export default function Home() {
  const [tab, setTab] = useState("create");
  const [cfg, setCfg] = useState(null);
  const [password, setPassword] = useLocal("ta_pass", "");
  const [passInput, setPassInput] = useState("");

  const [topic, setTopic] = useState("");
  const [mode, setMode] = useState("funny");
  const [language, setLanguage] = useState("urdu");
  const [scenes, setScenes] = useState(3);
  const [aspect, setAspect] = useState("9:16");

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [script, setScript] = useState(null);
  const [source, setSource] = useState("");
  const [clips, setClips] = useState({}); // n -> {state, uri, error}
  const [library, setLibrary] = useLocal("ta_library", []);
  const [copied, setCopied] = useState("");
  const timers = useRef({});

  useEffect(() => {
    fetch("/api/config").then((r) => r.json()).then(setCfg).catch(() => setCfg({}));
    return () => Object.values(timers.current).forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (script && Object.values(clips).some((c) => c.state === "done")) saveToLibrary(script, clips);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clips]);

  const headers = { "Content-Type": "application/json", "x-app-password": password || "" };
  const locked = cfg?.passwordRequired && !password;

  async function writeScript() {
    setBusy(true); setErr(""); setScript(null); setClips({});
    try {
      const r = await fetch("/api/script", { method: "POST", headers, body: JSON.stringify({ topic, mode, language, scenes, aspect }) });
      const j = await r.json();
      if (r.status === 401) { setPassword(""); throw new Error("Wrong password, enter it again."); }
      if (!r.ok) throw new Error(j.error || "Script failed");
      setScript(j.script); setSource(j.source);
      saveToLibrary(j.script, {});
    } catch (e) { setErr(String(e.message || e)); }
    setBusy(false);
  }

  function saveToLibrary(s, c) {
    const item = { id: s.__id || Date.now(), at: new Date().toISOString(), mode, language, aspect, script: s, clips: c };
    s.__id = item.id;
    setLibrary((old) => [item, ...old.filter((x) => x.id !== item.id)].slice(0, 50));
  }

  function editPrompt(i, text) {
    setScript((s) => { const n = { ...s, scenes: s.scenes.map((sc, k) => (k === i ? { ...sc, video_prompt: text } : sc)) }; return n; });
  }

  async function makeClip(sc) {
    const n = sc.n;
    setClips((c) => ({ ...c, [n]: { state: "starting" } }));
    try {
      const r = await fetch("/api/video", { method: "POST", headers, body: JSON.stringify({ prompt: sc.video_prompt, aspect }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      poll(n, j.operation);
    } catch (e) {
      setClips((c) => ({ ...c, [n]: { state: "error", error: String(e.message || e) } }));
    }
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
      } catch (e) {
        setClips((c) => ({ ...c, [n]: { state: "error", error: String(e.message || e) } }));
      }
    };
    timers.current[n] = setTimeout(tick, 10000);
  }

  function makeAll() { script.scenes.forEach((sc) => { const st = clips[sc.n]?.state; if (!st || st === "error") makeClip(sc); }); }

  function fileUrl(uri) { return `/api/video/file?uri=${encodeURIComponent(uri)}&p=${encodeURIComponent(password || "")}`; }

  function copy(text, key) {
    navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(""), 1500);
  }

  function downloadScript() {
    const s = script;
    const txt = [
      s.title, s.hook, "",
      ...s.scenes.flatMap((sc) => [`SCENE ${sc.n}: ${sc.setting}`, sc.action, ...sc.lines.map((l) => `${l.speaker}: ${l.text}\n  ${l.roman}\n  (${l.english})`), `VIDEO PROMPT: ${sc.video_prompt}`, ""]),
      "CAPTIONS", ...Object.entries(s.captions || {}).map(([k, v]) => `${k}: ${v}`), "", (s.hashtags || []).join(" "),
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/plain" }));
    a.download = `${(s.title || "script").replace(/[^\w]+/g, "-")}.txt`;
    a.click();
  }

  const doneCount = script ? script.scenes.filter((sc) => clips[sc.n]?.state === "done").length : 0;
  const stage = !script ? 1 : doneCount === 0 ? 2 : doneCount < script.scenes.length ? 3 : 4;

  if (locked) {
    return (
      <div className="lock card">
        <div className="logo"><i />Toon Agent Studio</div>
        <p className="sub" style={{ marginTop: 12 }}>Enter the password the owner gave you.</p>
        <input type="password" value={passInput} onChange={(e) => setPassInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && setPassword(passInput)} />
        <button className="btn primary wide" onClick={() => setPassword(passInput)}>Enter</button>
      </div>
    );
  }

  return (
    <>
      <header className="top">
        <div className="top-in">
          <div className="logo"><i />Toon Agent Studio</div>
          <nav className="nav">
            {[["create", "Create"], ["library", `Library (${library.length})`], ["setup", "Setup"]].map(([k, l]) => (
              <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
            ))}
          </nav>
          <div className="status">
            <span className={`pill ${cfg?.script && cfg.script !== "demo" ? "ok" : "warn"}`}>Script AI: {cfg?.script === "demo" ? "demo mode" : cfg?.script || "…"}</span>
            <span className={`pill ${cfg?.video ? "ok" : "warn"}`}>Video API: {cfg?.video ? "connected" : "not connected"}</span>
          </div>
        </div>
      </header>

      <main>
        {tab === "create" && (
          <>
            <div className="steps">
              {["Brief", "Agent writes script", "Generate clips", "Download & post"].map((t, i) => (
                <div key={t} className={`step ${stage === i + 1 ? "on" : stage > i + 1 ? "done" : ""}`}><b>{i + 1}</b>{t}</div>
              ))}
            </div>
            <div className="grid">
              <section className="card">
                <h2>Brief</h2>
                <p className="sub">Leave the idea empty and the agent picks the strongest one.</p>
                <label className="f">Content type</label>
                <div className="seg">{MODES.map(([k, l]) => <button key={k} className={mode === k ? "on" : ""} onClick={() => setMode(k)}>{l}</button>)}</div>
                <label className="f">Language</label>
                <div className="seg">{LANGS.map(([k, l]) => <button key={k} className={language === k ? "on" : ""} onClick={() => setLanguage(k)}>{l}</button>)}</div>
                <label className="f">Idea (optional)</label>
                <textarea value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Ammi finds my online shopping parcel" />
                <div className="row" style={{ marginTop: 8 }}>
                  {IDEAS[mode].map((i) => <button key={i} className="btn ghost sm" onClick={() => setTopic(i)}>{i}</button>)}
                </div>
                <label className="f">Length</label>
                <div className="seg">{[2, 3, 4, 6].map((n) => <button key={n} className={scenes === n ? "on" : ""} onClick={() => setScenes(n)}>{n * 8}s</button>)}</div>
                <label className="f">Format</label>
                <div className="seg">
                  <button className={aspect === "9:16" ? "on" : ""} onClick={() => setAspect("9:16")}>9:16 Shorts/Reels</button>
                  <button className={aspect === "16:9" ? "on" : ""} onClick={() => setAspect("16:9")}>16:9 YouTube</button>
                </div>
                <button className="btn primary wide" disabled={busy} onClick={writeScript}>{busy ? "Agent is writing…" : "Run agent"}</button>
                {err && <div className="note err">{err}</div>}
              </section>

              <section className="card">
                {!script && !busy && (
                  <div className="empty"><div className="big">🎬</div>Your script, scenes and video prompts will appear here.</div>
                )}
                {busy && <div className="empty"><div className="spin" style={{ margin: "0 auto 12px" }} />Thinking of ideas, picking the best one and writing scenes…</div>}
                {script && (
                  <>
                    {source === "demo" && <div className="note">Demo mode: this is a sample script. Add a free GROQ_API_KEY in Vercel to get a fresh script every time (see Setup).</div>}
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <div>
                        <p className="title">{script.title}</p>
                        <p className="hook">{script.hook}</p>
                      </div>
                      <div className="row">
                        <button className="btn ghost sm" onClick={downloadScript}>Download script</button>
                        <button className="btn sm" disabled={!cfg?.video} onClick={makeAll} title={cfg?.video ? "" : "Connect the video API first"}>Generate all clips</button>
                      </div>
                    </div>
                    <div className="chars">{(script.characters || []).map((c) => <div className="char" key={c.name}><b>{c.name}</b>{c.look}</div>)}</div>

                    {script.scenes.map((sc, i) => {
                      const c = clips[sc.n] || {};
                      return (
                        <div className="scene" key={sc.n}>
                          <div>
                            <div className="hd">SCENE {sc.n} · {sc.setting}</div>
                            <div style={{ fontSize: 13 }}>{sc.action}</div>
                            {sc.lines?.map((l, k) => (
                              <div className="line" key={k}>
                                <div className="who">{l.speaker}</div>
                                {language !== "english" && <div className="ur">{l.text}</div>}
                                <div className="ro">{language === "english" ? l.text : l.roman}</div>
                                {language !== "english" && <div className="en">{l.english}</div>}
                              </div>
                            ))}
                            <label className="f">Video prompt (you can edit)</label>
                            <textarea value={sc.video_prompt} onChange={(e) => editPrompt(i, e.target.value)} />
                            <div className="row" style={{ marginTop: 6 }}>
                              <button className="btn ghost sm" onClick={() => copy(sc.video_prompt, `p${sc.n}`)}>{copied === `p${sc.n}` ? "Copied" : "Copy prompt"}</button>
                            </div>
                          </div>
                          <div className="clip">
                            {c.state === "done" ? (
                              <>
                                <video src={fileUrl(c.uri)} controls playsInline />
                                <a className="btn ghost sm" href={fileUrl(c.uri)} download={`scene-${sc.n}.mp4`}>Download</a>
                              </>
                            ) : c.state === "starting" || c.state === "rendering" ? (
                              <><div className="spin" />Rendering… usually 1–3 min</>
                            ) : (
                              <>
                                {c.state === "error" && <span style={{ color: "var(--err)" }}>{c.error}</span>}
                                <span>8-second real AI clip</span>
                                <button className="btn sm" disabled={!cfg?.video} onClick={() => makeClip(sc)}>{cfg?.video ? "Generate clip" : "Video API not connected"}</button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    <h2 style={{ marginTop: 20 }}>Captions</h2>
                    {Object.entries(script.captions || {}).map(([k, v]) => (
                      <div className="cap" key={k}><b>{k}</b><span>{v}</span><button className="btn ghost sm" onClick={() => copy(`${v}\n\n${(script.hashtags || []).join(" ")}`, k)}>{copied === k ? "Copied" : "Copy"}</button></div>
                    ))}
                    <div className="cap"><b>Hashtags</b><span>{(script.hashtags || []).join(" ")}</span><span /></div>
                    <div className="note">Tip: join the downloaded clips in CapCut (free), add subtitles, and turn on the "AI-generated" label when you post.</div>
                  </>
                )}
              </section>
            </div>
          </>
        )}

        {tab === "library" && (
          <>
            {library.length === 0 ? <div className="card empty">Nothing yet. Run the agent once.</div> : (
              <div className="lib">
                {library.map((it) => (
                  <div className="card" key={it.id} onClick={() => { setScript(it.script); setClips(it.clips || {}); setMode(it.mode); setLanguage(it.language); setAspect(it.aspect); setTab("create"); }}>
                    <div><span className="tag">{it.mode}</span><span className="tag">{it.language}</span><span className="tag">{it.aspect}</span></div>
                    <h2 style={{ marginTop: 10 }}>{it.script.title}</h2>
                    <p className="sub">{it.script.hook}</p>
                    <p className="sub">{new Date(it.at).toLocaleString()} · {Object.values(it.clips || {}).filter((c) => c.state === "done").length}/{it.script.scenes.length} clips</p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === "setup" && (
          <div className="card setup">
            <h2>Setup status</h2>
            <ul>
              <li>Script AI: <b>{cfg?.script}</b> {cfg?.script === "demo" && <>– add <code>GROQ_API_KEY</code> (free at console.groq.com/keys) in Vercel → Settings → Environment Variables, then redeploy.</>}</li>
              <li>Video API: <b>{cfg?.video ? `connected (${cfg.veoModel})` : "not connected"}</b> {!cfg?.video && <>– add <code>GEMINI_API_KEY</code> from aistudio.google.com with billing on, then redeploy.</>}</li>
              <li>Password: <b>{cfg?.passwordRequired ? "on" : "off"}</b> {!cfg?.passwordRequired && <>– set <code>APP_PASSWORD</code> before sharing, so strangers can't use your video credit.</>}</li>
            </ul>
            {cfg?.passwordRequired && <button className="btn ghost sm" onClick={() => setPassword("")}>Log out</button>}
          </div>
        )}
      </main>
    </>
  );
}
