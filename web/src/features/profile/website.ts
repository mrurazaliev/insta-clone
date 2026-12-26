// The same rule as on the server, in backend/src/validation/website.ts.
export const withScheme = (text: string) => (text === '' || /^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);

export function isWebsite(address: string) {
  if (address === '') return true;
  if (address.length > 200 || /\s/.test(address) || !URL.canParse(address)) return false;
  const url = new URL(address);
  return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') && !url.username && !url.password;
}

// what is written on the link
export const shortAddress = (address: string) => address.replace(/^https?:\/\//i, '').replace(/\/$/, '');
