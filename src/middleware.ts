import { NextResponse, type NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { hostname, pathname } = request.nextUrl;
  if (
    process.env.NODE_ENV !== "production" ||
    process.env.COMING_SOON !== "true" ||
    ["localhost", "127.0.0.1", "[::1]"].includes(hostname) ||
    pathname === "/coming-soon"
  ) {
    return NextResponse.next();
  }

  const destination = request.nextUrl.clone();
  destination.pathname = "/coming-soon";
  destination.search = "";
  const response = NextResponse.redirect(destination, 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static/|_next/image(?:/|$)|favicon\\.ico$|coming-soon-assets/).*)"],
};
