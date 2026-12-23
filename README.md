# Toon Agent Studio

AI agent website: writes funny, informative and emotional short-video scripts in Urdu, English and Punjabi, and turns each scene into a real (live-action) AI video clip with Google Veo 3.1.

## What works without paying
- Website, layout, library, password lock
- Script writer: free with a Groq key (or demo scripts with no key)

## What needs the paid API
- Video clips: `GEMINI_API_KEY` from Google AI Studio with billing on

## Environment variables (set in Vercel)
| Name | Needed | What |
|---|---|---|
| APP_PASSWORD | yes | Owner sign-in password. AI pictures and AI video only work when it is set, so strangers cannot use up your quota |
| SESSION_SECRET | optional | Long random text for signing sessions. Change it to sign everyone out |
| GROQ_API_KEY | for real scripts | Free at https://console.groq.com/keys |
| GEMINI_API_KEY | for videos | https://aistudio.google.com/apikey (billing on) |
| CF_ACCOUNT_ID, CF_API_TOKEN | for AI pictures | Free Cloudflare account > AI > Workers AI > Use REST API (about 70 free pictures a day) |
| VEO_MODEL | optional | default `veo-3.1-generate-preview` |
| SCRIPT_PROVIDER | optional | `gemini` to write scripts with Gemini instead of Groq |

## Run on your computer (optional)
```
npm install
npm run dev
```
Open http://localhost:3000
