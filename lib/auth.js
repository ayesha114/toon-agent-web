export function checkAuth(req) {
  const pass = process.env.APP_PASSWORD;
  if (!pass) return null; // no password set: open
  if (req.headers.get("x-app-password") === pass) return null;
  return Response.json({ error: "Wrong or missing password." }, { status: 401 });
}
