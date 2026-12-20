import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const APEX_HOSTS = new Set(["menodao.org", "www.menodao.org"]);

// Public pages that stay on the marketing origin. Everything else on the apex
// is an app route and is sent to app.menodao.org so localStorage JWTs and
// WebAuthn passkeys are not split across two origins.
const PUBLIC_APEX_PATHS = new Set(["/compliance", "/terms", "/meno-ai"]);

export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();

  const { pathname } = request.nextUrl;
  const normalizedPath = pathname !== "/" ? pathname.replace(/\/+$/, "") : "/";

  // Recover old app links without serving the marketing page on the portal.
  if (
    host === "app.menodao.org" &&
    ["/menoai", "/meno-ai"].includes(normalizedPath)
  ) {
    const publicUrl = new URL("https://menodao.org/menoai");
    publicUrl.search = request.nextUrl.search;
    // A browser may still have the old permanent apex-to-app redirect cached.
    publicUrl.searchParams.set("from", "portal");
    return NextResponse.redirect(publicUrl, 307);
  }
  if (!APEX_HOSTS.has(host)) return NextResponse.next();

  // Keep both public entry points at their requested URLs.
  if (pathname === "/" || normalizedPath === "/menoai") {
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? "/landing" : "/meno-ai";
    return NextResponse.rewrite(url);
  }

  // Avoid exposing the internal landing route as a duplicate URL.
  if (normalizedPath === "/landing") {
    return NextResponse.redirect(new URL("/", `https://${host}`));
  }

  // Public marketing and legal pages remain on the apex.
  if (PUBLIC_APEX_PATHS.has(normalizedPath)) return NextResponse.next();

  // App routes must run on the app origin so the JWT and passkeys are not
  // re-created under menodao.org.
  const target = new URL(
    `https://app.menodao.org${request.nextUrl.pathname}${request.nextUrl.search}`,
  );
  return NextResponse.redirect(target, 308);
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.json|manifest.webmanifest|sw.js|.*\\..*).*)",
  ],
};
