import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasSession, notAnswered, TRY_AGAIN, within } from "./lib/session.ts";

// /start and /join/<code> let people begin with just a name (anonymous sign-in, 2026-11-15).
// /opengraph-image is the link-preview card that Messages, WhatsApp, LinkedIn... fetch without signing in.
const PUBLIC_PATHS = ["/login", "/signup", "/auth", "/forgot-password", "/start", "/join", "/opengraph-image"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Refreshes the session cookie if needed. Must run before any redirect logic.
  const hadSession = hasSession(request.cookies.getAll().map((c) => c.name));   // the library may take them out below
  const answer = await within(8000, supabase.auth.getClaims());
  const signedIn = Boolean(answer?.data?.claims?.sub);

  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));

  const unchecked = hadSession && (!answer || notAnswered(answer.error));

  // The sign-in page would be wrong here: it deletes the pages kept for offline, and "Start now" on it replaces a name-only
  // account, which nobody can sign back in to (2027-01-02).
  // On an open page only what is sent waits. Looking at it is fine, but never with the library's "forget this session".
  if (unchecked && isPublic && request.method === "GET") return NextResponse.next();
  if (unchecked) {
    return new NextResponse(TRY_AGAIN, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "30" } });
  }
  if (!signedIn && !isPublic) {
    return redirectWithCookies(request, response, "/login");
  }
  if (signedIn && (pathname === "/login" || pathname === "/signup" || pathname === "/start")) {
    return redirectWithCookies(request, response, "/");
  }

  return response;
}

function redirectWithCookies(request: NextRequest, from: NextResponse, path: string) {
  const redirect = NextResponse.redirect(new URL(path, request.url));
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
