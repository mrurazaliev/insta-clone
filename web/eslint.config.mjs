import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

// Text is never inserted into the page as ready HTML: it could carry a script.
const noHtml = 'Show text as text: {value}. Ready HTML is not allowed.';

const htmlNames = '/^(dangerouslySetInnerHTML|innerHTML|outerHTML|srcDoc|srcdoc)$/';
const htmlCalls = '/^(insertAdjacentHTML|setHTMLUnsafe|createContextualFragment)$/';

// ".name" is written as el.innerHTML, ".value" as el['innerHTML']
const htmlSelectors = [
  `JSXAttribute[name.name=${htmlNames}]`,
  `Property[key.name=${htmlNames}]`,
  `Property[key.value=${htmlNames}]`,
  `AssignmentExpression[left.property.name=${htmlNames}]`,
  `AssignmentExpression[left.property.value=${htmlNames}]`,
  `CallExpression[callee.property.name=${htmlCalls}]`,
  `CallExpression[callee.property.value=${htmlCalls}]`,
  'CallExpression[callee.object.name="document"][callee.property.name=/^write(ln)?$/]',
  'CallExpression[callee.object.property.name="document"][callee.property.name=/^write(ln)?$/]',
];

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'test-results/**', 'playwright-report/**', 'next-env.d.ts']),
  {
    rules: {
      'no-restricted-syntax': ['error', ...htmlSelectors.map((selector) => ({ selector, message: noHtml }))],
    },
  },
  {
    // every text on the screen comes from the dictionaries (two languages)
    files: ['src/**/*.tsx'],
    rules: {
      'react/jsx-no-literals': ['error', { noStrings: true, ignoreProps: true }],
    },
  },
]);
