import { CookieOptions, Request, Response } from "express";
import { env, isDevelopment, isTest } from "../../config/env.js";
import { calculateTokenExpiration } from "../../utils/jwt.js";

const secure = !isDevelopment && !isTest && env.FRONTEND_ORIGIN.startsWith("https://");
const options: CookieOptions = {
  httpOnly: true,
  secure,
  sameSite: secure ? "none" : "lax",
  path: "/",
};

export const readRefreshCookie = (req: Request): string | undefined =>
  req.cookies[env.SESSION_COOKIE_NAME];

export const setRefreshCookie = (res: Response, token: string): void => {
  res.cookie(env.SESSION_COOKIE_NAME, token, {
    ...options,
    expires: calculateTokenExpiration(env.JWT_REFRESH_EXPIRES_IN),
  });
};

export const clearRefreshCookie = (res: Response): void => {
  res.clearCookie(env.SESSION_COOKIE_NAME, options);
};
