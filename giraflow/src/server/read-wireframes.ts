import * as fs from 'node:fs';
import * as path from 'node:path';
import { isHtml, wireframeNames } from '../shared/check-wireframes.js';

/** For checkWireframes(). @param folder hotel.giraflow for hotel.giraflow.json */
export function readWireframes(folder: string, json: unknown): Map<string, string | null> {
  const files = new Map<string, string | null>();
  for (const name of wireframeNames(json)) {
    const file = path.resolve(folder, name);
    // Outside of the folder nothing is shown, so there is nothing to look at
    const isInside = file.startsWith(path.resolve(folder) + path.sep);
    try {
      files.set(name, !isInside ? null : isHtml(name) ? fs.readFileSync(file, 'utf-8') : fs.existsSync(file) ? '' : null);
    } catch {
      files.set(name, null);
    }
  }
  return files;
}
