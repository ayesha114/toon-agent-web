import { checkAuth, readJson } from "../../../lib/auth";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

export const runtime = "nodejs";
export const maxDuration = 30;

const ALLOWED = /^(ur-PK|en-IN|en-US|en-GB|pa-IN)-[A-Za-z]+Neural$/;

export async function POST(req) {
  const denied = await checkAuth(req, { bucket: "tts" });
  if (denied) return denied;
  let body;
  try { body = await readJson(req, 4096); } catch { return Response.json({ error: "bad request" }, { status: 400 }); }
  const { text, voice, pitch, rate } = body;
  if (!text || !ALLOWED.test(voice || "")) return Response.json({ error: "bad request" }, { status: 400 });
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(String(text).slice(0, 400), {
      pitch: /^[+-]\d{1,2}(Hz|%|st)$/.test(pitch || "") ? pitch : undefined,
      rate: /^[+-]\d{1,2}%$/.test(rate || "") ? rate : undefined,
    });
    const chunks = [];
    await new Promise((resolve, reject) => {
      audioStream.on("data", (d) => chunks.push(d));
      audioStream.on("end", resolve);
      audioStream.on("close", resolve);
      audioStream.on("error", reject);
      setTimeout(() => reject(new Error("voice timeout")), 20000);
    });
    const buf = Buffer.concat(chunks);
    if (!buf.length) throw new Error("empty audio");
    return new Response(buf, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=86400" } });
  } catch (e) {
    console.error("[tts]", String(e.message || e).slice(0, 200));
    return Response.json({ error: "Voice is busy, please try again." }, { status: 502 });
  } finally {
    try { tts.close(); } catch {}
  }
}
