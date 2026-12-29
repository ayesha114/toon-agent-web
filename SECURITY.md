# Security policy

## Reporting a problem
Please report security issues privately through GitHub: **Security → Report a vulnerability** on this repository. Do not open a public issue.

## How the app is protected
- Owner sign-in with a password stored only in Vercel (`APP_PASSWORD`); signed, HttpOnly, `__Host-` session cookies (14 days) and "sign out all devices".
- Brute-force protection: per-IP lockout after repeated wrong passwords, plus a site-wide slowdown during distributed guessing. Shared across servers when an Upstash/Vercel KV store is connected.
- Paid or limited services (AI pictures, AI video) only work for the signed-in owner, with per-minute and daily limits.
- Same-site checks on every API call (blocks CSRF and other sites using the API), JSON-only request bodies with size caps.
- Strict, per-request nonce Content-Security-Policy, HSTS, frame blocking, no-sniff, strict referrer and permissions policies.
- No secrets in the code or git history; keys live only in Vercel environment variables. Dependabot and a weekly audit keep dependencies patched.
- Security events (failed logins, lockouts, blocked requests) are written to Vercel logs without raw IP addresses.
