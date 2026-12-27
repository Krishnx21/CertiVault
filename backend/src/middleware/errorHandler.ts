import { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/ApiError.js";
import { MulterError } from "multer";
import { ZodError } from "zod";
import { isDevelopment } from "../config/env.js";
import { logger } from "../common/utils/logger.js";

export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (res.headersSent) return next(error);

  // Log the full error for debugging
  logger.error("Error occurred:", {
    error: error.message,
    stack: error.stack,
    url: req.path,
    method: req.method,
    requestId: req.id,
  });

  let statusCode = 500;
  let code = "INTERNAL_SERVER_ERROR";
  let message = "An unexpected error occurred";

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    code = error.code;
    message = error.message;
  } else if (error instanceof ZodError) {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    message = error.issues[0]?.message ?? "Invalid request data";
  } else if (error instanceof MulterError) {
    statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    code = error.code === "LIMIT_FILE_SIZE" ? "FILE_TOO_LARGE" : "INVALID_UPLOAD";
    message = error.message;
  } else if (
    error instanceof SyntaxError &&
    "status" in error &&
    (error as any).status === 400 &&
    "body" in error
  ) {
    statusCode = 400;
    code = "BAD_REQUEST";
    message = "Malformed JSON payload";
  }

  res.status(statusCode).json({
    error: {
      code,
      message,
      ...(isDevelopment && { stack: error.stack, details: error.message }),
    },
    requestId: req.id,
  });
};
