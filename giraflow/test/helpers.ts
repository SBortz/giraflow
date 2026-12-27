import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

export const order = {
  name: 'Order',
  timeline: [
    { type: 'event', name: 'OrderPlaced', tick: 10 },
    { type: 'state', name: 'Orders', tick: 20, sourcedFrom: ['OrderPlaced'] },
    { type: 'actor', name: 'Worker', tick: 30, readsView: 'Orders', sendsCommand: 'ShipOrder' },
    { type: 'command', name: 'ShipOrder', tick: 40 },
  ],
};
export const text = (model: unknown) => JSON.stringify(model, null, 2) + '\n';

/** A folder with these files. Names may contain folders */
export function folderWith(files: Record<string, string>): string {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'giraflow-test-'));
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    fs.writeFileSync(path.join(folder, name), content);
  }
  return folder;
}

/** The way most editors and Git save: a new file takes the place of the old one */
export function replaceFile(file: string, content: string): void {
  fs.writeFileSync(`${file}.new`, content);
  fs.renameSync(`${file}.new`, file);
}
