import { useT } from '@/shared/lib/i18n/use-t';
import type { Draft, Problem } from './draft';

// Why some of the chosen files were not added.
export function FileProblems({ problems, tooMany, tooManyVideos }: { problems: Problem[] } & Partial<Draft>) {
  const t = useT();
  if (problems.length === 0 && !tooMany && !tooManyVideos) return null;

  return (
    <div role="alert" className="flex flex-col gap-1 text-sm wrap-anywhere text-danger">
      {problems.map(({ file, reason }, index) => (
        <p key={index}>{t(reason === 'noVideo' ? 'create.noVideo' : `newStory.${reason}`, { file })}</p>
      ))}
      {tooMany && <p>{t('create.tooMany')}</p>}
      {tooManyVideos && <p>{t('create.tooManyVideos')}</p>}
    </div>
  );
}
