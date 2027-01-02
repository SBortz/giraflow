/** A page that is not built yet: the wireframe of the model, filled as Giraflow does it. Without a wireframe, only the values */
import type { Data } from './model';

const styles = import.meta.glob<string>('../../model.giraflow/**/*.css', { query: '?raw', import: 'default', eager: true });
/** The sketched elements are only there in Giraflow. Here they become normal ones */
const plain: Record<string, string> = { 'wired-button': 'button', 'wired-input': 'input', 'wired-textarea': 'textarea', 'wired-checkbox': 'input type="checkbox"', 'wired-toggle': 'input type="checkbox"', 'wired-radio': 'input type="radio"', 'wired-divider': 'hr', 'wired-card': 'div class="card"' };

export function readSketch(text: string) {
  const html = text.replace(/<(\/?)(wired-[\w-]+)/g, (_, end: string, name: string) => { const into = plain[name] ?? 'div'; return `<${end}${end ? into.split(' ')[0] : into}`; }).replace(/<\/input>/g, '');
  const page = new DOMParser().parseFromString(html, 'text/html'), names = [...page.querySelectorAll('link[rel=stylesheet]')].map(link => link.getAttribute('href')!.split('/').pop()!);
  const css = [...names.map(name => Object.entries(styles).find(([path]) => path.endsWith(`/${name}`))?.[1] ?? ''), ...[...page.querySelectorAll('style')].map(style => style.textContent ?? '')].join('\n');
  page.querySelectorAll('script, style, link').forEach(element => element.remove());
  return { html: page.body.innerHTML, css: css.replace(/(^|[},\s])(html|body|:root)(?=[\s{,.:])/g, '$1.page').replace(/wired-button/g, 'button').replace(/wired-input/g, 'input').replace(/wired-card/g, '.card').replace(/wired-[\w-]+/g, '.sketched') };
}

const follow = (path: string, from: any) => path === '.' ? from : path.split('.').reduce((value, key) => value?.[key], from);
const find = (path: string, scopes: unknown[]) => scopes.map(scope => follow(path, scope)).find(value => value !== undefined);
function put(element: Element, value: unknown) {
  if (element instanceof HTMLInputElement && element.type !== 'text') element.toggleAttribute('checked', Boolean(value));
  else if (/^(INPUT|TEXTAREA)$/.test(element.tagName)) element.setAttribute('value', String(value));
  else element.textContent = typeof value === 'object' ? JSON.stringify(value) : String(value);
}
/** Which entry of a list an element is about, so that the right button gets pressed */
export const entries = new WeakMap<Element, unknown>();

export function fillSketch(root: Element, scopes: unknown[]) {
  for (let template = root.querySelector('[data-each]'); template; template = root.querySelector('[data-each]')) {
    const list = find(template.getAttribute('data-each')!, scopes) ?? [];
    template.removeAttribute('data-each');
    for (const entry of Array.isArray(list) ? list : Object.entries(list as object).map(([key, value]) => ({ key, value }))) {
      const copy = template.cloneNode(true) as Element, holder = document.createElement('div');
      entries.set(copy, entry); holder.append(copy); fillSketch(holder, [entry, ...scopes]); template.before(copy);
    }
    template.remove();
  }
  for (const element of root.querySelectorAll('[data-show]')) { put(element, find(element.getAttribute('data-show')!, scopes) ?? ''); element.removeAttribute('data-show'); }
}

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, character => `&#${character.charCodeAt(0)};`);
const show = (value: unknown): string => Array.isArray(value) ? value.length ? `<ul>${value.map(entry => `<li>${show(entry)}</li>`).join('')}</ul>` : 'nothing'
  : value && typeof value === 'object' ? Object.entries(value).map(([key, some]) => `<p><small>${escape(key)}</small> ${show(some)}</p>`).join('') : escape(value ?? '–');
/** For a system, or for somebody whose page nobody has drawn */
export const bare = (name: string, see: Data, command?: string) => `<h1>${escape(name)}</h1>${Object.values(see).map(show).join('')}${command ? `<button data-command="${escape(command)}">${escape(command.replace(/(?<=[a-z])(?=[A-Z])/g, ' '))}</button>` : ''}`;
