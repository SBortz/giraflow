/** A model to begin with, for the server and for a folder that the browser has opened */

export const EXTENSION = '.giraflow.json';

/** "Online Shop" → online-shop.giraflow.json. Null if nothing would be left of it */
export function fileNameFor(title: string): string | null {
  const name = title
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/[\s-]+/g, '-')
    .replace(/^-|-$/g, '');
  return name ? name + EXTENSION : null;
}

export const NO_NAME = 'The name needs at least one letter or digit';

export const newModel = (name: string) => ({
  $schema: 'https://www.giraflow.dev/giraflow.schema.json',
  name,
  description: '',
  version: '1.0.0',
  timeline: [
    { type: 'state', name: 'InitialState', tick: 10, sourcedFrom: ['SomethingHappened'], example: {} },
    { type: 'actor', name: 'User', tick: 20, readsView: 'InitialState', sendsCommand: 'DoSomething' },
    { type: 'command', name: 'DoSomething', tick: 30, example: { data: 'example' } },
    {
      type: 'event',
      name: 'SomethingHappened',
      tick: 40,
      producedBy: 'DoSomething-30',
      example: { result: 'success' },
    },
  ],
  specifications: [],
});
