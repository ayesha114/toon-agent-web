"use client";
import { useEffect, useRef, useState } from "react";
import { drawActor, profileToActor } from "../lib/cartoon";
import { generateVariations } from "../lib/chargen";
import { PRODUCE } from "../lib/produce";
import { STYLES } from "../lib/imageprompt";

export const OUTFITS = ["#5f9e6e", "#9cc79a", "#4f7cb3", "#2f4468", "#c0504d", "#7a2f3a", "#8d9196", "#ecebe6", "#2b2b2e", "#8a5a3c", "#e08fa8", "#e6c25a", "#7d5ba6", "#3f9a96"];
export const SKINS = ["#f0c39c", "#e8b48a", "#d9a074", "#c98d62", "#a8724a"];
const SCARVES = ["#f3f1ea", "#2b2b2e", "#d07a8c", "#4f7cb3", "#9cc79a"];
const VOICES = [["auto", "Auto"], ["ur-PK-AsadNeural", "Asad (male)"], ["ur-PK-UzmaNeural", "Uzma (female)"]];

export const STARTER_CHARACTERS = [
  { id: "c1", name: "Ammi", gender: "female", age: "adult", outfit: "#9cc79a", skin: "#e8b48a", hijab: true, scarf: "#f3f1ea", beard: false, glasses: false, personality: "Strict but loving, sharp one-liners", voice: "auto" },
  { id: "c2", name: "Abbu", gender: "male", age: "elder", outfit: "#ecebe6", skin: "#d9a074", hijab: false, beard: true, glasses: true, personality: "Calm, wise, secretly funny", voice: "auto" },
  { id: "c3", name: "Ali", gender: "male", age: "adult", outfit: "#8d9196", skin: "#e8b48a", hijab: false, beard: false, glasses: false, personality: "Lazy, always has an excuse", voice: "auto" },
  { id: "c5", name: "Dadi", gender: "female", age: "elder", outfit: "#ecebe6", skin: "#d9a074", hijab: true, scarf: "#f3f1ea", beard: false, glasses: true, personality: "Sweet but savage, has a taunt for everyone", voice: "auto", description: "a sweet Pakistani grandmother about 70 with round glasses, white dupatta and a mischievous smile" },
  { id: "c6", name: "Phuppo", gender: "female", age: "adult", outfit: "#7d5ba6", skin: "#e8b48a", hijab: false, beard: false, glasses: false, personality: "Dramatic, nosy, the family's breaking-news channel", voice: "auto", hairStyle: "bun", description: "a glamorous Pakistani aunty about 45 in a purple embroidered suit, gold earrings, raised eyebrow, dramatic expression" },
  { id: "c7", name: "Bilal", gender: "male", age: "adult", outfit: "#2f4468", skin: "#d9a074", hijab: false, beard: true, glasses: false, personality: "Over-confident university student, always broke", voice: "auto", hairStyle: "short", description: "a handsome Pakistani university student about 22, trimmed beard, navy hoodie, confident grin" },
  { id: "c8", name: "Zara", gender: "female", age: "adult", outfit: "#3f9a96", skin: "#f0c39c", hijab: false, beard: false, glasses: false, personality: "Smart, sarcastic, gets the last word", voice: "auto", hairStyle: "long", description: "a pretty Pakistani young woman about 24 with long dark hair, teal kurta, sarcastic smile" },
  { id: "c4", name: "Sara", gender: "female", age: "child", outfit: "#e08fa8", skin: "#f0c39c", hijab: false, beard: false, glasses: false, personality: "Brave, honest, says what everyone thinks", voice: "auto" },
];

const COLOR_NAMES = { "#5f9e6e": "green", "#9cc79a": "light-green", "#4f7cb3": "blue", "#2f4468": "navy", "#c0504d": "red", "#7a2f3a": "maroon", "#8d9196": "grey", "#ecebe6": "white", "#2b2b2e": "black", "#8a5a3c": "brown", "#e08fa8": "pink", "#e6c25a": "yellow", "#7d5ba6": "purple", "#3f9a96": "teal" };

const SPECIES_LABEL = { cat: "cat", dog: "dog", panda: "panda", rabbit: "rabbit", bear: "bear", fox: "fox", ...Object.fromEntries(Object.entries(PRODUCE).map(([k, v]) => [k, v.label.toLowerCase()])) };
export function describe(c) {
  if (c.description) return `3D animated character, ${c.description}`;
  const style = c.aiImage ? "3D animated" : c.style || "2D cartoon";
  if (c.species && c.species !== "human") {
    if (PRODUCE[c.species]) {
      const p = [`3D cartoon talking ${SPECIES_LABEL[c.species]} (${PRODUCE[c.species].ur}) with a cute face, big eyes, tiny arms and legs`, c.gender === "female" ? "female" : "male", c.age === "child" ? "small" : c.age === "elder" ? "old" : "adult"];
      if (c.hijab) p.push("small dupatta"); if (c.mustache) p.push("mustache"); if (c.glasses) p.push("glasses");
      return p.join(", ");
    }
    const parts = [`${style} talking ${SPECIES_LABEL[c.species]}`, c.age === "child" ? "small and cute" : c.age === "elder" ? "old and wise" : "adult"];
    if (c.clothes !== false) parts.push(`wearing ${COLOR_NAMES[c.outfit] || "colorful"} kameez`);
    if (c.glasses) parts.push("glasses");
    return parts.join(", ");
  }
  return `${style}, ` + describeHuman(c);
}
function describeHuman(c) {
  const age = c.age === "child" ? "7-year-old" : c.age === "elder" ? "about 62" : c.gender === "female" ? "about 40" : "about 28";
  const who = c.age === "child" ? (c.gender === "female" ? "Pakistani girl" : "Pakistani boy") : c.gender === "female" ? "Pakistani woman" : "Pakistani man";
  const parts = [`${who}, ${age}`, `${COLOR_NAMES[c.outfit] || "plain"} shalwar kameez`];
  if (c.hijab) parts.push(`${c.scarf === "#2b2b2e" ? "black" : c.scarf === "#f3f1ea" ? "white" : "colored"} dupatta on head`);
  if (c.beard) parts.push(c.age === "elder" ? "white beard" : "short beard");
  if (c.glasses) parts.push("glasses");
  if (c.mustache) parts.push("mustache");
  if (c.hairStyle && !c.hijab) parts.push(`${c.hairStyle === "bald" ? "bald" : c.hairStyle + " hair"}`);
  else if (c.age === "elder" && !c.beard) parts.push("grey hair");
  return parts.join(", ");
}

export const toActor = profileToActor;

export function Portrait({ c, size = 140, talking = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv || c.aiImage) return;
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
  if (c.aiImage) return <img src={c.aiImage} alt={c.name || ""} style={{ width: size, height: size, borderRadius: 8, display: "block", objectFit: "cover" }} />;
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

const EXAMPLES = ["Glamorous tomato begum with gold jewellery", "Lazy aloo uncle with a big mustache", "Strict karela principal with glasses", "Sweet Chaunsa mango girl", "Gossiping chai cup aunty", "Handsome university student with a beard", "Stylish young woman in a teal kurta", "Savage dadi with round glasses", "Rishta aunty with a big handbag", "Proud Lahori pehlwan uncle", "Cute 6-year-old boy with chubby cheeks", "Tired office guy with a laptop bag", "Cricket-crazy teenage boy", "Doctor baji in a white coat", "Cool rickshaw driver with sunglasses", "Chubby panda in a red kameez", "Clever cat in a tiny waistcoat", "Grumpy pressure cooker uncle", "Drama queen samosa", "Brave little girl with two ponytails"];
const HAIR_COLORS = ["#1f1a17", "#3b2a20", "#6b4a33", "#a0522d", "#cfcfcf"];
const FURS = ["#f7f5ef", "#e8a25c", "#c98d62", "#8a5a3c", "#8d9196", "#2b2b2e", "#e0884a"];

function Opt({ label, value, options, onChange }) {
  return (<><label className="f">{label}</label><div className="seg">{options.map(([k, l]) => <button key={k} className={value === k ? "on" : ""} onClick={() => onChange(k)}>{l}</button>)}</div></>);
}
function Toggle({ on, label, onClick }) {
  return <button className="chip" style={on ? { color: "var(--ink)", borderColor: "var(--faint)" } : {}} onClick={onClick}>{on ? "✓ " : ""}{label}</button>;
}

async function shrink(file) {
  const img = await createImageBitmap(file);
  const c = document.createElement("canvas"); const sz = 256;
  const sc = sz / Math.max(img.width, img.height);
  c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
}

async function shrinkUrl(url, sz = 384) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  const c = document.createElement("canvas"); const sc = sz / Math.max(img.width, img.height);
  c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.86);
}

const PORTRAIT_STYLE = "appealing, attractive, charming character design like a modern Pixar or Disney animated film, big expressive eyes, clean beautiful face, upper body portrait facing the camera, friendly expression, soft pastel gradient background";
export async function paintCharacter(c, text, seed) {
  const prompt = [text || describe({ ...c, style: "3D animated", aiImage: "x" }), c.personality && `personality: ${c.personality}`, PORTRAIT_STYLE, STYLES["3d"].text, "no text, no watermark"].filter(Boolean).join(", ");
  const r = await fetch("/api/image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, width: 768, height: 768, seed }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Picture failed. Please try again.");
  return shrinkUrl(j.image);
}

export default function CharacterStudio({ chars, setChars, cfg }) {
  const aiOn = !!cfg?.images;
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [editId, setEditId] = useState(null);
  const blank = { id: "", name: "", species: "human", gender: "male", age: "adult", outfit: "#4f7cb3", skin: "#e8b48a", clothes: true, hijab: false, scarf: "#f3f1ea", beard: false, mustache: false, glasses: false, hairStyle: "side", hairColor: "#1f1a17", face: "round", eyes: "round", smile: "small", personality: "", voice: "auto", style: "2D cartoon", refImage: null, description: "" };
  const [draft, setDraft] = useState(blank);
  const [desc, setDesc] = useState("");
  const [vars, setVars] = useState([]);
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const human = (draft.species || "human") === "human";

  function edit(c) { setEditId(c.id); setDraft({ ...blank, ...c }); }
  function startNew(from) { setEditId("new"); setDraft({ ...blank, ...(from || {}), id: "" }); }
  async function generate(text = desc) {
    if (!text.trim() || busy) return;
    const base = generateVariations(text, 4, Date.now());
    if (!aiOn) { setVars(base); return; }
    setMsg(""); setBusy("gen"); setVars([]);
    const seed0 = Math.floor(Math.random() * 1e9);
    const extra = ["", "slightly different outfit", "different hairstyle", "different colour scheme"];
    for (let i = 0; i < 4; i++) {
      try {
        const aiImage = await paintCharacter(base[i], [text, extra[i]].filter(Boolean).join(", "), seed0 + i);
        setVars((v) => [...v, { ...base[i], aiImage, description: text }]);
      } catch (e) { setMsg(String(e.message || e)); break; }
    }
    setBusy("");
  }
  async function paintDraft() {
    setBusy("draft"); setMsg("");
    try { const aiImage = await paintCharacter(draft, draft.description || "", Math.floor(Math.random() * 1e9)); setDraft((d) => ({ ...d, aiImage })); }
    catch (e) { setMsg(String(e.message || e)); }
    setBusy("");
  }
  async function paintAll() {
    setBusy("all"); setMsg("");
    for (const c of chars.filter((x) => !x.aiImage)) {
      try { const aiImage = await paintCharacter(c, c.description || "", Math.floor(Math.random() * 1e9)); setChars((old) => old.map((x) => (x.id === c.id ? { ...x, aiImage } : x))); }
      catch (e) { setMsg(String(e.message || e)); break; }
    }
    setBusy("");
  }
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
        <div><h1>Characters</h1><p>Generate unique characters from a description, pick the one you like, and reuse it across a whole series.</p></div>
        <button className="btn" onClick={() => startNew()}>Build manually</button>
      </div>

      <section className="panel" style={{ marginBottom: 20 }}>
        <div className="ph"><h2>Character generator</h2><span style={{ fontSize: 12, color: "var(--faint)" }}>{aiOn ? "3D AI characters" : "Quick cartoon sketches"}</span></div>
        <div className="pb">
          <div className="row" style={{ alignItems: "stretch" }}>
            <input style={{ flex: 1, minWidth: 220 }} value={desc} onChange={(e) => setDesc(e.target.value)} onKeyDown={(e) => e.key === "Enter" && generate()} placeholder="Describe a character, e.g. cute panda in a red kameez" />
            <button className="btn primary" onClick={() => generate()} disabled={!desc.trim() || !!busy}>{busy === "gen" ? `Creating ${vars.length + 1}/4…` : "Generate 4 options"}</button>
            {vars.length > 0 && !busy && <button className="btn" onClick={() => generate()}>Regenerate</button>}
          </div>
          <div className="chips">{EXAMPLES.map((x) => <button key={x} className="chip" disabled={!!busy} onClick={() => { setDesc(x); generate(x); }}>{x}</button>)}</div>
          {msg && <div className="note err" style={{ marginTop: 10 }}>{msg}</div>}
          {vars.length > 0 && (
            <div className="vars">
              {vars.map((v, i) => (
                <div key={i} className="var">
                  <Portrait c={v} size={150} />
                  <div className="row" style={{ justifyContent: "space-between", marginTop: 8 }}>
                    <span style={{ fontWeight: 600 }}>{v.name}</span>
                    <button className="btn" onClick={() => startNew(v)}>Use this</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="work" style={{ gridTemplateColumns: editId ? "1fr 400px" : "1fr" }}>
        <div>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <h3 className="sec">Character library ({chars.length})</h3>
            {aiOn && chars.some((c) => !c.aiImage) && <button className="btn" disabled={!!busy} onClick={paintAll}>{busy === "all" ? "Painting…" : "Turn all into 3D"}</button>}
          </div>
          <div className="lib">
            {chars.map((c) => (
              <div className="panel" key={c.id} onClick={() => edit(c)} style={{ display: "flex", gap: 14, alignItems: "center", borderColor: editId === c.id ? "var(--faint)" : undefined }}>
                {c.refImage ? <img src={c.refImage} alt="" style={{ width: 84, height: 84, objectFit: "cover", borderRadius: 8 }} /> : <Portrait c={c} size={84} />}
                <div style={{ minWidth: 0 }}>
                  <p style={{ margin: 0, fontWeight: 600 }}>{c.name}</p>
                  <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 12, lineHeight: 1.5 }}>{describe(c)}</p>
                  {c.personality && <p style={{ margin: "4px 0 0", color: "var(--faint)", fontSize: 12 }}>{c.personality}</p>}
                </div>
              </div>
            ))}
            {chars.length === 0 && <div className="panel empty"><b>No characters</b>Generate your first one above.</div>}
          </div>
        </div>
        {editId && (
          <section className="panel">
            <div className="ph"><h2>{editId === "new" ? "New character" : `Edit ${draft.name}`}</h2><button className="btn" onClick={() => setEditId(null)}>Close</button></div>
            <div className="pb">
              <div style={{ display: "flex", justifyContent: "center", gap: 10, marginBottom: 8 }}>
                <Portrait c={draft} size={170} talking />
              </div>
              {aiOn && (
                <>
                  <label className="f">Describe the look (for 3D)</label>
                  <textarea value={draft.description || ""} onChange={(e) => set("description", e.target.value)} placeholder="e.g. a stylish Pakistani aunty about 45 in a purple suit with gold earrings" style={{ minHeight: 60 }} />
                  <div className="row" style={{ marginTop: 8 }}>
                    <button className="btn primary" disabled={!!busy} onClick={paintDraft}>{busy === "draft" ? "Painting…" : draft.aiImage ? "Paint again" : "Make 3D with AI"}</button>
                    {draft.aiImage && <button className="btn" onClick={() => set("aiImage", null)}>Use cartoon instead</button>}
                  </div>
                </>
              )}
              <label className="f">Name</label>
              <input value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Nana Jaan" />
              <label className="f">Type</label>
              <select className="tsel" value={draft.species || "human"} onChange={(e) => { const v = e.target.value; setDraft((d) => ({ ...d, species: v, skin: PRODUCE[v] ? PRODUCE[v].color : v === "human" ? "#e8b48a" : v === "panda" ? "#f7f5ef" : v === "fox" ? "#e0884a" : v === "cat" ? "#e8a25c" : "#c98d62", clothes: v === "human" ? true : d.clothes })); }}>
                <optgroup label="People"><option value="human">Person</option></optgroup>
                <optgroup label="Animals">{[["cat", "Cat"], ["dog", "Dog"], ["panda", "Panda"], ["bear", "Bear"], ["rabbit", "Rabbit"], ["fox", "Fox"]].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</optgroup>
                <optgroup label="Fruits, vegetables & things">{Object.entries(PRODUCE).map(([k, v]) => <option key={k} value={k}>{v.label} ({v.ur})</option>)}</optgroup>
              </select>
              <Opt label="Gender" value={draft.gender} onChange={(v) => set("gender", v)} options={[["male", "Male"], ["female", "Female"]]} />
              <Opt label="Age" value={draft.age} onChange={(v) => set("age", v)} options={[["child", "Child"], ["adult", "Adult"], ["elder", "Elder"]]} />
              <Opt label="Face" value={draft.face || "round"} onChange={(v) => set("face", v)} options={[["round", "Round"], ["oval", "Oval"], ["square", "Square"]]} />
              <Opt label="Eyes" value={draft.eyes || "round"} onChange={(v) => set("eyes", v)} options={[["round", "Normal"], ["big", "Big"], ["happy", "Happy"], ["sleepy", "Sleepy"]]} />
              <Opt label="Smile" value={draft.smile || "small"} onChange={(v) => set("smile", v)} options={[["small", "Small"], ["big", "Big"]]} />
              {human && !draft.hijab && <Opt label="Hair" value={draft.hairStyle || "side"} onChange={(v) => set("hairStyle", v)} options={[["short", "Short"], ["side", "Side"], ["spiky", "Spiky"], ["curly", "Curly"], ["long", "Long"], ["bun", "Bun"], ["bald", "Bald"]]} />}
              {human && !draft.hijab && (<><label className="f">Hair colour</label><Swatches list={HAIR_COLORS} value={draft.hairColor} onChange={(v) => set("hairColor", v)} /></>)}
              <label className="f">{human ? "Skin tone" : "Fur colour"}</label>
              <Swatches list={human ? SKINS : FURS} value={draft.skin} onChange={(v) => set("skin", v)} />
              {!human && <div className="row" style={{ marginTop: 10 }}><Toggle on={draft.clothes !== false} label="Wears clothes" onClick={() => set("clothes", draft.clothes === false)} /></div>}
              {draft.clothes !== false && (<><label className="f">Outfit colour</label><Swatches list={OUTFITS} value={draft.outfit} onChange={(v) => set("outfit", v)} /></>)}
              <label className="f">Details</label>
              <div className="row">
                {human && draft.gender === "female" && <Toggle on={draft.hijab} label="Dupatta / hijab" onClick={() => set("hijab", !draft.hijab)} />}
                {human && draft.gender === "male" && draft.age !== "child" && <Toggle on={draft.beard} label="Beard" onClick={() => set("beard", !draft.beard)} />}
                {human && draft.gender === "male" && draft.age !== "child" && <Toggle on={draft.mustache} label="Mustache" onClick={() => set("mustache", !draft.mustache)} />}
                <Toggle on={draft.glasses} label="Glasses" onClick={() => set("glasses", !draft.glasses)} />
              </div>
              {draft.hijab && human && draft.gender === "female" && (<><label className="f">Dupatta colour</label><Swatches list={SCARVES} value={draft.scarf} onChange={(v) => set("scarf", v)} /></>)}
              <Opt label="Style for AI video" value={draft.style || "2D cartoon"} onChange={(v) => set("style", v)} options={[["2D cartoon", "2D cartoon"], ["3D Pixar-style", "3D Pixar-style"], ["Anime", "Anime"]]} />
              <label className="f">Personality</label>
              <input value={draft.personality} onChange={(e) => set("personality", e.target.value)} placeholder="e.g. dramatic, always worried about guests" />
              <Opt label="Voice (Urdu)" value={draft.voice} onChange={(v) => set("voice", v)} options={VOICES} />
              <label className="f">Reference image <span style={{ color: "var(--faint)" }}>(optional)</span></label>
              <div className="row">
                {draft.refImage && <img src={draft.refImage} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 6 }} />}
                <label className="btn" style={{ cursor: "pointer" }}>Upload<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) set("refImage", await shrink(f)); }} /></label>
                {draft.refImage && <button className="btn" onClick={() => set("refImage", null)}>Remove</button>}
              </div>
              <p style={{ fontSize: 12, color: "var(--faint)", margin: "8px 0 0", lineHeight: 1.5 }}>Saved with the character and sent to the AI video provider later to keep the face the same in every scene. Auto-generating it needs an image API (not connected).</p>
              <p style={{ fontSize: 12, color: "var(--faint)", marginTop: 12, lineHeight: 1.5 }}>Look sent to the AI: {describe(draft)}</p>
              <div className="row" style={{ marginTop: 16 }}>
                <button className="btn primary" onClick={save} disabled={!draft.name.trim()}>Save to library</button>
                {editId !== "new" && <button className="btn" onClick={() => remove(draft.id)}>Delete</button>}
              </div>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
