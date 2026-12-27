// Runs inside a wireframe. Fills it with the example of the view that the actor sees, and marks what the actor does.
//
//   data-show="next.0.table"   the text, or the value of an input or a checkbox, from the view
//   data-each="next"           once for each entry of a list in the view. Inside, data-show starts at the entry
//   data-input="burgers"       what the actor enters, from the command
//   data-command="PlaceOrder"  what the actor clicks to send this command. In a list, the entry that the command is about
(({ views, command }) => {
  const follow = (path, from) =>
    path === '.' ? from : path.split('.').reduce((value, key) => value?.[key], from);
  const find = (path, scopes) => scopes.map(scope => follow(path, scope)).find(value => value !== undefined);

  /** The sketched elements are only ready a little later, and until then would not notice */
  const set = (element, name, value) => {
    const tag = element.localName;
    if (!tag.includes('-') || customElements.get(tag)) element[name] = value;
    else customElements.whenDefined(tag).then(() => (element[name] = value));
  };
  const put = (element, value) => {
    if (/checkbox|toggle/i.test(element.tagName + (element.type ?? ''))) {
      set(element, 'checked', Boolean(value));
      element.toggleAttribute('checked', Boolean(value));
    } else if (/input|textarea|combo|select/i.test(element.tagName)) {
      set(element, 'value', String(value));
      element.setAttribute('value', value);
    } else {
      element.textContent = typeof value === 'object' ? JSON.stringify(value) : value;
    }
  };
  const fill = (element, attribute, scopes) => {
    const path = element.getAttribute(attribute);
    const value = find(path, scopes);
    if (value !== undefined) return put(element, value ?? '');
    // It may belong to another command that can be sent here
    if (attribute === 'data-input') return;
    // Somebody is to see something that nobody gives them
    element.style.outline = '2px dashed #b3213f';
    element.title = `"${path}" is not in the example of the view`;
  };

  /** Which entry of a list an element shows */
  const entryOf = new Map();

  const showAll = (root, scopes) => {
    // The outer lists first. What is inside of them is filled for each entry
    for (;;) {
      const template = root.querySelector('[data-each]');
      if (!template) break;
      const list = find(template.getAttribute('data-each'), scopes);
      template.removeAttribute('data-each');
      if (list === undefined) {
        template.style.outline = '2px dashed #b3213f';
        continue;
      }
      const entries = Array.isArray(list)
        ? list
        : Object.entries(list ?? {}).map(([key, value]) => ({ key, value }));
      for (const entry of entries) {
        const copy = template.cloneNode(true);
        entryOf.set(copy, entry);
        const holder = document.createElement('div');
        holder.append(copy);
        showAll(holder, [entry, ...scopes]);
        template.before(copy);
      }
      template.remove();
    }
    for (const element of root.querySelectorAll('[data-show]')) {
      fill(element, 'data-show', scopes);
      element.removeAttribute('data-show');
    }
  };
  showAll(document.body, views);
  for (const element of document.querySelectorAll('[data-input]')) {
    if (command) fill(element, 'data-input', [command.example]);
  }

  if (!command) return;
  const valuesIn = value =>
    typeof value === 'object' && value !== null ? Object.values(value).flatMap(valuesIn) : [value];
  const meant = new Set(valuesIn(command.example).filter(value => typeof value === 'string' || typeof value === 'number'));
  const isMeant = candidate => {
    for (let element = candidate; element; element = element.parentElement) {
      if (entryOf.has(element)) return valuesIn(entryOf.get(element)).some(value => meant.has(value));
    }
    return false;
  };
  const candidates = [...document.querySelectorAll(`[data-command="${CSS.escape(command.name)}"]`)];
  const button = candidates.find(isMeant) ?? candidates[0];
  if (!button) return;
  Object.assign(button.style, { outline: '4px solid #2f57c4', outlineOffset: '3px', borderRadius: '4px' });
  button.title = `Sends ${command.name}`;

  addEventListener('message', ({ data, source }) => {
    if (source !== parent || data?.giraflow !== 'press') return;
    button.animate(
      [{ transform: 'none' }, { transform: 'scale(0.88)', outlineWidth: '10px' }, { transform: 'none' }],
      { duration: 500, easing: 'ease-in-out' }
    );
  });

  let isFirst = true;
  const tell = () => {
    let box = button.getBoundingClientRect();
    if (isFirst && box.bottom > innerHeight) {
      scrollTo(0, scrollY + box.top - innerHeight / 2);
      box = button.getBoundingClientRect();
    }
    // From its right side, so that the line does not cover what is written on it
    parent.postMessage({ giraflow: 'button', x: box.right, y: box.top + box.height / 2 }, '*');
  };
  // The sketched elements get their size a little later
  tell();
  addEventListener('load', tell);
  addEventListener('resize', tell);
  setTimeout(tell, 400);
  setTimeout(() => {
    tell();
    isFirst = false;
  }, 1500);
})(__CONTEXT__);
