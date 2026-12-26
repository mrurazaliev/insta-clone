import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ApiError } from '../middlewares/errors.js';
import { logger } from '../middlewares/logger.js';

// The only code that knows about the file storage (ADR-0010).
// The address and the keys come from the AWS_ settings, the package reads them itself.
const storage = new S3Client({ forcePathStyle: true, requestChecksumCalculation: 'WHEN_REQUIRED' });
const Bucket = 'files';

const linkLifetime = 15 * 60; // seconds
// the site waits for an answer for 10 seconds, so we have to give up earlier
const patience = 8_000;

// Returns the key: keep it in the database. A key can also be chosen and written there beforehand.
// A heavy file may take longer than `patience`, if whoever sends it waits that long.
export async function saveFile(body: Buffer, contentType: string, key: string = randomUUID(), wait = patience) {
  const command = new PutObjectCommand({
    Bucket,
    Key: key,
    Body: body,
    ContentType: contentType,
    // as long as a link works
    CacheControl: `private, max-age=${linkLifetime}`,
  });
  await orUnavailable(storage.send(command, { abortSignal: AbortSignal.timeout(wait) }));
  return key;
}

export async function deleteFile(key: string) {
  const command = new DeleteObjectCommand({ Bucket, Key: key });
  await orUnavailable(storage.send(command, { abortSignal: AbortSignal.timeout(patience) }));
}

// Whoever has the link sees the file, so check the access first. The storage is not asked.
export function fileLink(key: string) {
  return getSignedUrl(storage, new GetObjectCommand({ Bucket, Key: key }), { expiresIn: linkLifetime });
}

// An answer has a link to an avatar, never its key (R-054).
export const avatarLink = async (key: string | null) => (key ? fileLink(key) : null);

async function orUnavailable(answer: Promise<unknown>) {
  try {
    await answer;
  } catch (err) {
    // not the whole error: the storage can write our key into it
    const { name, message } = err as Error;
    logger.error(`The file storage failed: ${name}: ${message}`);
    throw new ApiError('service_unavailable');
  }
}
