import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();
const rules = ['no-restricted-syntax', 'react/no-danger'];

async function errorLines(code: string) {
  const [result] = await eslint.lintText(code, { filePath: 'src/sample.tsx' });
  return result?.messages.filter((m) => rules.includes(m.ruleId ?? '')).map((m) => m.line) ?? [];
}

const start = 'declare const text: string, el: HTMLElement;\n';

describe('[001-AC36] text inserted as ready HTML fails the project check', () => {
  it.each([
    ['dangerouslySetInnerHTML', 'export const A = () => <div dangerouslySetInnerHTML={{ __html: text }} />;'],
    ['the same on a component', 'export const A = (p: { C: React.FC<object> }) => <p.C dangerouslySetInnerHTML={{ __html: text }} />;'],
    ['the same inside a spread', 'export const props = { dangerouslySetInnerHTML: { __html: text } };'],
    ['the same with a quoted key', "export const props = { 'dangerouslySetInnerHTML': { __html: text } };"],
    ['srcDoc of a frame', 'export const A = () => <iframe title="a" srcDoc={text} />;'],
    ['innerHTML', 'el.innerHTML = text;'],
    ['innerHTML by name', "el['innerHTML'] = text;"],
    ['innerHTML through Object.assign', 'Object.assign(el, { innerHTML: text });'],
    ['outerHTML', 'el.outerHTML += text;'],
    ['insertAdjacentHTML', "el.insertAdjacentHTML('beforeend', text);"],
    ['document.write', 'document.write(text);'],
    ['window.document.write', 'window.document.write(text);'],
    ['setHTMLUnsafe', 'el.setHTMLUnsafe(text);'],
    ['createContextualFragment', 'document.createRange().createContextualFragment(text);'],
  ])('%s is reported with its line', async (_name, code) => {
    expect(await errorLines(start + code)).toContain(2);
  });

  it('accepts text shown as text', async () => {
    expect(await errorLines(start + 'export const A = () => <div>{text}</div>;')).toEqual([]);
  });
});
