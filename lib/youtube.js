// Browser-side YouTube upload with Google Identity Services.
export function loadGis() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve();
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load Google sign-in"));
    document.head.appendChild(s);
  });
}

export async function getYouTubeToken(clientId) {
  await loadGis();
  return new Promise((resolve, reject) => {
    const tc = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly",
      callback: async (resp) => {
        if (resp.error) return reject(new Error(resp.error));
        let channel = "your channel";
        try {
          const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { Authorization: `Bearer ${resp.access_token}` } });
          channel = (await r.json()).items?.[0]?.snippet?.title || channel;
        } catch {}
        resolve({ token: resp.access_token, channel, expires: Date.now() + (resp.expires_in || 3600) * 1000 });
      },
    });
    tc.requestAccessToken();
  });
}

// publishAt (ISO time) makes YouTube publish it automatically later; the video stays private until then.
export async function uploadYouTube(token, blob, { title, description, privacy = "private", publishAt, onProgress }) {
  const status = { privacyStatus: publishAt ? "private" : privacy, selfDeclaredMadeForKids: false, containsSyntheticMedia: true };
  if (publishAt) status.publishAt = publishAt;
  const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": blob.type || "video/mp4", "X-Upload-Content-Length": String(blob.size) },
    body: JSON.stringify({ snippet: { title: String(title).slice(0, 100), description: String(description || "").slice(0, 4900), categoryId: "23" }, status }),
  });
  if (!init.ok) throw new Error((await init.json().catch(() => ({})))?.error?.message || `YouTube error ${init.status}`);
  const loc = init.headers.get("Location");
  if (!loc) throw new Error("YouTube did not return an upload address");
  const res = await new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", loc);
    x.setRequestHeader("Content-Type", blob.type || "video/mp4");
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? resolve(JSON.parse(x.responseText)) : reject(new Error(`Upload failed (${x.status})`)));
    x.onerror = () => reject(new Error("Network error during upload"));
    x.send(blob);
  });
  return { id: res.id, url: `https://youtu.be/${res.id}` };
}
