import { VaultMember, type IVaultMember } from "./vaultMember.model.js";

export type DocumentScope = "all" | "selected";
export type VaultGrant = Pick<IVaultMember, "documentScope" | "documentIds">;

// Existing memberships without a scope retain their original access.
export function permitsDocument(grant: VaultGrant, id: string): boolean {
  return grant.documentScope !== "selected" ||
    (grant.documentIds ?? []).some(value => value.toString() === id);
}

export function documentScopeFilter(grant: VaultGrant): Record<string, unknown> {
  return grant.documentScope === "selected" ? { _id: { $in: grant.documentIds ?? [] } } : {};
}

export async function getActiveGrant(ownerId: string, memberId: string) {
  return VaultMember.findOne({ vaultOwnerId: ownerId, memberUserId: memberId, status: "active" });
}
