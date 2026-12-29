import { ImageResponse } from "next/og";

const ICON = "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2064%2064%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%22%20stop-color%3D%22%236d4aff%22/%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23ff5c8a%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%2264%22%20height%3D%2264%22%20rx%3D%2216%22%20fill%3D%22url%28%23g%29%22/%3E%3Cpath%20d%3D%22M17%2016h30a7%207%200%200%201%207%207v15a7%207%200%200%201-7%207H31l-9%208v-8h-5a7%207%200%200%201-7-7V23a7%207%200%200%201%207-7z%22%20fill%3D%22%23fff%22/%3E%3Cpath%20d%3D%22M28%2023.5v14l12-7z%22%20fill%3D%22%236d4aff%22/%3E%3Ccircle%20cx%3D%2247%22%20cy%3D%2217%22%20r%3D%225%22%20fill%3D%22%23ffd23f%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222%22/%3E%3C/svg%3E%0A";

export const alt = "Toon Agent: viral short videos made by an AI agent";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OG() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "linear-gradient(135deg,#f6f4ff 0%,#ffffff 55%,#ffe9f0 100%)", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 40 }}>
          <img src={ICON} width={84} height={84} alt="" />
          <div style={{ fontSize: 44, fontWeight: 700, color: "#16152b" }}>Toon Agent</div>
        </div>
        <div style={{ fontSize: 68, fontWeight: 800, color: "#16152b", lineHeight: 1.1, letterSpacing: -2 }}>Viral short videos,</div>
        <div style={{ fontSize: 68, fontWeight: 800, color: "#6d4aff", lineHeight: 1.1, letterSpacing: -2 }}>made by an AI agent</div>
        <div style={{ fontSize: 30, color: "#5d5d73", marginTop: 30 }}>Scripts · 3D characters · Voices · Stickers · in Urdu, English & Punjabi</div>
      </div>
    ),
    size,
  );
}
