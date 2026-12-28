// The admin stays signed in with a signed cookie: "<expiry>.<signature>".
// The key includes the password, so changing ADMIN_PASSWORD signs out every device.

export const SESSION_COOKIE = "vra_admin";
const DAY = 24 * 60 * 60;
const MAX_AGE = 30 * DAY;

export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE,
};

const bytes = (text: string) => new TextEncoder().encode(text);

function getKey() {
  const user = process.env.ADMIN_USER;
  const password = process.env.ADMIN_PASSWORD;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!user || !password || !secret) return null;
  return crypto.subtle.importKey(
    "raw",
    bytes(JSON.stringify(["vra-admin-session", secret, user, password])),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function createSession() {
  const key = await getKey();
  if (!key) throw new Error("Admin sign-in is not configured");
  const expires = String(Math.floor(Date.now() / 1000) + MAX_AGE);
  const signature = await crypto.subtle.sign("HMAC", key, bytes(expires));
  const hex = Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, "0")).join("");
  return `${expires}.${hex}`;
}

// Returns the seconds left, or 0 when the session is not valid.
export async function sessionSecondsLeft(token: string | undefined) {
  const match = /^(\d{10})\.([0-9a-f]{64})$/.exec(token ?? "");
  const key = match && (await getKey());
  if (!match || !key) return 0;
  const signature = Uint8Array.from(match[2].match(/../g)!, (h) => parseInt(h, 16));
  if (!(await crypto.subtle.verify("HMAC", key, signature, bytes(match[1])))) return 0;
  return Math.max(0, Number(match[1]) - Math.floor(Date.now() / 1000));
}

// Opening an admin page renews the session, at most once a day.
export const shouldRenew = (secondsLeft: number) => secondsLeft < MAX_AGE - DAY;

export async function passwordMatches(user: string, password: string) {
  const key = await getKey();
  if (!key) return false;
  // Comparing signatures takes the same time however much of the guess is right.
  const expected = await crypto.subtle.sign(
    "HMAC", key, bytes(JSON.stringify([process.env.ADMIN_USER, process.env.ADMIN_PASSWORD]))
  );
  return crypto.subtle.verify("HMAC", key, expected, bytes(JSON.stringify([user, password])));
}

// Only ever send people to our own admin pages after sign-in.
export function safeNext(next: unknown) {
  return typeof next === "string" && /^\/admin(\/[a-z-]+)*$/.test(next) ? next : "/admin";
}

// Other websites must not be able to submit the sign-in and sign-out forms.
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}
