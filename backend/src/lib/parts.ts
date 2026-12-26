import type { Place } from '../validation/place.js';

// Lists from the newest to the oldest. The next part starts after the last row that was shown,
// so rows that appear or disappear meanwhile change nothing in it.
export const olderThan = (after: Place) =>
  after ? { OR: [{ createdAt: { lt: after.createdAt } }, { createdAt: after.createdAt, id: { lt: after.id } }] } : {};

// The same for lists from the oldest to the newest.
export const newerThan = (after: Place) =>
  after ? { OR: [{ createdAt: { gt: after.createdAt } }, { createdAt: after.createdAt, id: { gt: after.id } }] } : {};

export const placeOf = (createdAt: Date, id: string) => `${createdAt.toISOString()}_${id}`;

// `found` has one row more than a part: it shows whether there is a next one.
export function toPart<Row extends { createdAt: Date }>(found: Row[], size: number, idOf: (row: Row) => string) {
  const shown = found.slice(0, size);
  const last = shown.at(-1);
  return { shown, next: last && found.length > size ? placeOf(last.createdAt, idOf(last)) : null };
}
