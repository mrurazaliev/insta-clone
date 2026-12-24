// What the published server cannot work without (R-057). On a developer's computer most of it is not needed.
const required = [
  'DATABASE_URL',
  'SITE_KEY',
  'TRUST_PROXY',
  'AWS_ENDPOINT_URL_S3',
  'AWS_REGION',
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
  // 003-AC6, 003-AC7: a setting that Render does not have, on purpose. Removed with the next push.
  'MISSING_ON_PURPOSE',
];

export function missingSettings() {
  if (process.env.NODE_ENV !== 'production') return [];
  return required.filter((name) => !process.env[name]?.trim());
}
