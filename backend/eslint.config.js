import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

// SQL must never be glued together with data (ADR-0003).
const safeSql = 'Use a tagged template: prisma.$queryRaw`... ${value}`';

export default defineConfig(
  globalIgnores(['dist/**', 'src/generated/**']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'MemberExpression[property.name=/^\\$(query|execute)RawUnsafe$/]',
          message: safeSql,
        },
        {
          selector: 'MemberExpression[property.value=/^\\$(query|execute)RawUnsafe$/]',
          message: safeSql,
        },
        {
          selector: 'MemberExpression[object.name="Prisma"][property.name="raw"]',
          message: safeSql,
        },
        {
          selector: 'CallExpression[callee.property.name=/^\\$(query|execute)Raw$/]',
          message: safeSql,
        },
      ],
    },
  },
);
