import { z } from 'zod';

// The address of a person's website, '' for none. Others open it, so nothing but http and https is let in (035-AC16).
// The site has the same rule in web/src/features/profile/website.ts.
export const websiteSchema = z
  .string()
  .trim()
  .transform((text) => (text === '' || /^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`))
  .refine((address) => address === '' || (address.length <= 200 && isWebsite(address)));

function isWebsite(address: string) {
  if (/[\s\0]/.test(address)) return false;
  const url = URL.parse(address);
  return !!url && ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') && !url.username && !url.password;
}
