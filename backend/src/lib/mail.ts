import { logger } from '../middlewares/logger.js';

type Letter = { to: string; subject: string; text: string };

const setting = (name: string) => process.env[name]?.trim() ?? '';

// Without these three the site works, only letters are off (ADR-0020).
export const isMailOn = () => ['BREVO_API_KEY', 'MAIL_FROM', 'SITE_URL'].every(setting);

// A page of the site for a letter. The address is never taken from a request: anybody can write one there.
export const siteLink = (path: string) => new URL(path, setting('SITE_URL')).href;

// Sends a letter over HTTPS: a free server of Render has no way out for ordinary mail (ADR-0020).
// Plain text only. The log gets the code of a failure, never the address or the text.
export async function sendMail({ to, subject, text }: Letter) {
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': setting('BREVO_API_KEY'), 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'Insta Clone', email: setting('MAIL_FROM') },
        to: [{ email: to }],
        subject,
        textContent: text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) logger.error(`The mail service refused a letter: ${res.status}`);
  } catch (err) {
    logger.error(`The mail service did not answer: ${(err as Error).name}`);
  }
}
