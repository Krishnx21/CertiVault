import test from "node:test";
import assert from "node:assert/strict";
import { permitsDocument, documentScopeFilter, type VaultGrant } from "../../src/modules/vault/vault.access.js";

test("selected grants only permit explicitly selected documents", () => {
  const grant = { documentScope: "selected", documentIds: ["abc"] } as unknown as VaultGrant;
  assert.equal(permitsDocument(grant, "abc"), true);
  assert.equal(permitsDocument(grant, "def"), false);
  assert.deepEqual(documentScopeFilter(grant), { _id: { $in: ["abc"] } });
});

test("all and legacy grants remain compatible", () => {
  const grant = { documentScope: "all", documentIds: [] } as unknown as VaultGrant;
  assert.equal(permitsDocument(grant, "any"), true);
  assert.deepEqual(documentScopeFilter(grant), {});
  assert.equal(permitsDocument({} as VaultGrant, "any"), true);
});
