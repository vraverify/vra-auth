import { cookies } from "next/headers";
import {
  cookieOptions,
  createSession,
  passwordMatches,
  safeNext,
  sameOrigin,
  SESSION_COOKIE,
} from "@/lib/session";

const goTo = (path: string) => new Response(null, { status: 303, headers: { Location: path } });

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });

  const form = await request.formData();
  const next = safeNext(form.get("next"));
  const back = (error: string) => goTo(`/login?${new URLSearchParams({ next, error })}`);

  if (!process.env.ADMIN_USER || !process.env.ADMIN_PASSWORD || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return back("setup");
  }
  const user = String(form.get("username") ?? "").trim();
  if (!(await passwordMatches(user, String(form.get("password") ?? "")))) {
    // Slows down guessing.
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return back("wrong");
  }

  (await cookies()).set(SESSION_COOKIE, await createSession(), cookieOptions);
  return goTo(next);
}
