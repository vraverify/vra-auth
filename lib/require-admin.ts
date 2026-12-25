import "server-only";
import { headers } from "next/headers";

// middleware.ts protects the /admin page. Server actions must check again,
// because they can be called directly.
export async function requireAdmin() {
  const user = process.env.ADMIN_USER;
  const password = process.env.ADMIN_PASSWORD;
  const header = (await headers()).get("authorization") ?? "";

  if (user && password && header.startsWith("Basic ")) {
    const given = Buffer.from(header.slice(6), "base64").toString("utf8");
    if (given === `${user}:${password}`) return;
  }

  throw new Error("Unauthorized");
}
