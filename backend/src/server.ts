import { createApp } from "./app.js";
import { getEnv } from "./config/env.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { redis, disconnectRedis } from "./config/redis.js"; // UPDATED
import { createShutdownHandler } from "./utils/gracefulShutdown.js";
import http from "http";

const env = getEnv();
const app = createApp();

let server: http.Server;

const start = async () => {
  try {
    // Connect to MongoDB
    await connectDB(env.MONGODB_URI);

    // Wait for Redis to be ready before accepting traffic.
    // Redis is optional — a connection failure (or absent config) logs a warning
    // but does NOT abort startup.
    if (redis) {
      const r = redis; // capture for TS narrowing inside callbacks
      await new Promise<void>((resolve) => {
        if (r.status === "ready") {
          resolve();
          return;
        }
        const onReady = () => { cleanup(); resolve(); };
        const onError = (err: Error) => {
          cleanup();
          console.warn(`Redis connection failed at startup (${err.message}) — continuing without cache`);
          resolve(); // degrade gracefully instead of crashing
        };
        const cleanup = () => {
          clearTimeout(timer);
          r.off("ready", onReady);
          r.off("error", onError);
        };
        r.once("ready", onReady);
        r.once("error", onError);
        const timer = setTimeout(() => {
          cleanup();
          console.warn("Redis did not become ready within 10 s — continuing without cache");
          resolve();
        }, 10_000);
      });
    }

    // Start HTTP server
    server = app.listen(env.PORT, () => {
      console.log(`CertiVault API listening on port ${env.PORT}`);
    });

    const shutdown = createShutdownHandler(server, {
      afterClose: async () => {
        try {
          await disconnectDB();
        } finally {
          await disconnectRedis();
        }
      },
    });
    process.once("SIGINT", () => shutdown("SIGINT"));
    process.once("SIGTERM", () => shutdown("SIGTERM"));
  } catch (error) {
    console.error("Failed to start the server:", error);
    process.exit(1);
  }
};

start();
