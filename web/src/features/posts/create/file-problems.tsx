import { useT } from '@/shared/lib/i18n/use-t';
import type { Problem } from './draft';

// Why some of the chosen files were not added.
export function FileProblems({ problems, tooMany }: { problems: Problem[]; tooMany?: boolean }) {
  const t = useT();
  if (problems.length === 0 && !tooMany) return null;

  return (
    <div role="alert" className="flex flex-col gap-1 text-sm wrap-anywhere text-danger">
      {problems.map(({ file, reason }, index) => (
        <p key={index}>{t(`create.${reason}`, { file })}</p>
      ))}
      {tooMany && <p>{t('create.tooMany')}</p>}
    </div>
  );
}
