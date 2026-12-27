import { lockAccount } from '../lib/lockAccount.js';
import { ApiError } from '../middlewares/errors.js';
import type { NewProblem } from '../validation/problem.schema.js';

const problemsPerHour = 10;
const hour = 60 * 60_000;

// The same `requestId` again saves nothing new: the site repeats a request when the answer was lost.
export function saveProblem(accountId: string, { requestId, text }: NewProblem) {
  return lockAccount(accountId, async (tx) => {
    const earlier = await tx.problemReport.findUnique({ where: { accountId_requestId: { accountId, requestId } } });
    if (earlier) return;

    const lately = await tx.problemReport.count({ where: { accountId, createdAt: { gt: new Date(Date.now() - hour) } } });
    if (lately >= problemsPerHour) throw new ApiError('too_many_requests');
    await tx.problemReport.create({ data: { accountId, requestId, text } });
  });
}
