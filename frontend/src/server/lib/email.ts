import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { emailFrom, emailProvider } from "../env";

export type OutgoingEmail = {
  to: string;
  subject: string;
  body: string;
  /** Where a reply goes (for example the reseller or supplier who wrote to Gloma Online). */
  replyTo?: string;
};

let cachedTransport: Transporter | null = null;
let cachedTransportKey = "";

function smtpTransport() {
  const host = process.env.SMTP_HOST ?? "";
  const port = Number(process.env.SMTP_PORT || "587");
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
  const user = process.env.SMTP_USER ?? "";
  const pass = process.env.SMTP_PASS ?? "";
  const key = `${host}:${port}:${secure}:${user}:${pass}`;
  if (!cachedTransport || cachedTransportKey !== key) {
    cachedTransport = nodemailer.createTransport({ host, port, secure, auth: { user, pass } });
    cachedTransportKey = key;
  }
  return cachedTransport;
}

export async function sendEmail(m: OutgoingEmail): Promise<void> {
  const provider = emailProvider();
  const from = emailFrom();

  if (provider === "resend") {
    const apiKey = process.env.RESEND_API_KEY || process.env.EMAIL_PROVIDER_API_KEY;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [m.to], subject: m.subject, text: m.body, ...(m.replyTo ? { reply_to: m.replyTo } : {}) }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Resend HTTP ${res.status}: ${detail.slice(0, 300)}`);
    }
    return;
  }

  if (provider === "smtp") {
    await smtpTransport().sendMail({ from, to: m.to, subject: m.subject, text: m.body, ...(m.replyTo ? { replyTo: m.replyTo } : {}) });
  }
}
