// Login, sessions, rate limits, lockout and same-site checks for every API route.
//
// Storage: if a Redis REST store is connected (Upstash or Vercel KV, both have a free tier),
// limits, lockouts and "sign out all devices" are shared by every server instance.
// Without it, the same rules run per instance in memory (still useful, but weaker).
import crypto from "node:crypto";

const COOKIE = "__Host-ta_session"; // __Host- prefix: only this exact site, HTTPS only, cannot be set by subdomains
const DAY = 86400;
const SESSION_DAYS = 14;

// ---------------------------------------------------------------- store
const REDIS_URL = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
const REDIS_TOKEN = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
export const sharedStore = () => !!(REDIS_URL() && REDIS_TOKEN());

async function redis(cmds) {
  const r = await fetch(`${REDIS_URL().replace(/\/$/, "")}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN()}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmds),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`store ${r.status}`);
  return (await r.json()).map((x) => x.result);
}

const mem = new Map(); // key -> { n, exp }
function memIncr(key, ttl) {
  const now = Date.now();
  let e = mem.get(key);
  if (!e || e.exp < now) e = { n: 0, exp: now + ttl * 1000 };
  e.n++;
  mem.set(key, e);
  if (mem.size > 10000) for (const [k, v] of mem) if (v.exp < now) mem.delete(k);
  return e.n;
}
const memGet = (key) => { const e = mem.get(key); return e && e.exp > Date.now() ? e.n : 0; };

// Counts an event in a fixed window. Fails open on store errors (the site keeps working), logged.
async function incr(key, ttl) {
  if (sharedStore()) {
    try { const [n] = await redis([["INCR", `ta:${key}`], ["EXPIRE", `ta:${key}`, String(ttl), "NX"]]); return Number(n) || 0; }
    catch (e) { audit("store_error", { error: String(e.message) }); }
  }
  return memIncr(key, ttl);
}
async function getCount(key) {
  if (sharedStore()) {
    try { const [n] = await redis([["GET", `ta:${key}`]]); return Number(n) || 0; }
    catch (e) { audit("store_error", { error: String(e.message) }); }
  }
  return memGet(key);
}
async function setKey(key, val, ttl) {
  if (sharedStore()) { try { await redis([["SET", `ta:${key}`, String(val), "EX", String(ttl)]]); return; } catch (e) { audit("store_error", { error: String(e.message) }); } }
  mem.set(key, { n: Number(val), exp: Date.now() + ttl * 1000 });
}
async function delKey(key) {
  if (sharedStore()) { try { await redis([["DEL", `ta:${key}`]]); return; } catch {} }
  mem.delete(key);
}

// ---------------------------------------------------------------- audit log (shows in Vercel → Logs)
export function audit(event, data = {}) {
  console.warn(JSON.stringify({ at: new Date().toISOString(), security: event, ...data }));
}

// ---------------------------------------------------------------- helpers
const secret = () => crypto.createHash("sha256").update(`toon-agent|v2|${process.env.SESSION_SECRET || ""}|${process.env.APP_PASSWORD || ""}`).digest();
const sign = (v) => crypto.createHmac("sha256", secret()).update(v).digest("base64url");
const same = (a, b) => {
  const x = crypto.createHash("sha256").update(String(a)).digest();
  const y = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};
const ipHash = (ip) => crypto.createHash("sha256").update(`ip|${ip}`).digest("base64url").slice(0, 16); // never store raw IPs

export const passwordOn = () => !!process.env.APP_PASSWORD;
export const weakPassword = () => { const p = process.env.APP_PASSWORD || ""; return !!p && (p.length < 12 || /^(.)\1*$/.test(p) || /^(password|123456|admin|toon)/i.test(p)); };

export function clientIp(req) {
  // Vercel overwrites these with the real client address; anything else is untrusted.
  return (req.headers.get("x-vercel-forwarded-for") || req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
}

function readCookie(req, name) {
  const raw = req.headers.get("cookie") || "";
  for (const part of raw.split(/;\s*/)) { const i = part.indexOf("="); if (i > 0 && part.slice(0, i) === name) return part.slice(i + 1); }
  return "";
}

// ---------------------------------------------------------------- sessions
// cookie = exp.epoch.nonce.mac   (epoch lets the owner sign out every device at once)
async function currentEpoch() { return getCount("session_epoch"); }

export async function makeSessionCookie() {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * DAY;
  const v = `${exp}.${await currentEpoch()}.${crypto.randomBytes(12).toString("base64url")}`;
  return `${COOKIE}=${v}.${sign(v)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * DAY}`;
}
export const clearSessionCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export async function hasSession(req) {
  if (!passwordOn()) return false;
  const parts = readCookie(req, COOKIE).split(".");
  if (parts.length !== 4) return false;
  const [exp, epoch, nonce, mac] = parts;
  if (!/^\d+$/.test(exp) || !/^\d+$/.test(epoch) || Number(exp) < Date.now() / 1000) return false;
  if (!same(mac, sign(`${exp}.${epoch}.${nonce}`))) return false;
  return Number(epoch) === (await currentEpoch());
}

// Signs out every device (bumps the epoch). Needs the shared store to reach all servers.
export async function revokeAllSessions() {
  const n = (await currentEpoch()) + 1;
  await setKey("session_epoch", n, 3650 * DAY);
  audit("sessions_revoked", { epoch: n });
}

// ---------------------------------------------------------------- password + lockout
export function checkPassword(given) {
  const pass = process.env.APP_PASSWORD;
  return !!pass && typeof given === "string" && given.length <= 200 && same(given, pass);
}

const LOCK = { perIpFails: 8, ipWindow: 15 * 60, ipLock: 30 * 60, globalFails: 60, globalWindow: 3600 };

// Returns seconds the caller must wait, or 0.
export async function loginBlocked(req) {
  const ip = ipHash(clientIp(req));
  if (await getCount(`lock:${ip}`)) return LOCK.ipLock;
  if ((await getCount("fail:all")) >= LOCK.globalFails) return 300; // many failures from many places: everyone waits
  return 0;
}
export async function recordLoginFailure(req) {
  const ip = ipHash(clientIp(req));
  const n = await incr(`fail:${ip}`, LOCK.ipWindow);
  await incr("fail:all", LOCK.globalWindow);
  if (n >= LOCK.perIpFails) { await setKey(`lock:${ip}`, 1, LOCK.ipLock); audit("login_locked", { ip }); }
  audit("login_failed", { ip, count: n });
}
export async function recordLoginSuccess(req) {
  const ip = ipHash(clientIp(req));
  await delKey(`fail:${ip}`);
  audit("login_ok", { ip });
}

// ---------------------------------------------------------------- rate limits
export async function rateLimited(req, bucket, perMinute) {
  const n = await incr(`rl:${bucket}:${ipHash(clientIp(req))}:${Math.floor(Date.now() / 60000)}`, 70);
  if (n === perMinute + 1) audit("rate_limited", { bucket, ip: ipHash(clientIp(req)) });
  return n > perMinute;
}

// Daily ceiling for services with a small free quota, across everyone.
const DAILY = { image: 400, video: 20, script: 600 };
async function overDaily(bucket) {
  if (!DAILY[bucket]) return false;
  const n = await incr(`day:${bucket}:${new Date().toISOString().slice(0, 10)}`, 2 * DAY);
  return n > DAILY[bucket];
}

// ---------------------------------------------------------------- same-site (CSRF) check
export function crossSite(req) {
  const origin = req.headers.get("origin");
  const site = req.headers.get("sec-fetch-site");
  if (site && !["same-origin", "none"].includes(site)) return true;
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try { return new URL(origin).host !== host; } catch { return true; }
}

const LIMITS = { script: 12, text: 30, tts: 150, image: 15, video: 6, status: 60, file: 30 };

// owner: services that cost money or a small free quota (AI video, AI pictures) always need the login.
export async function checkAuth(req, { bucket = "api", owner = false } = {}) {
  if (crossSite(req)) { audit("cross_site_blocked", { bucket, origin: req.headers.get("origin") || "" }); return Response.json({ error: "Not allowed." }, { status: 403 }); }
  if (await rateLimited(req, bucket, LIMITS[bucket] || 30)) return Response.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
  if (passwordOn()) {
    if (!(await hasSession(req))) return Response.json({ error: "Please sign in again." }, { status: 401 });
  } else if (owner) return Response.json({ error: "This feature is switched off on this site." }, { status: 403 });
  if (await overDaily(bucket)) { audit("daily_cap", { bucket }); return Response.json({ error: "Today's limit for this feature is reached. It resets tomorrow." }, { status: 429 }); }
  return null;
}

// Reads a JSON body with a size cap so huge uploads can't tie up the server.
export async function readJson(req, maxBytes = 64 * 1024) {
  const type = req.headers.get("content-type") || "";
  if (!/^application\/json\b/i.test(type)) throw new Error("bad type");
  const len = Number(req.headers.get("content-length") || 0);
  if (len > maxBytes) throw new Error("too large");
  const text = await req.text();
  if (text.length > maxBytes) throw new Error("too large");
  const j = JSON.parse(text || "{}");
  if (!j || typeof j !== "object" || Array.isArray(j)) throw new Error("bad body");
  return j;
}
