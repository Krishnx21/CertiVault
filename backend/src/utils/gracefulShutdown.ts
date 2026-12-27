import http from "http";

interface ShutdownOptions {
  logger?: {
    log?: (...args: any[]) => void;
    error?: (...args: any[]) => void;
  };
  processRef?: typeof process;
  afterClose?: () => Promise<void>;
}

export const createShutdownHandler = (server: http.Server, options: ShutdownOptions = {}) => {
  const { logger = console, processRef = process, afterClose } = options;
  let isShuttingDown = false;

  return (signal: string) => {
    if (isShuttingDown) {
      if (logger && typeof logger.log === "function") {
        logger.log(`Shutdown already in progress; ignoring ${signal}`);
      }
      return;
    }
    isShuttingDown = true;
    if (logger && typeof logger.log === "function") {
      logger.log(`${signal} received; shutting down`);
    }

    server.close(async (error) => {
      if (error) {
        if (logger && typeof logger.error === "function") {
          logger.error("Failed to close the HTTP server", error);
        }
        processRef.exitCode = 1;
      }
      try {
        await afterClose?.();
      } catch (cleanupError) {
        logger.error?.("Failed to release server resources", cleanupError);
        processRef.exitCode = 1;
      }
    });
  };
};
