import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

// SQL must never be glued together with data (ADR-0003).
const safeSql = 'Use a tagged template: prisma.$queryRaw`... ${value}`';

const sqlSelectors = [
  // $queryRawUnsafe and $executeRawUnsafe
  'MemberExpression[property.name=/^\\$(query|execute)RawUnsafe$/]',
  'MemberExpression[property.value=/^\\$(query|execute)RawUnsafe$/]',
  // $queryRaw(text) instead of $queryRaw`...`
  'CallExpression[callee.property.name=/^\\$(query|execute)Raw$/]',
  // ready pieces of SQL: Prisma.raw, Prisma.sql([text]), new Prisma.Sql
  'MemberExpression[object.name="Prisma"][property.name=/^(raw|Sql)$/]',
  'MemberExpression[object.name="Prisma"][property.value=/^(raw|sql|Sql)$/]',
  'CallExpression[callee.object.name="Prisma"][callee.property.name="sql"]',
  // another name for Prisma would hide them
  'ImportSpecifier[imported.name="Prisma"][local.name!="Prisma"]',
  'VariableDeclarator[init.name="Prisma"]',
];

export default defineConfig(
  globalIgnores(['dist/**', 'src/generated/**']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      'no-restricted-syntax': ['error', ...sqlSelectors.map((selector) => ({ selector, message: safeSql }))],
    },
  },
);
