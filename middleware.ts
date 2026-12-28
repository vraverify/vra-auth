import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  cookieOptions,
  createSession,
  safeNext,
  SESSION_COOKIE,
  sessionSecondsLeft,
  shouldRenew,
} from "@/lib/session";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // The sign-in belongs to one address, so keep admin work on vraverify.com.
  if (request.headers.get("host") === "www.vraverify.com" && request.method === "GET") {
    return NextResponse.redirect(`https://vraverify.com${pathname}`);
  }

  const left = await sessionSecondsLeft(request.cookies.get(SESSION_COOKIE)?.value);
  if (pathname === "/login") {
    if (!left) return NextResponse.next();
    return NextResponse.redirect(new URL(safeNext(request.nextUrl.searchParams.get("next")), request.url), 303);
  }
  if (!left) {
    // Server actions check the session themselves and answer with a message,
    // so the page can say the sign-in has expired without losing what was typed.
    if (request.method === "POST" && request.headers.has("next-action")) return NextResponse.next();
    const url = new URL("/login", request.url);
    if (pathname !== "/admin") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url, 303);
  }

  const response = NextResponse.next();
  if (request.method === "GET" && shouldRenew(left)) {
    response.cookies.set(SESSION_COOKIE, await createSession(), cookieOptions);
  }
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/login"],
};
