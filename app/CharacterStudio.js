"use client";
import { useEffect, useRef, useState } from "react";
import { drawActor } from "../lib/cartoon";

export const OUTFITS = ["#5f9e6e", "#9cc79a", "#4f7cb3", "#2f4468", "#c0504d", "#7a2f3a", "#8d9196", "#ecebe6", "#2b2b2e", "#8a5a3c", "#e08fa8", "#e6c25a", "#7d5ba6", "#3f9a96"];
export const SKINS = ["#f0c39c", "#e8b48a", "#d9a074", "#c98d62", "#a8724a"];
const SCARVES = ["#f3f1ea", "#2b2b2e", "#d07a8c", "#4f7cb3", "#9cc79a"];
const VOICES = [["auto", "Auto"], ["ur-PK-AsadNeural", "Asad (male)"], ["ur-PK-UzmaNeural", "Uzma (female)"]];

export const STARTER_CHARACTERS = [
  { id: "c1", name: "Ammi", gender: "female", age: "adult", outfit: "#9cc79a", skin: "#e8b48a", hijab: true, scarf: "#f3f1ea", beard: false, glasses: false, personality: "Strict but loving, sharp one-liners", voice: "auto" },
  { id: "c2", name: "Abbu", gender: "male", age: "elder", outfit: "#ecebe6", skin: "#d9a074", hijab: false, beard: true, glasses: true, personality: "Calm, wise, secretly funny", voice: "auto" },
  { id: "c3", name: "Ali", gender: "male", age: "adult", outfit: "#8d9196", skin: "#e8b48a", hijab: false, beard: false, glasses: false, personality: "Lazy, always has an excuse", voice: "auto" },
  { id: "c4", name: "Sara", gender: "female", age: "child", outfit: "#e08fa8", skin: "#f0c39c", hijab: false, beard: false, glasses: false, personality: "Brave, honest, says what everyone thinks", voice: "auto" },
];

const COLOR_NAMES = { "#5f9e6e": "green", "#9cc79a": "light-green", "#4f7cb3": "blue", "#2f4468": "navy", "#c0504d": "red", "#7a2f3a": "maroon", "#8d9196": "grey", "#ecebe6": "white", "#2b2b2e": "black", "#8a5a3c": "brown", "#e08fa8": "pink", "#e6c25a": "yellow", "#7d5ba6": "purple", "#3f9a96": "teal" };

export function describe(c) {
  const age = c.age === "child" ? "7-year-old" : c.age === "elder" ? "about 62" : c.gender === "female" ? "about 40" : "about 28";
  const who = c.age === "child" ? (c.gender === "female" ? "Pakistani girl" : "Pakistani boy") : c.gender === "female" ? "Pakistani woman" : "Pakistani man";
  const parts = [`${who}, ${age}`, `${COLOR_NAMES[c.outfit] || "plain"} shalwar kameez`];
  if (c.hijab) parts.push(`${c.scarf === "#2b2b2e" ? "black" : c.scarf === "#f3f1ea" ? "white" : "colored"} dupatta on head`);
  if (c.beard) parts.push(c.age === "elder" ? "white beard" : "short beard");
  if (c.glasses) parts.push("glasses");
  if (c.age === "elder" && !c.beard) parts.push("grey hair");
  return parts.join(", ");
}

export function toActor(c) {
  return { name: c.name, female: c.gender === "female", child: c.age === "child", old: c.age === "elder", beard: c.beard, glasses: c.glasses, hijab: c.hijab && c.gender === "female", skin: c.skin, cloth: c.outfit, scarf: c.scarf || "#f3f1ea", hair: c.age === "elder" ? "#cfcfcf" : "#1f1a17" };
}

export function Portrait({ c, size = 140, talking = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext("2d");
    let raf = 0; const t0 = performance.now();
    const draw = () => {
      const t = (performance.now() - t0) / 1000;
      ctx.clearRect(0, 0, 300, 300);
      const g = ctx.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, "#26262b"); g.addColorStop(1, "#18181b");
      ctx.fillStyle = g; ctx.fillRect(0, 0, 300, 300);
      drawActor(ctx, toActor(c), 150, 300, 330, { mouth: talking ? 0.4 + 0.4 * Math.sin(t * 14) : 0, talking, t });
      if (talking) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [c, talking]);
  return <canvas ref={ref} width={300} height={300} style={{ width: size, height: size, borderRadius: 8, display: "block" }} />;
}

function Swatches({ list, value, onChange }) {
  return (
    <div className="row" style={{ gap: 6 }}>
      {list.map((col) => (
        <button key={col} onClick={() => onChange(col)} aria-label={col}
          style={{ width: 24, height: 24, borderRadius: 6, background: col, border: value === col ? "2px solid var(--ink)" : "1px solid var(--line2)", padding: 0 }} />
      ))}
    </div>
  );
}

export default function CharacterStudio({ chars, setChars }) {
  const [editId, setEditId] = useState(null);
  const blank = { id: "", name: "", gender: "male", age: "adult", outfit: "#4f7cb3", skin: "#e8b48a", hijab: false, scarf: "#f3f1ea", beard: false, glasses: false, personality: "", voice: "auto" };
  const [draft, setDraft] = useState(blank);
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));

  function edit(c) { setEditId(c.id); setDraft({ ...blank, ...c }); }
  function startNew() { setEditId("new"); setDraft({ ...blank, id: "" }); }
  function save() {
    if (!draft.name.trim()) return;
    const c = { ...draft, name: draft.name.trim(), id: draft.id || `c${Date.now()}` };
    setChars((old) => (old.some((x) => x.id === c.id) ? old.map((x) => (x.id === c.id ? c : x)) : [...old, c]));
    setEditId(null);
  }
  function remove(id) { setChars((old) => old.filter((x) => x.id !== id)); setEditId(null); }

  return (
    <>
      <div className="head">
        <div><h1>Characters</h1><p>Recurring cast for your channel. The agent writes stories with them and keeps their look and voice the same in every video.</p></div>
        <button className="btn primary" onClick={startNew}>New character</button>
      </div>
      <div className="work" style={{ gridTemplateColumns: editId ? "1fr 380px" : "1fr" }}>
        <div className="lib">
          {chars.map((c) => (
            <div className="panel" key={c.id} onClick={() => edit(c)} style={{ display: "flex", gap: 14, alignItems: "center", borderColor: editId === c.id ? "var(--faint)" : undefined }}>
              <Portrait c={c} size={84} />
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 600 }}>{c.name}</p>
                <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 12, lineHeight: 1.5 }}>{describe(c)}</p>
                {c.personality && <p style={{ margin: "4px 0 0", color: "var(--faint)", fontSize: 12 }}>{c.personality}</p>}
              </div>
            </div>
          ))}
          {chars.length === 0 && <div className="panel empty"><b>No characters</b>Create your first one.</div>}
        </div>
        {editId && (
          <section className="panel">
            <div className="ph"><h2>{editId === "new" ? "New character" : `Edit ${draft.name}`}</h2><button className="btn" onClick={() => setEditId(null)}>Close</button></div>
            <div className="pb">
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}><Portrait c={draft} size={180} talking /></div>
              <label className="f">Name</label>
              <input value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Nana Jaan" />
              <label className="f">Gender</label>
              <div className="seg">{[["male", "Male"], ["female", "Female"]].map(([k, l]) => <button key={k} className={draft.gender === k ? "on" : ""} onClick={() => set("gender", k)}>{l}</button>)}</div>
              <label className="f">Age</label>
              <div className="seg">{[["child", "Child"], ["adult", "Adult"], ["elder", "Elder"]].map(([k, l]) => <button key={k} className={draft.age === k ? "on" : ""} onClick={() => set("age", k)}>{l}</button>)}</div>
              <label className="f">Outfit colour</label>
              <Swatches list={OUTFITS} value={draft.outfit} onChange={(v) => set("outfit", v)} />
              <label className="f">Skin tone</label>
              <Swatches list={SKINS} value={draft.skin} onChange={(v) => set("skin", v)} />
              <label className="f">Details</label>
              <div className="row">
                {draft.gender === "female" && <button className={`chip ${draft.hijab ? "on" : ""}`} style={draft.hijab ? { color: "var(--ink)", borderColor: "var(--faint)" } : {}} onClick={() => set("hijab", !draft.hijab)}>Dupatta / hijab</button>}
                {draft.gender === "male" && draft.age !== "child" && <button className="chip" style={draft.beard ? { color: "var(--ink)", borderColor: "var(--faint)" } : {}} onClick={() => set("beard", !draft.beard)}>Beard</button>}
                <button className="chip" style={draft.glasses ? { color: "var(--ink)", borderColor: "var(--faint)" } : {}} onClick={() => set("glasses", !draft.glasses)}>Glasses</button>
              </div>
              {draft.hijab && draft.gender === "female" && (<><label className="f">Dupatta colour</label><Swatches list={SCARVES} value={draft.scarf} onChange={(v) => set("scarf", v)} /></>)}
              <label className="f">Personality</label>
              <input value={draft.personality} onChange={(e) => set("personality", e.target.value)} placeholder="e.g. dramatic, always worried about guests" />
              <label className="f">Voice (Urdu)</label>
              <div className="seg">{VOICES.map(([k, l]) => <button key={k} className={draft.voice === k ? "on" : ""} onClick={() => set("voice", k)}>{l}</button>)}</div>
              <p style={{ fontSize: 12, color: "var(--faint)", marginTop: 12, lineHeight: 1.5 }}>Look sent to the AI: {describe(draft)}</p>
              <div className="row" style={{ marginTop: 16 }}>
                <button className="btn primary" onClick={save} disabled={!draft.name.trim()}>Save</button>
                {editId !== "new" && <button className="btn" onClick={() => remove(draft.id)}>Delete</button>}
              </div>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
