import { deliverEmail, escapeHtml, isShareEmailConfigured } from "./share-email.js";

export async function sendVaultInviteEmail(data: {
  email: string; recipientName: string; ownerName: string; role: string; inviteUrl: string;
}): Promise<void> {
  if (!isShareEmailConfigured()) throw new Error("Email provider is not configured");
  await deliverEmail({
    to: data.email,
    subject: "You have been invited to a CertiVault workspace",
    text: `${data.ownerName} invited you as a ${data.role}. Open ${data.inviteUrl} to respond.`,
    html: `<h2>Vault invitation</h2><p>${escapeHtml(data.ownerName)} invited you as a ${escapeHtml(data.role)}.</p><p><a href="${escapeHtml(data.inviteUrl)}">Review invitation</a></p><p>Sign in with the email address that received this invitation.</p>`,
  });
}
