// Login, sessions, rate limits and same-site checks for every API route.
import crypto from "node:crypto";

const COOKIE = "ta_session";
const DAY = 86400;

const secret = () => crypto.createHash("sha256").update(`toon-agent|${process.env.SESSION_SECRET || ""}|${process.env.APP_PASSWORD || ""}`).digest();
const sign = (v) => crypto.createHmac("sha256", secret()).update(v).digest("base64url");
const same = (a, b) => {
  const x = crypto.createHash("sha256").update(String(a)).digest();
  const y = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};

export const passwordOn = () => !!process.env.APP_PASSWORD;

export function makeSessionCookie(days = 30) {
  const exp = Math.floor(Date.now() / 1000) + days * DAY;
  const nonce = crypto.randomBytes(9).toString("base64url");
  const v = `${exp}.${nonce}`;
  return `${COOKIE}=${v}.${sign(v)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${days * DAY}`;
}
export const clearSessionCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

function readCookie(req, name) {
  const raw = req.headers.get("cookie") || "";
  for (const part of raw.split(/;\s*/)) { const i = part.indexOf("="); if (i > 0 && part.slice(0, i) === name) return part.slice(i + 1); }
  return "";
}

export function hasSession(req) {
  if (!passwordOn()) return false;
  const [exp, nonce, mac] = readCookie(req, COOKIE).split(".");
  if (!exp || !nonce || !mac) return false;
  if (Number(exp) < Date.now() / 1000) return false;
  return same(mac, sign(`${exp}.${nonce}`));
}

export function checkPassword(given) {
  const pass = process.env.APP_PASSWORD;
  return !!pass && typeof given === "string" && given.length <= 200 && same(given, pass);
}

export function clientIp(req) {
  return (req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
}

// Best-effort limiter (per server instance). Keeps people from burning the free quotas.
const hits = new Map();
export function rateLimited(req, bucket, perMinute) {
  const key = `${bucket}|${clientIp(req)}`;
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < 60000);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 60000) hits.delete(k);
  return list.length > perMinute;
}

// Blocks other websites from calling our API from a visitor's browser.
function crossSite(req) {
  const origin = req.headers.get("origin");
  const site = req.headers.get("sec-fetch-site");
  if (site && !["same-origin", "none"].includes(site)) return true;
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try { return new URL(origin).host !== host; } catch { return true; }
}

const LIMITS = { script: 12, text: 30, tts: 150, image: 15, video: 6, status: 60, file: 30 };

// owner: services that cost money or a small free quota (AI video, AI pictures) always need the login.
export function checkAuth(req, { bucket = "api", owner = false } = {}) {
  if (crossSite(req)) return Response.json({ error: "Not allowed." }, { status: 403 });
  if (rateLimited(req, bucket, LIMITS[bucket] || 30)) return Response.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
  if (passwordOn()) {
    if (!hasSession(req)) return Response.json({ error: "Please sign in again." }, { status: 401 });
    return null;
  }
  if (owner) return Response.json({ error: "This feature is switched off on this site." }, { status: 403 });
  return null;
}

// Reads a JSON body with a size cap so huge uploads can't tie up the server.
export async function readJson(req, maxBytes = 64 * 1024) {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > maxBytes) throw new Error("too large");
  const text = await req.text();
  if (text.length > maxBytes) throw new Error("too large");
  return JSON.parse(text || "{}");
}
