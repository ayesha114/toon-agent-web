"use client";
import { useEffect, useMemo, useRef, useState } from "react";

const PLATFORMS = [
  { id: "youtube", name: "YouTube Shorts", upload: "https://studio.youtube.com", auto: "ready" },
  { id: "instagram", name: "Instagram Reels", upload: "https://www.instagram.com/", auto: "review" },
  { id: "facebook", name: "Facebook Reels", upload: "https://www.facebook.com/reels/create", auto: "review" },
  { id: "tiktok", name: "TikTok", upload: "https://www.tiktok.com/upload", auto: "review" },
  { id: "linkedin", name: "LinkedIn", upload: "https://www.linkedin.com/feed/", auto: "later" },
];

function loadGis() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve();
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load Google sign-in"));
    document.head.appendChild(s);
  });
}

export default function Publish({ cfg, script, lastExport }) {
  const [file, setFile] = useState(null); // {blob, name}
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [privacy, setPrivacy] = useState("private");
  const [token, setToken] = useState(null);
  const [ytUser, setYtUser] = useState("");
  const [up, setUp] = useState(null); // {p, state, url, error}
  const [copied, setCopied] = useState("");
  const tokenClient = useRef(null);

  useEffect(() => { if (lastExport) setFile(lastExport); }, [lastExport]);
  useEffect(() => {
    if (!script) return;
    setTitle(`${script.title || "New video"} #Shorts`.slice(0, 100));
    setDesc(`${script.captions?.youtube || script.hook || ""}\n\n${(script.hashtags || []).join(" ")}`.trim());
  }, [script]);

  const clientId = cfg?.youtubeClientId;
  const videoUrl = useMemo(() => (file ? URL.createObjectURL(file.blob) : null), [file]);
  useEffect(() => () => videoUrl && URL.revokeObjectURL(videoUrl), [videoUrl]);

  async function connectYouTube() {
    await loadGis();
    tokenClient.current = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly",
      callback: async (resp) => {
        if (resp.error) return setUp({ state: "error", error: resp.error });
        setToken(resp.access_token);
        try {
          const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { Authorization: `Bearer ${resp.access_token}` } });
          const j = await r.json();
          setYtUser(j.items?.[0]?.snippet?.title || "your channel");
        } catch { setYtUser("your channel"); }
      },
    });
    tokenClient.current.requestAccessToken();
  }

  async function uploadYouTube() {
    if (!file || !token) return;
    setUp({ state: "starting", p: 0 });
    try {
      const meta = {
        snippet: { title: title.slice(0, 100), description: desc.slice(0, 4900), categoryId: "23" },
        status: { privacyStatus: privacy, selfDeclaredMadeForKids: false, containsSyntheticMedia: true },
      };
      const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": file.blob.type || "video/mp4", "X-Upload-Content-Length": String(file.blob.size) },
        body: JSON.stringify(meta),
      });
      if (!init.ok) throw new Error((await init.json().catch(() => ({})))?.error?.message || `YouTube error ${init.status}`);
      const loc = init.headers.get("Location");
      if (!loc) throw new Error("YouTube did not return an upload address");
      const res = await new Promise((resolve, reject) => {
        const x = new XMLHttpRequest();
        x.open("PUT", loc);
        x.setRequestHeader("Content-Type", file.blob.type || "video/mp4");
        x.upload.onprogress = (e) => e.lengthComputable && setUp({ state: "uploading", p: e.loaded / e.total });
        x.onload = () => (x.status < 300 ? resolve(JSON.parse(x.responseText)) : reject(new Error(`Upload failed (${x.status})`)));
        x.onerror = () => reject(new Error("Network error during upload"));
        x.send(file.blob);
      });
      setUp({ state: "done", p: 1, url: `https://youtu.be/${res.id}` });
    } catch (e) { setUp({ state: "error", error: String(e.message || e) }); }
  }

  function copy(text, key) { navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(""), 1500); }
  function dl() { const a = document.createElement("a"); a.href = URL.createObjectURL(file.blob); a.download = file.name; a.click(); }
  const caption = (p) => (p === "youtube" ? desc : `${script?.captions?.[p] || script?.hook || ""}\n\n${(script?.hashtags || []).join(" ")}`.trim());

  return (
    <>
      <div className="head"><div><h1>Publish</h1><p>Post your video to your channels. Always turn on the platform's AI-generated label.</p></div></div>
      <div className="work" style={{ gridTemplateColumns: "360px 1fr" }}>
        <section className="panel">
          <div className="ph"><h2>Video</h2></div>
          <div className="pb">
            {file ? (
              <>
                <video src={videoUrl} controls playsInline style={{ width: "100%", borderRadius: 8, background: "#000", maxHeight: 420 }} />
                <p style={{ fontSize: 12, color: "var(--muted)" }}>{file.name} · {(file.blob.size / 1e6).toFixed(1)} MB</p>
              </>
            ) : <div className="note">Export a video on the Create page (Preview video → Export MP4), or choose a file.</div>}
            <label className="btn" style={{ cursor: "pointer", marginTop: 8 }}>Choose video file<input type="file" accept="video/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setFile({ blob: f, name: f.name }); }} /></label>
            <label className="f">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} />
            <label className="f">Description / caption</label>
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)} style={{ minHeight: 120 }} />
          </div>
        </section>

        <section className="panel">
          <div className="ph"><h2>Channels</h2></div>
          <div className="pb">
            {PLATFORMS.map((p) => (
              <div className="pubrow" key={p.id}>
                <div className="pubhead">
                  <b>{p.name}</b>
                  <span className={`tag ${p.auto === "ready" && clientId ? "okt" : ""}`}>
                    {p.auto === "ready" ? (clientId ? "Auto-post available" : "Auto-post: owner setup needed") : p.auto === "review" ? "Auto-post: coming (platform approval)" : "Manual"}
                  </span>
                </div>

                {p.id === "youtube" && clientId && (
                  <div className="ytbox">
                    {!token ? (
                      <button className="btn primary" onClick={connectYouTube}>Connect YouTube</button>
                    ) : (
                      <>
                        <span style={{ fontSize: 13, color: "var(--muted)" }}>Connected: <b style={{ color: "var(--ink)" }}>{ytUser}</b></span>
                        <div className="seg" style={{ maxWidth: 320, marginTop: 8 }}>
                          {[["private", "Private"], ["unlisted", "Unlisted"], ["public", "Public"]].map(([k, l]) => <button key={k} className={privacy === k ? "on" : ""} onClick={() => setPrivacy(k)}>{l}</button>)}
                        </div>
                        <div className="row" style={{ marginTop: 10 }}>
                          <button className="btn primary" disabled={!file || up?.state === "uploading" || up?.state === "starting"} onClick={uploadYouTube}>Post to YouTube</button>
                        </div>
                      </>
                    )}
                    {up && (
                      <div style={{ marginTop: 10, fontSize: 13 }}>
                        {up.state === "error" && <span style={{ color: "var(--err)" }}>{up.error}</span>}
                        {(up.state === "uploading" || up.state === "starting") && <>Uploading… {Math.round((up.p || 0) * 100)}%<div className="bar"><i style={{ width: `${(up.p || 0) * 100}%` }} /></div></>}
                        {up.state === "done" && <>Posted ✓ <a href={up.url} target="_blank" rel="noreferrer">{up.url}</a> ({privacy})</>}
                      </div>
                    )}
                  </div>
                )}

                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn" disabled={!file} onClick={dl}>Download video</button>
                  <button className="btn" onClick={() => copy(caption(p.id), p.id)}>{copied === p.id ? "Copied" : "Copy caption"}</button>
                  <a className="btn" href={p.upload} target="_blank" rel="noreferrer">Open {p.name.split(" ")[0]}</a>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
