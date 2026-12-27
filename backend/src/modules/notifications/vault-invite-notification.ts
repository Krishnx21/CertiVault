import { Notification } from "./notification.model.js";
import { VaultMember } from "../vault/vaultMember.model.js";

export async function ensureVaultInviteNotification(userId: string, member: { _id: { toString(): string } }, ownerName: string) {
  try {
    return await Notification.findOneAndUpdate(
    { userId, type: "document_shared", "data.memberId": member._id.toString() },
    { $setOnInsert: {
      userId, type: "document_shared", title: "Vault invitation",
      message: `${ownerName} invited you to their vault.`,
      data: { memberId: member._id.toString(), actionUrl: "/vault/shared" },
    } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    return Notification.findOne({ userId, type: "document_shared", "data.memberId": member._id.toString() });
  }
}

// Also deliver invitations sent before the recipient registered.
export async function syncPendingVaultInvites(userId: string, email: string) {
  const invites = await VaultMember.find({
    memberEmail: email.toLowerCase(), status: "pending", inviteExpiresAt: { $gt: new Date() },
  }).populate<{ vaultOwnerId: { name: string } }>("vaultOwnerId", "name");
  await Promise.all(invites.map(invite =>
    ensureVaultInviteNotification(userId, invite, invite.vaultOwnerId?.name ?? "A vault owner")
  ));
}
