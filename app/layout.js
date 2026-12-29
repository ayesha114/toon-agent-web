import "./globals.css";
import { headers } from "next/headers";

export const metadata = {
  title: "Toon Agent Studio",
  description: "AI agent for funny, informative and emotional short videos in Urdu, English and Punjabi.",
};

export default async function RootLayout({ children }) {
  await headers(); // render per request so every page gets its own CSP nonce
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Nastaliq+Urdu:wght@400;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
