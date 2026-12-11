import type { Request, Response } from "express";
import { parseCookie, stringifySetCookie } from "cookie";
import type { Session } from "@supabase/supabase-js";

const accessTokenCookie = "speake_access_token";
const refreshTokenCookie = "speake_refresh_token";
const accessTokenMaxAge = 60 * 60;
const refreshTokenMaxAge = 60 * 60 * 24 * 30;

function getCookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? ("none" as const) : ("lax" as const),
    path: "/",
  };
}

export function getAuthCookies(request: Request): {
  accessToken: string | undefined;
  refreshToken: string | undefined;
} {
  const cookies = parseCookie(request.headers.cookie ?? "");

  return {
    accessToken: cookies[accessTokenCookie],
    refreshToken: cookies[refreshTokenCookie],
  };
  
}

export function setAuthCookies(
  response: Response,
  session: Pick<Session, "access_token" | "refresh_token">,
): void {
  const cookieOptions = getCookieOptions();

  response.append(
    "Set-Cookie",
    stringifySetCookie({
      name: accessTokenCookie,
      value: session.access_token,
      ...cookieOptions,
      maxAge: accessTokenMaxAge,
    }),
  );
  response.append(
    "Set-Cookie",
    stringifySetCookie({
      name: refreshTokenCookie,
      value: session.refresh_token,
      ...cookieOptions,
      maxAge: refreshTokenMaxAge,
    }),
  );
}

export function clearAuthCookies(response: Response): void {
  const cookieOptions = getCookieOptions();

  response.append(
    "Set-Cookie",
    stringifySetCookie({
      name: accessTokenCookie,
      value: "",
      ...cookieOptions,
      maxAge: 0,
    }),
  );
  response.append(
    "Set-Cookie",
    stringifySetCookie({
      name: refreshTokenCookie,
      value: "",
      ...cookieOptions,
      maxAge: 0,
    }),
  );
}