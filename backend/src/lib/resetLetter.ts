import type { Locale } from '../generated/prisma/client.js';

// The letter with the link to a new password. The link ends its line, so no mark after it gets into the address.
const letters: Record<Locale, (link: string, minutes: number) => { subject: string; text: string }> = {
  en: (link, minutes) => ({
    subject: 'Insta Clone: new password',
    text: `Hello!

Somebody asked for a new password for your Insta Clone account. To set it, open this link:

${link}

It works once, for ${minutes} minutes.

If this was not you, do nothing: your password stays the same.

Insta Clone`,
  }),
  ru: (link, minutes) => ({
    subject: 'Insta Clone: новый пароль',
    text: `Здравствуйте!

Кто-то попросил новый пароль для вашего аккаунта в Insta Clone. Чтобы задать его, откройте ссылку:

${link}

Она сработает один раз, в течение ${minutes} минут.

Если это не вы, ничего не делайте: пароль останется прежним.

Insta Clone`,
  }),
};

export const resetLetter = (locale: Locale, link: string, minutes: number) => letters[locale](link, minutes);
