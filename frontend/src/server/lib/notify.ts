/** Emails that tell Gloma Online's team something is waiting for them. They go to the support inbox (SUPPORT_EMAIL). */
import type { Db } from "../db/open";
import { queueEmail } from "../auth/service";
import { appUrl, supportEmail } from "../env";

export async function notifyStaff(db: Db, m: { subject: string; lines: (string | null | false | undefined)[]; path: string; template: string }) {
  const to = supportEmail();
  if (!to) return;
  await queueEmail(db, { to, template: m.template, subject: m.subject, body: `${m.lines.filter(Boolean).join("\n")}\n\nCheck it here (opening this link does not approve anything):\n${appUrl()}${m.path}\n\nGloma Online` });
}
