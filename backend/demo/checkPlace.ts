const thisComputer = ['localhost', '127.0.0.1', '[::1]'];
// the storage of the project insta-clone-dev; it is no secret, every link to a photo shows it
const devStorage = 'br-gentle-hall-bhs7f8s0.storage.c-10.eu-central-1.aws.neon.tech';

// Demo data never gets to the published site. The reasons do not repeat the settings: there are passwords in them.
export function checkPlace(env: NodeJS.ProcessEnv) {
  if (env.NODE_ENV === 'production') throw new Error('This is the published server. Demo data is only for your own computer.');

  const database = parse(env.DATABASE_URL);
  // `?host=` would lead to another computer
  if (!database || !thisComputer.includes(database.hostname) || database.searchParams.has('host')) {
    throw new Error('DATABASE_URL must be a database on this computer (localhost).');
  }

  const storage = parse(env.AWS_ENDPOINT_URL_S3)?.hostname ?? '';
  if (![...thisComputer, devStorage].includes(storage)) {
    throw new Error('AWS_ENDPOINT_URL_S3 must be the storage of insta-clone-dev (see README.md).');
  }
}

const parse = (address = '') => (URL.canParse(address) ? new URL(address) : undefined);
