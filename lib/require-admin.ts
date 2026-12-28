import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, sessionSecondsLeft } from "./session";

// middleware.ts protects the /admin pages. Server actions must check again,
// because they can be called directly.
export async function requireAdmin() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await sessionSecondsLeft(token))) {
    throw new Error("ล็อกอินหมดอายุ โหลดหน้าใหม่แล้วล็อกอินอีกครั้ง");
  }
}
