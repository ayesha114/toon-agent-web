export const metadata = { title: "Privacy · Toon Agent" };

export default function Privacy() {
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "48px 24px", lineHeight: 1.7 }}>
      <a href="/" style={{ color: "var(--muted)" }}>← Back</a>
      <h1 style={{ letterSpacing: "-.02em" }}>Privacy</h1>
      <p>Toon Agent is built to keep your work private.</p>
      <h3>What we store</h3>
      <ul>
        <li>Your projects, characters, designs and settings are saved only in your own browser (local storage). They are not uploaded to our servers.</li>
        <li>A secure sign-in cookie keeps you signed in for up to 14 days. It contains no personal details.</li>
        <li>Security logs record failed sign-ins and blocked requests with a scrambled, non-reversible network identifier, never your raw IP address.</li>
      </ul>
      <h3>AI services</h3>
      <p>When you generate a script, picture, voice or video, the text of your request (and any reference picture you choose) is sent to the AI service that creates it, such as Google Gemini, Cloudflare Workers AI or Microsoft Edge voices. Uploaded photos are only used for the picture you asked for.</p>
      <h3>YouTube</h3>
      <p>If you connect YouTube, the permission stays in your browser for that session and is only used to upload the videos you choose.</p>
      <h3>Your control</h3>
      <p>Clear your browser data or delete projects in the Library to remove everything. "Sign out all devices" in Settings ends every session.</p>
    </main>
  );
}
