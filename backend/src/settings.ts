// What the published server cannot work without (R-057). On a developer's computer most of it is not needed.
const required = [
  'DATABASE_URL',
  'SITE_KEY',
  'TRUST_PROXY',
  'AWS_ENDPOINT_URL_S3',
  'AWS_REGION',
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
];

export function missingSettings() {
  if (process.env.NODE_ENV !== 'production') return [];
  return required.filter((name) => !process.env[name]?.trim());
}
