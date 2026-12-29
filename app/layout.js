import "./globals.css";
import { headers } from "next/headers";

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export const metadata = {
  metadataBase: new URL(site),
  title: "Toon Agent · AI video studio",
  description: "An AI agent that writes, voices and creates funny, informative and emotional short videos, posts and WhatsApp stickers in Urdu, English and Punjabi.",
  openGraph: { title: "Toon Agent · AI video studio", description: "Viral short videos, made by an AI agent. Urdu, English and Punjabi.", type: "website", siteName: "Toon Agent" },
  twitter: { card: "summary_large_image" },
};
export const viewport = { themeColor: "#6d4aff", width: "device-width", initialScale: 1 };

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
