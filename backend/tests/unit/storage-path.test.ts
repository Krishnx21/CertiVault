import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { resolveStoragePath } from "../../src/modules/documents/storage-path.js";

test("local storage keys stay inside the storage root", () => {
  const root = path.resolve("test-storage");
  assert.equal(resolveStoragePath(root, "documents/file.pdf"), path.join(root, "documents", "file.pdf"));
  for (const key of ["", "../secret", "documents/../../secret", "/etc/passwd", "C:\\secret", "documents\\file", "documents/./file", "documents//file"]) {
    assert.throws(() => resolveStoragePath(root, key));
  }
});
