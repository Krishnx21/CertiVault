import { env, isDevelopment } from "./env.js";

export const allowedBrowserOrigins = new Set([
  env.FRONTEND_ORIGIN,
  ...(isDevelopment
    ? ["localhost", "127.0.0.1"].flatMap((host) =>
        [3000, 5173, 5174, 5175].map((port) => `http://${host}:${port}`)
      )
    : []),
]);
