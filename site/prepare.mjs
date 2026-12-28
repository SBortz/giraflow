/** Makes the pages of the site from docs/, which stays as it is, so that it can be read on GitHub too */
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const REPO = 'https://github.com/SBortz/giraflow/blob/main/';
const docs = new URL('../docs/', import.meta.url);
const pages = new URL('pages/', import.meta.url);
rmSync(pages, { recursive: true, force: true });
mkdirSync(pages);
cpSync(new URL('public/', import.meta.url), new URL('public/', pages), { recursive: true });
cpSync(new URL('images/', docs), new URL('images/', pages), { recursive: true });

for (const file of readdirSync(docs)) {
  if (!file.endsWith('.md') || file === 'README.md') continue;
  const text = readFileSync(new URL(file, docs), 'utf-8')
    .replace(/(?<!!)\]\((?!https?:|#|images\/)([^)\s]+)\)/g, (_, link) => (/^[\w-]+\.md(#|$)/.test(link) ? `](/${link.replace('.md', '')})` : `](${new URL(link, `${REPO}docs/`)})`));
  writeFileSync(new URL(file, pages), `---\nsource: docs/${file}\n---\n\n${text}`);
}
cpSync(new URL('index.md', import.meta.url), new URL('index.md', pages));
