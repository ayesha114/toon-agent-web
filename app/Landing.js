"use client";
// Public page for visitors who are not signed in: what the product does, plus the sign-in card.

const I = {
  video: <path d="M4 6h11a2 2 0 0 1 2 2v1.5l3.4-2.3A1 1 0 0 1 22 8v8a1 1 0 0 1-1.6.8L17 14.5V16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" />,
  cube: <path d="M12 2l9 5v10l-9 5-9-5V7l9-5zm0 2.3L5.5 8 12 11.7 18.5 8 12 4.3zM5 9.7v6.1l6 3.4v-6.1L5 9.7zm8 9.5l6-3.4V9.7l-6 3.4v6.1z" />,
  mic: <path d="M12 2a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3zm-7 9h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.9V21h-2v-3.1A7 7 0 0 1 5 11z" />,
  image: <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm0 12l4.5-5 3.5 4 2.5-3L20 16V6H4v10zm11-6.5A1.5 1.5 0 1 0 15 6.5a1.5 1.5 0 0 0 0 3z" />,
  sticker: <path d="M5 3h10l6 6v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm9 1.5V8a2 2 0 0 0 2 2h3.5L14 4.5zM8.5 13a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4zm7 0a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4zM7.5 15.5a5 5 0 0 0 9 0h-9z" />,
  cal: <path d="M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2V2zM5 9v10h14V9H5zm2 2h4v4H7v-4z" />,
  shield: <path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3zm-1 13.6l6-6-1.4-1.4L11 12.8 8.4 10.2 7 11.6l4 4z" />,
};
const Icon = ({ k }) => <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">{I[k]}</svg>;

const FEATURES = [
  ["video", "Script to video in minutes", "Type an idea. The agent writes a funny, informative or emotional script and turns it into a voiced short video."],
  ["cube", "3D characters that stay the same", "Create attractive 3D characters once and reuse the same faces across a whole series."],
  ["mic", "Urdu, English and Punjabi", "Natural AI voices, clean subtitles and captions for every platform."],
  ["image", "Posts and thumbnails", "Branded image posts, thumbnails and GIFs from your photo, an AI picture or your characters."],
  ["sticker", "WhatsApp stickers", "Static and animated sticker packs that match each caption's emotion."],
  ["cal", "Autopilot posting", "Plan a content calendar and schedule videos to YouTube automatically."],
];

export default function Landing({ passInput, setPassInput, login, loginErr, loggingIn }) {
  return (
    <div className="land">
      <header className="land-top">
        <div className="logo"><span className="mark" />Toon Agent</div>
        <a className="btn sm" href="#signin">Sign in</a>
      </header>

      <section className="land-hero">
        <div className="land-copy">
          <span className="land-eyebrow">AI content studio for Pakistani audiences</span>
          <h1>Viral short videos, <span className="grad">made by an AI agent</span></h1>
          <p>Toon Agent writes the story, creates the characters, records the voices and delivers ready-to-post videos, posts and stickers for brands, creators and agencies.</p>
          <div className="land-chips">
            <span>😄 Funny</span><span>💡 Informative</span><span>❤️ Emotional</span><span>🍅 Fruit &amp; veg drama</span>
          </div>
          <div className="land-stats">
            <div><b>3</b><span>languages</span></div>
            <div><b>9:16 · 1:1 · 16:9</b><span>every platform</span></div>
            <div><b>MP4 · GIF · WebP</b><span>ready to post</span></div>
          </div>
        </div>

        <form id="signin" className="lockcard" onSubmit={(e) => { e.preventDefault(); login(); }}>
          <h2>Sign in to the studio</h2>
          <p>Enter your access password.</p>
          <input type="password" autoComplete="current-password" value={passInput} onChange={(e) => setPassInput(e.target.value)} placeholder="Password" aria-label="Password" />
          {loginErr && <div className="note err" role="alert">{loginErr}</div>}
          <button className="btn primary block" disabled={loggingIn || !passInput}>{loggingIn ? "Signing in…" : "Continue"}</button>
          <p className="land-safe"><Icon k="shield" /> Protected sign-in. Your work stays in your browser.</p>
        </form>
      </section>

      <section className="land-grid">
        {FEATURES.map(([k, t, d]) => (
          <div key={k} className="land-card"><div className="land-ic"><Icon k={k} /></div><h3>{t}</h3><p>{d}</p></div>
        ))}
      </section>

      <section className="land-steps">
        <h2>How it works</h2>
        <ol>
          <li><b>Describe an idea</b><span>"Tamatar ki qeemat barh gayi…" or pick from ready-made ideas.</span></li>
          <li><b>The agent creates</b><span>Script, 3D scenes, voices and subtitles in one run.</span></li>
          <li><b>Export or auto-post</b><span>Download MP4, GIF and stickers, or schedule to YouTube.</span></li>
        </ol>
      </section>

      <footer className="land-foot">
        <span>© {new Date().getFullYear()} Toon Agent</span>
        <a href="/privacy">Privacy</a>
      </footer>
    </div>
  );
}
