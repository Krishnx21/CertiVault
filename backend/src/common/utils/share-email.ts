import nodemailer from "nodemailer";
import { Resend } from "resend";
import { env } from "../../config/env.js";

export interface ShareEmail {
  email: string;
  ownerName: string;
  documentTitle: string;
  shareUrl: string;
  hasPassword: boolean;
  message?: string;
}

export const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character] ?? character);

const useResend = (): boolean => env.EMAIL_PROVIDER === "resend" ||
  (env.EMAIL_PROVIDER === "auto" && Boolean(env.RESEND_API_KEY && env.EMAIL_FROM));

export const isShareEmailConfigured = (): boolean => useResend()
  ? Boolean(env.RESEND_API_KEY && env.EMAIL_FROM)
  : Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

export async function sendShareEmail(data: ShareEmail): Promise<void> {
  const subject = "A document was shared with you on CertiVault";
  const text = `${data.ownerName} shared "${data.documentTitle}" with you.\n${data.shareUrl}\n${data.hasPassword ? "Ask the owner for the password." : ""}\n${data.message ?? ""}`;
  const html = `<h2>Document shared with you</h2><p>${escapeHtml(data.ownerName)} shared <strong>${escapeHtml(data.documentTitle)}</strong> with you.</p>
<p><a href="${escapeHtml(data.shareUrl)}">View document</a></p>
${data.hasPassword ? "<p>Ask the owner for the password.</p>" : ""}
${data.message ? `<p>${escapeHtml(data.message)}</p>` : ""}`;

  await deliverEmail({ to: data.email, subject, text, html });
}

export async function deliverEmail(message: { to: string; subject: string; text?: string; html: string }): Promise<void> {
  if (useResend()) {
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) throw new Error("Resend is not configured");
    const result = await new Resend(env.RESEND_API_KEY).emails.send({
      from: env.EMAIL_FROM, ...message,
    });
    if (result.error) throw new Error("Email provider rejected the message");
    return;
  }
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    throw new Error("Email provider is not configured");
  }
  const port = Number(env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST, port, secure: port === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  try {
    await transport.sendMail({ from: env.EMAIL_FROM || env.SMTP_USER, ...message });
  } finally {
    transport.close();
  }
}
