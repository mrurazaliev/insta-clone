import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

async function lintErrors(code: string) {
  const [result] = await eslint.lintText(code, { filePath: 'src/sample.ts' });
  return result?.messages.filter((m) => m.ruleId === 'no-restricted-syntax') ?? [];
}

const start = 'declare const prisma: any, Prisma: any, id: string;\n';

describe('[001-AC37] query text glued with data fails the project check', () => {
  it.each([
    ['unsafe query with +', "prisma.$queryRawUnsafe('SELECT * FROM u WHERE id = ' + id);"],
    ['unsafe execute with ${}', 'prisma.$executeRawUnsafe(`DELETE FROM u WHERE id = ${id}`);'],
    ['unsafe method by name', "prisma['$queryRawUnsafe'](id);"],
    ['Prisma.raw', 'prisma.$queryRaw`SELECT * FROM u WHERE id = ${Prisma.raw(id)}`;'],
    ['Prisma.raw by name', "prisma.$queryRaw`SELECT * FROM u WHERE id = ${Prisma['raw'](id)}`;"],
    ['Prisma.sql called with a ready string', "prisma.$queryRaw`${Prisma.sql(['SELECT * FROM u WHERE id = ' + id])}`;"],
    ['new Prisma.Sql', "new Prisma.Sql(['SELECT * FROM u WHERE id = ' + id], []);"],
    ['Prisma under another name', "import { Prisma as P } from './generated/prisma/client.js';"],
    ['raw taken out of Prisma', 'const { raw } = Prisma;'],
    ['ready string', 'prisma.$queryRaw(id);'],
    ['ready string in execute', "prisma.$executeRaw('DELETE FROM u WHERE id = ' + id);"],
  ])('%s is reported with its line', async (_name, code) => {
    const errors = await lintErrors(start + code);

    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]?.line).toBe(2);
  });

  it('accepts a tagged template, where the value travels separately', async () => {
    const code = 'prisma.$queryRaw`SELECT * FROM u WHERE id = ${id}`;';
    const part = 'Prisma.sql`id = ${id}`;';

    expect(await lintErrors(start + code)).toEqual([]);
    expect(await lintErrors(start + part)).toEqual([]);
  });
});
