import { Request, Response, NextFunction } from "express";
import { allowedBrowserOrigins } from "../config/origins.js";
import { ApiError } from "../utils/ApiError.js";

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export const csrfProtection = (req: Request, _res: Response, next: NextFunction): void => {
  if (safeMethods.has(req.method) || req.headers.authorization?.startsWith("Bearer ")) {
    return next();
  }

  const { origin, referer } = req.headers;
  const source = origin ?? (referer && URL.canParse(referer) ? new URL(referer).origin : undefined);
  if (source ? !allowedBrowserOrigins.has(source) : Boolean(referer) || req.get("sec-fetch-site") === "cross-site") {
    return next(new ApiError(403, "CSRF_ERROR", "Origin not allowed"));
  }

  next();
};
