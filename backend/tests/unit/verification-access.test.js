import test from "node:test";
import assert from "node:assert/strict";
import { DocumentModel } from "../../src/modules/documents/document.model.js";
import { VaultMember } from "../../src/modules/vault/vaultMember.model.js";
import { requireVerificationAccess } from "../../src/modules/verifications/verification.access.js";

test("verification access is restricted to owners and active read-only members", async t => {
  const id = "0123456789abcdef01234567";
  t.mock.method(DocumentModel, "findById", () => ({
    select: () => ({ lean: async () => ({ owner: "owner" }) }),
  }));
  const membership = t.mock.method(VaultMember, "findOne", async () => ({ documentScope: "all", documentIds: [] }));
  async function check(userId, shared) {
    const res = { locals: {} };
    let result;
    await requireVerificationAccess(shared)(
      { params: { documentId: id }, user: userId ? { userId } : undefined },
      res,
      error => { result = error || true; }
    );
    return { result, locals: res.locals };
  }
  assert.equal((await check("owner", false)).result, true);
  const reader = await check("member", true);
  assert.equal(reader.result, true);
  assert.equal(reader.locals.sharedVerification, true);
  assert.equal((await check("member", false)).result.statusCode, 404);
  membership.mock.mockImplementation(async () => ({ documentScope: "selected", documentIds: [] }));
  assert.equal((await check("member", true)).result.statusCode, 404);
  membership.mock.mockImplementation(async () => ({ documentScope: "selected", documentIds: [id] }));
  assert.equal((await check("member", true)).result, true);
  membership.mock.mockImplementation(async () => null);
  assert.equal((await check("stranger", true)).result.statusCode, 404);
  assert.equal((await check(null, true)).result.statusCode, 401);
});
