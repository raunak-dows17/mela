import { Resend } from "resend";
import QRCode from "qrcode";
import { env } from "../env.js";

type ConfirmationEmail = {
  to: string;
  name: string;
  eventName: string;
  eventDate: string;
  venue: string;
  category: string;
  code: string;
  confirmationUrl: string;
};

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

export async function sendConfirmationEmail(input: ConfirmationEmail) {
  const qr = await QRCode.toDataURL(input.code, { margin: 1, width: 240 });

  const html = `
  <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#14161A">
    <p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#6B6459;margin:0 0 8px">Registration confirmed</p>
    <h1 style="font-size:26px;margin:0 0 16px">${input.eventName}</h1>
    <p style="margin:0 0 8px">Hi ${input.name}, you're in. Keep this email handy at the venue.</p>
    <table style="margin:20px 0;border-collapse:collapse;font-size:14px">
      <tr><td style="padding:4px 16px 4px 0;color:#6B6459">Date</td><td>${input.eventDate}</td></tr>
      <tr><td style="padding:4px 16px 4px 0;color:#6B6459">Venue</td><td>${input.venue}</td></tr>
      <tr><td style="padding:4px 16px 4px 0;color:#6B6459">Ticket</td><td>${input.category}</td></tr>
      <tr><td style="padding:4px 16px 4px 0;color:#6B6459">Pass ID</td><td><strong>${input.code}</strong></td></tr>
    </table>
    <img src="${qr}" alt="Ticket QR code" width="180" height="180" style="display:block;margin:0 0 20px" />
    <a href="${input.confirmationUrl}" style="display:inline-block;background:#E4572E;color:#fff;text-decoration:none;padding:12px 20px;border-radius:6px;font-size:14px">View your pass</a>
    <p style="margin:24px 0 0;font-size:12px;color:#6B6459">If you didn't register for this event, you can ignore this email.</p>
  </div>`;

  if (!resend) {
    console.log(`[mail] (dev) confirmation for ${input.to} - ${input.code}`);
    return;
  }

  const result = await resend.emails.send({
    from: env.MAIL_FROM,
    to: input.to,
    subject: `You're registered for ${input.eventName}`,
    html,
  });

  if (result.error) {
    throw new Error(result.error.message);
  }
}
