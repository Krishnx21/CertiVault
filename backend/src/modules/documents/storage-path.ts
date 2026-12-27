import path from "node:path";
import { ApiError } from "../../utils/ApiError.js";

/** Resolve a stored object key without allowing it to escape the local storage root. */
export function resolveStoragePath(root: string, key: string): string {
  const segments = key.split("/");
  if (!key || key.includes("\\") || key.includes("\0") || path.isAbsolute(key) ||
      path.win32.isAbsolute(key) || segments.some(segment => !segment || segment === "." || segment === "..")) {
    throw new ApiError(400, "INVALID_STORAGE_KEY", "Invalid storage key");
  }
  const resolved = path.resolve(root, ...segments);
  const relative = path.relative(path.resolve(root), resolved);
  if (!relative || relative.startsWith(".." + path.sep) || relative === ".." || path.isAbsolute(relative)) {
    throw new ApiError(400, "INVALID_STORAGE_KEY", "Invalid storage key");
  }
  return resolved;
}
