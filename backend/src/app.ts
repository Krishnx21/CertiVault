/**
 * CertiVault Express Application
 * Main application configuration and middleware setup
 */

import express, { Express } from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
// express-mongo-sanitize is incompatible with Express 5.0
// We handle NoSQL injection through input validation instead
import hpp from "hpp";
import rateLimit from "express-rate-limit";
import { ApiError } from "./utils/ApiError.js";
import { allowedBrowserOrigins } from "./config/origins.js";
import { getEnv, isDevelopment, isProduction } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFound } from "./middleware/notFound.js";
import { requestId } from "./middleware/requestId.js";
import { responseTime } from "./middleware/responseTime.js";
import { httpLogger } from "./common/utils/logger.js";
import { csrfProtection } from "./middleware/csrf.js";
import { metricsMiddleware } from "./middleware/metrics.middleware.js"; // UPDATED
import { metricsRegistry } from "./config/metrics.js"; // UPDATED
import { healthRouter } from "./modules/health/health.routes.js";
import { infoRouter } from "./modules/info/info.routes.js";
import { documentRouter } from "./modules/documents/document.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { verificationRouter } from "./modules/verifications/verification.routes.js";
import settingsRouter from "./modules/users/settings.routes.js";
import notificationRouter from "./modules/notifications/notification.routes.js";
import searchRouter from "./modules/search/search.routes.js";
import { vaultRouter } from "./modules/vault/vault.routes.js"; // UPDATED
import { shareRouter } from "./modules/shares/share.routes.js";
import { createBullBoardRouter } from "./config/bullboard.js"; // UPDATED

const env = getEnv();

/**
 * Create and configure Express application
 */
export const createApp = (): Express => {
  const app = express();

  // ============================================
  // TRUST PROXY (for rate limiting behind reverse proxy)
  // ============================================
  if (env.TRUST_PROXY ?? isProduction) {
    app.set("trust proxy", 1);
  }

  // ============================================
  // SECURITY HEADERS
  // ============================================
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: [
            "'self'",
            env.FRONTEND_ORIGIN,
            ...(isDevelopment ? ["http://localhost:*", "http://127.0.0.1:*"] : []),
          ],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
    })
  );

  // ============================================
  // CORS CONFIGURATION
  // ============================================
  const allowedOrigins = allowedBrowserOrigins;

  const corsOptions: cors.CorsOptions = {
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, Postman, curl)
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new ApiError(403, "ORIGIN_NOT_ALLOWED", "Origin not allowed"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
    exposedHeaders: ["X-Request-ID", "X-Response-Time"],
    optionsSuccessStatus: 200,
    maxAge: 86400, // 24 hours
  };

  app.use(requestId);
  app.use(cors(corsOptions));

  // ============================================
  // REQUEST IDENTIFICATION & LOGGING
  // ============================================
  app.use(responseTime);
  // UPDATED — Prometheus HTTP metrics (before httpLogger so timing is accurate)
  app.use(metricsMiddleware);
  app.use(httpLogger);

  // ============================================
  // BODY PARSING
  // ============================================
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));
  app.use(cookieParser());
  app.use(csrfProtection);

  // ============================================
  // COMPRESSION
  // ============================================
  app.use(compression());

  // ============================================
  // DATA SANITIZATION
  // ============================================
  // NoSQL injection prevention is handled through input validation
  // and Mongoose's built-in protections

  // Prevent HTTP parameter pollution
  app.use(hpp());

  // ============================================
  // RATE LIMITING
  // ============================================
  // General API rate limiter
  const generalLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
    // Reads have their own budget so background refreshes cannot exhaust
    // the budget for uploads and other mutations.
    skip: (req) => req.method === "GET" || req.method === "HEAD",
    message: {
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many requests, please try again later.",
      },
    },
    standardHeaders: true,
    legacyHeaders: false,
  });

  const readLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: Math.max(env.RATE_LIMIT_MAX, 600),
    skip: (req) => req.method !== "GET" && req.method !== "HEAD",
    message: {
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many requests, please try again later.",
      },
    },
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use("/api", generalLimiter);
  app.use("/api", readLimiter);

  // Stricter rate limit for auth endpoints
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // 10 attempts per window
    message: {
      error: {
        code: "AUTH_RATE_LIMIT_EXCEEDED",
        message: "Too many authentication attempts, please try again later.",
      },
    },
    skipSuccessfulRequests: false,
  });

  app.use([
    "/api/auth/register", "/api/auth/login", "/api/auth/forgot-password",
    "/api/auth/reset-password", "/api/auth/resend-verification",
  ], authLimiter);

  // ============================================
  // STATIC FILES (for production and local file serving)
  // ============================================
  if (isProduction) {
    app.use(express.static("public"));
  }

  // ============================================
  // API ROUTES
  // ============================================
  app.get("/", (_req, res) => {
    res.status(200).json({
      status: "success",
      message: "CertiVault API is running",
    });
  });
  // Favicon handler to suppress 404 errors
  app.get("/favicon.ico", (_req, res) => {
    res.status(204).end();
  });
  app.use("/health", healthRouter);
  app.use("/api", infoRouter);

  // ============================================
  // PROMETHEUS METRICS ENDPOINT (UPDATED)
  // Scraped by Prometheus every 15 s.
  // Protected by IP allowlist in production via nginx — no auth here.
  // ============================================
  app.get("/metrics", async (_req, res) => {
    try {
      res.set("Content-Type", metricsRegistry.contentType);
      res.end(await metricsRegistry.metrics());
    } catch (err) {
      res.status(500).end(err instanceof Error ? err.message : "metrics error");
    }
  });
  app.use("/api/auth", authRouter);
  app.use("/api/documents", documentRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/verifications", verificationRouter);
  app.use("/api", settingsRouter);
  app.use("/api", notificationRouter);
  app.use("/api", searchRouter);
  app.use("/api/vault", vaultRouter); // UPDATED
  app.use("/api/shares", shareRouter);

  // ============================================
  // BULL BOARD — Queue Admin UI (UPDATED)
  // Protected by HTTP Basic Auth
  // Access: http://localhost:5000/admin/queues
  // ============================================
  if (env.BULL_BOARD_USERNAME && env.BULL_BOARD_PASSWORD) {
    const { router, authMiddleware } = createBullBoardRouter();
    app.use("/admin/queues", authMiddleware, router);
  }

  // ============================================
  // ERROR HANDLING
  // ============================================
  app.use(notFound);
  app.use(errorHandler);

  return app;
};
