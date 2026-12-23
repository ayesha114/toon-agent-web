"use client";
import { useEffect, useRef, useState } from "react";
import { writeScript, renderVideo } from "../lib/pipeline";
import { getYouTubeToken, uploadYouTube } from "../lib/youtube";
import { Portrait, describe } from "./CharacterStudio";

const MIX = [["funny", "Funny"], ["informative", "Informative"], ["emotional", "Emotional"]];
const LANGS = [["urdu", "Urdu"], ["english", "English"], ["punjabi", "Punjabi"]];
const STAGE = { planned: "Planned", writing: "Writing script", voices: "Recording voices", render: "Making video", uploading: "Uploading", scheduled: "Scheduled on YouTube", ready: "Video ready", error: "Failed" };

function useLocal(key, init) {
  const [v, setV] = useState(init);
  useEffect(() => { try { const s = localStorage.getItem(key); if (s) setV(JSON.parse(s)); } catch {} }, [key]);
  const set = (nv) => setV((old) => { const val = typeof nv === "function" ? nv(old) : nv; try { localStorage.setItem(key, JSON.stringify(val)); } catch {} return val; });
  return [v, set];
}

const todayISO = () => new Date(Date.now() + 864e5).toISOString().slice(0, 10);
function slotTime(dateStr, time) {
  const [h, m] = time.split(":").map(Number);
  const d = new Date(`${dateStr}T00:00:00`);
  d.setHours(h, m, 0, 0);
  return d;
}

export default function Autopilot({ cfg, chars, headers, handle, narrator, onSaveProject }) {
  const [setup, setSetup] = useLocal("ta_auto_setup", { niche: "Desi family life, funny and relatable", language: "urdu", mix: ["funny", "informative", "emotional"], days: 7, time: "19:00", start: todayISO(), scenes: 3, castIds: [], castType: "people" });
  const [plan, setPlan] = useLocal("ta_auto_plan", []);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [yt, setYt] = useState(null);
  const [running, setRunning] = useState(false);
  const blobs = useRef({});
  const stopRef = useRef(false);
  const canvasRef = useRef(null);
  const [, force] = useState(0);

  const S = (k, v) => setSetup((o) => ({ ...o, [k]: v }));
  const upd = (id, patch) => setPlan((L) => L.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const cast = chars.filter((c) => (setup.castIds || []).includes(c.id));

  async function makePlan() {
    setBusy("plan"); setErr("");
    try {
      const r = await fetch("/api/text", { method: "POST", headers, body: JSON.stringify({ kind: "ideas", niche: setup.niche, language: setup.language, mix: setup.mix, count: setup.days, castType: setup.castType || "people" }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not plan right now");
      const start = new Date(`${setup.start}T00:00:00`);
      setPlan(j.ideas.slice(0, setup.days).map((x, i) => {
        const d = new Date(start); d.setDate(d.getDate() + i);
        const date = d.toISOString().slice(0, 10);
        return { id: `${Date.now()}-${i}`, date, topic: x.topic, mode: MIX.some(([k]) => k === x.mode) ? x.mode : setup.mix[i % setup.mix.length] || "funny", state: "planned" };
      }));
    } catch (e) { setErr(String(e.message || e)); }
    setBusy("");
  }

  async function connect() {
    setErr("");
    try { setYt(await getYouTubeToken(cfg.youtubeClientId)); } catch (e) { setErr(`YouTube sign-in failed: ${e.message}`); }
  }

  async function runOne(item) {
    const base = { mode: item.mode, language: setup.language, aspect: "9:16", handle, narrator, headers };
    upd(item.id, { state: "writing", p: 0, error: "" });
    const { script } = await writeScript({ ...base, topic: item.topic, scenes: setup.scenes, narration: true, castType: setup.castType || "people", cast: cast.map((c) => ({ name: c.name, look: describe(c), personality: c.personality, profile: c })) });
    onSaveProject?.(script, { mode: item.mode, language: setup.language, aspect: "9:16" });
    upd(item.id, { title: script.title });
    const { blob, ext } = await renderVideo(script, { ...base, canvas: canvasRef.current, onStage: (st, p) => upd(item.id, { state: st, p }) });
    const name = `${item.date}-${(script.title || "video").replace(/[^\w]+/g, "-").toLowerCase()}.${ext}`;
    blobs.current[item.id] = { blob, name, script };
    const when = slotTime(item.date, setup.time);
    const desc = `${script.captions?.youtube || script.hook || ""}\n\n${(script.hashtags || []).join(" ")}`.trim();
    if (yt && Date.now() < yt.expires - 60000) {
      upd(item.id, { state: "uploading", p: 0 });
      const res = await uploadYouTube(yt.token, blob, { title: `${script.title} #Shorts`, description: desc, publishAt: when > new Date(Date.now() + 15 * 60000) ? when.toISOString() : undefined, privacy: "public", onProgress: (p) => upd(item.id, { p }) });
      upd(item.id, { state: "scheduled", url: res.url, p: 1 });
    } else {
      upd(item.id, { state: "ready", p: 1 });
    }
  }

  async function runAll(only) {
    if (running) return;
    setRunning(true); setErr(""); stopRef.current = false;
    const queue = plan.filter((x) => (only ? x.id === only : ["planned", "error"].includes(x.state) || (x.state === "ready" && yt && !blobs.current[x.id]) ));
    for (const item of queue) {
      if (stopRef.current) break;
      try { await runOne(item); } catch (e) { upd(item.id, { state: "error", error: String(e.message || e) }); }
      force((n) => n + 1);
    }
    setRunning(false);
  }

  function dl(id) { const b = blobs.current[id]; if (!b) return; const a = document.createElement("a"); a.href = URL.createObjectURL(b.blob); a.download = b.name; a.click(); }
  function copyCap(id) { const b = blobs.current[id]; if (!b) return; const s = b.script; navigator.clipboard.writeText(`${s.captions?.instagram || s.hook || ""}\n\n${(s.hashtags || []).join(" ")}`.trim()); }

  const pending = plan.filter((x) => ["planned", "error"].includes(x.state)).length;

  return (
    <>
      <div className="head">
        <div><h1>Autopilot</h1><p>The agent plans your posts, writes each script, makes each video and schedules it on YouTube, one video per day.</p></div>
      </div>

      <div className="dgrid">
        <aside className="dctl">
          <div className="fgroup">
            <label className="f">Channel niche</label>
            <textarea rows={2} value={setup.niche} onChange={(e) => S("niche", e.target.value)} placeholder="e.g. Funny desi family moments, money tips for students" />
          </div>
          <div className="fgroup">
            <label className="f">Content mix</label>
            <div className="chips">{MIX.map(([k, l]) => <button key={k} className={`chip ${setup.mix.includes(k) ? "on" : ""}`} onClick={() => S("mix", setup.mix.includes(k) ? setup.mix.filter((x) => x !== k) : [...setup.mix, k])}>{l}</button>)}</div>
            <div className="row" style={{ marginTop: 10, flexWrap: "wrap" }}>
              <label className="sel"><span>Language</span><select value={setup.language} onChange={(e) => S("language", e.target.value)}>{LANGS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
              <label className="sel"><span>Characters</span><select value={setup.castType || "people"} onChange={(e) => S("castType", e.target.value)}><option value="people">People</option><option value="produce">Fruits & veg</option><option value="animals">Animals</option></select></label>
              <label className="sel"><span>Scenes</span><select value={setup.scenes} onChange={(e) => S("scenes", Number(e.target.value))}>{[2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></label>
            </div>
          </div>
          <div className="fgroup">
            <label className="f">Schedule</label>
            <div className="row">
              <label className="sel"><span>Days</span><select value={setup.days} onChange={(e) => S("days", Number(e.target.value))}>{[3, 7, 14, 30].map((n) => <option key={n}>{n}</option>)}</select></label>
              <label className="sel"><span>Post at</span><input type="time" value={setup.time} onChange={(e) => S("time", e.target.value)} /></label>
            </div>
            <label className="sel" style={{ marginTop: 8 }}><span>Start</span><input type="date" value={setup.start} onChange={(e) => S("start", e.target.value)} /></label>
          </div>
          <div className="fgroup">
            <label className="f">Characters <span className="muted">none = new characters each story</span></label>
            <div className="castpick sm">
              {chars.map((c) => {
                const on = (setup.castIds || []).includes(c.id);
                return <button key={c.id} className={on ? "on" : ""} onClick={() => S("castIds", on ? setup.castIds.filter((x) => x !== c.id) : [...(setup.castIds || []), c.id].slice(0, 4))}><Portrait c={c} size={40} /><span>{c.name}</span></button>;
              })}
            </div>
          </div>
          <button className="btn primary block" disabled={busy === "plan" || !setup.mix.length} onClick={makePlan}>{busy === "plan" ? <><span className="spin dark" /> Planning…</> : plan.length ? "Re-plan calendar" : "Plan my calendar"}</button>
        </aside>

        <section className="dstage" style={{ alignItems: "stretch" }}>
          <div className="acct">
            <div className="acrow">
              <span className="pname">YouTube</span>
              {yt ? <span className="ok">Connected: {yt.channel}</span> : cfg?.youtubeClientId ? <button className="btn sm" onClick={connect}>Connect YouTube</button> : <span className="muted">Not set up yet</span>}
              <span className="muted">Auto-scheduled</span>
            </div>
            <div className="acrow"><span className="pname">Instagram · Facebook</span><span className="muted">Download + caption, then schedule in Meta Business Suite</span></div>
            <div className="acrow"><span className="pname">TikTok</span><span className="muted">Download + caption, then schedule in TikTok Studio</span></div>
          </div>

          {err && <div className="note err">{err}</div>}

          {!plan.length ? (
            <div className="empty">
              <b>No calendar yet</b>
              <span>Set your niche and schedule, then press Plan my calendar. The agent picks a fresh idea for each day.</span>
            </div>
          ) : (
            <>
              <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0, fontSize: 15 }}>Calendar · {plan.length} posts at {setup.time}</h3>
                <div className="row">
                  {running ? <button className="btn" onClick={() => (stopRef.current = true)}>Stop after this one</button> : <button className="btn primary" disabled={!pending} onClick={() => runAll()}>{yt ? `Make & schedule ${pending} videos` : `Make ${pending} videos`}</button>}
                </div>
              </div>
              {running && <p className="hint" style={{ margin: 0 }}>Keep this tab open and visible while videos are made (about 1 minute each).</p>}
              <div className="cal">
                {plan.map((x) => {
                  const d = new Date(`${x.date}T00:00:00`);
                  const has = !!blobs.current[x.id];
                  return (
                    <div key={x.id} className={`calrow s-${x.state}`}>
                      <div className="cdate"><b>{d.toLocaleDateString(undefined, { day: "numeric" })}</b><span>{d.toLocaleDateString(undefined, { month: "short", weekday: "short" })}</span></div>
                      <div className="cbody">
                        <input value={x.topic} disabled={!["planned", "error"].includes(x.state)} onChange={(e) => upd(x.id, { topic: e.target.value })} />
                        <div className="cmeta">
                          <span className="tag">{x.mode}</span>
                          <span className={`cstate`}>{STAGE[x.state]}{["voices", "render", "uploading"].includes(x.state) ? ` ${Math.round((x.p || 0) * 100)}%` : ""}</span>
                          {x.title && <span className="muted">“{x.title}”</span>}
                          {x.error && <span className="errt">{x.error}</span>}
                        </div>
                      </div>
                      <div className="cact">
                        {x.url && <a className="btn sm" href={x.url} target="_blank" rel="noreferrer">Open</a>}
                        {has && <button className="btn sm" onClick={() => dl(x.id)}>Download</button>}
                        {has && <button className="btn sm ghost" onClick={() => copyCap(x.id)}>Copy caption</button>}
                        {!running && ["planned", "error"].includes(x.state) && <button className="btn sm" onClick={() => runAll(x.id)}>Make now</button>}
                        {!running && x.state === "planned" && <button className="btn sm ghost" onClick={() => setPlan((L) => L.filter((y) => y.id !== x.id))}>✕</button>}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="hint">YouTube publishes each scheduled video at its time by itself, even when your computer is off. Videos that were made but not uploaded stay downloadable until you close this tab.</p>
            </>
          )}
          <canvas ref={canvasRef} className="offstage" />
        </section>
      </div>
    </>
  );
}
