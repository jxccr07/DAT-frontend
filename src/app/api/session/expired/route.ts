import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "@/i18n/types";
import { ApiError, apiRequest } from "@/lib/api";
import { EXPIRY_COOKIE, SESSION_COOKIE } from "@/lib/session";

/**
 * Clears a stale/expired session cookie, then sends the user to login.
 *
 * It is a GET (it is the target of a server redirect), so any site could link here.
 * It therefore only signs someone out after Laravel confirms the token is really dead:
 * a link to it cannot end a working session.
 */
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("lang") ?? "";
  const lang = hasLocale(raw) ? raw : "ar";
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (token) {
    try {
      await apiRequest("/me", { token, locale: lang });
      // Still valid: someone else sent the visitor here, or the device clock is off. Keep the session,
      // and drop the expiry hint that brought them here so the page doesn't bounce back.
      const keep = redirectTo(`/${lang}`);
      keep.cookies.delete(EXPIRY_COOKIE);
      return keep;
    } catch (error) {
      // Only a confirmed 401 ends the session; if the API is down, keep the cookie and let the page show the error.
      if (!(error instanceof ApiError && error.status === 401)) return redirectTo(`/${lang}`);
    }
  }

  // A relative Location: behind Nginx, request.url is Next's own address (localhost:3001), not the public domain.
  const response = redirectTo(`/${lang}/login?expired=1`);
  response.cookies.delete(SESSION_COOKIE);
  response.cookies.delete(EXPIRY_COOKIE);
  return response;
}

const redirectTo = (location: string) => new NextResponse(null, { status: 307, headers: { Location: location, "Cache-Control": "no-store" } });
