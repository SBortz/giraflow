/** Makes the pages of the site from docs/, which stays as it is, so that it can be read on GitHub too */
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const REPO = 'https://github.com/SBortz/giraflow/blob/main/';
const docs = new URL('../docs/', import.meta.url);
const pages = new URL('pages/', import.meta.url);
rmSync(pages, { recursive: true, force: true });
mkdirSync(pages);
cpSync(new URL('public/', import.meta.url), new URL('public/', pages), { recursive: true });
cpSync(new URL('images/', docs), new URL('images/', pages), { recursive: true });

/** What looks like a link in code is none: `commands[name](data)` */
const outsideCode = (text, change) =>
  text.split(/(^```[\s\S]*?^```|`[^`\n]+`)/m).map((part, i) => (i % 2 ? part : change(part))).join('');

for (const file of readdirSync(docs)) {
  if (!file.endsWith('.md') || file === 'README.md') continue;
  const text = outsideCode(readFileSync(new URL(file, docs), 'utf-8'), part =>
    part.replace(/(?<!!)\]\((?!https?:|#|images\/)([^)\s]+)\)/g, (_, link) => (/^[\w-]+\.md(#|$)/.test(link) ? `](/${link.replace('.md', '')})` : `](${new URL(link, `${REPO}docs/`)})`))
  );
  writeFileSync(new URL(file, pages), `---\nsource: docs/${file}\n---\n\n${text}`);
}
cpSync(new URL('index.md', import.meta.url), new URL('index.md', pages));
