/**
 * The folder with the models: which one is open, what is in it, and what happens to it on the disk
 *
 * The text of the file is what counts. It goes to the browser and back as it is, so that saving changes nothing that
 * nobody has changed. Each state of a file has a version. Whoever saves says which version the change is based on, so
 * nobody overwrites what they have not seen.
 */

import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { EXTENSION, fileNameFor, newModel, NO_NAME } from '../shared/new-model.js';
import { createSchemaCheck } from '../shared/check-schema.js';
import { FEEDBACK_FILE, feedbackFor } from '../shared/feedback.js';
import { readModel } from '../shared/read-model.js';
import { buildSliceViewModel, exportSlicesToJson } from '../shared/slice-builder.js';
import type { GiraflowModel } from '../shared/types.js';
import { getBundledSchemaPath } from './cli/validation.js';
import { readWireframes } from './read-wireframes.js';

const DEBOUNCE_MS = 100;
/** What we write ourselves into the folder of a model */
const OUR_FILES = new Set(['slices.json', FEEDBACK_FILE]);
/** File systems in the network do not report changes, so we also look from time to time */
const LOOK_AGAIN_MS = 2000;

export interface OpenFile {
  watchedFile: string;
  /** As it is in the file, without a byte order mark and with \n as line ends */
  raw: string;
  version: string;
  model: GiraflowModel | null;
  error: string | null;
}

export type SaveResult =
  | { saved: true; version: string }
  | { saved: false; conflict: { raw: string; version: string } };

type Listener = (change: 'model' | 'wireframe', wireframes: string[]) => void;

export class WorkspaceError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
  }
}

const versionOf = (content: Buffer) => createHash('sha1').update(content).digest('hex');
const toText = (content: Buffer) =>
  content
    .toString('utf-8')
    .replace(/^﻿/, '')
    .replace(/\r\n/g, '\n');

export class Workspace {
  private current: OpenFile | null = null;
  private filePath: string | null = null;
  private watchers: fs.FSWatcher[] = [];
  private lookAgain: NodeJS.Timeout | undefined;
  private debounce: NodeJS.Timeout | undefined;
  private readonly listeners = new Set<Listener>();
  private checkSchema: ReturnType<typeof createSchemaCheck> | undefined;

  /** @param folder Models in it can be chosen and created in the browser */
  constructor(readonly folder: string) {}

  get file(): OpenFile | null {
    return this.current;
  }

  /** hotel.giraflow.json → hotel.giraflow, with wireframes and slices.json */
  get assetFolder(): string | null {
    return this.filePath && /\.json$/i.test(this.filePath)
      ? this.filePath.replace(/\.json$/i, '')
      : null;
  }

  get modelFolder(): string | null {
    return this.filePath && path.dirname(this.filePath);
  }

  availableFiles(): string[] {
    return fs
      .readdirSync(this.folder)
      .filter(name => name.endsWith(EXTENSION))
      .sort();
  }

  /** @param listener Gets the names of the wireframes that have changed */
  onChange(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** For the file from the command line, which may be anywhere */
  open(filePath: string): void {
    this.filePath = path.resolve(filePath);
    this.current = null;
    this.load();
    this.watch();
  }

  /** For the browser: only models in the folder, by their name */
  select(name: string): void {
    this.open(this.pathOf(name));
    this.tell('model');
  }

  save(name: string, raw: string, basedOn: string | null): SaveResult {
    const file = this.pathOf(name);
    const { error } = this.parse(raw);
    if (error) throw new WorkspaceError(error);

    const before = fs.existsSync(file) ? fs.readFileSync(file) : null;
    if (before && versionOf(before) !== basedOn) {
      return { saved: false, conflict: { raw: toText(before), version: versionOf(before) } };
    }
    const head = before?.toString('utf-8') ?? '';
    const content = Buffer.from(
      (head.startsWith('﻿') ? '﻿' : '') +
        (head.includes('\r\n') ? raw.replace(/\r?\n/g, '\r\n') : raw)
    );
    fs.writeFileSync(file, content);
    if (file === this.filePath) this.load();
    this.tell('model');
    return { saved: true, version: versionOf(content) };
  }

  create(title: string): string {
    const fileName = fileNameFor(title);
    if (!fileName) throw new WorkspaceError(NO_NAME);
    try {
      // Fails if somebody else was faster
      fs.writeFileSync(
        path.join(this.folder, fileName),
        JSON.stringify(newModel(title), null, 2) + '\n',
        { flag: 'wx' }
      );
    } catch (error: any) {
      if (error.code === 'EEXIST') throw new WorkspaceError(`${fileName} already exists`, 409);
      throw error;
    }
    return fileName;
  }

  /** @param isNew The browser believes that there is no such file yet. Then an existing one must not be overwritten */
  saveWireframe(name: string, content: string, isNew: boolean): void {
    const file = this.assetPath(name);
    if (!file || !name.endsWith('.html')) throw new WorkspaceError('Invalid filename');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    try {
      fs.writeFileSync(file, content, { flag: isNew ? 'wx' : 'w' });
    } catch (error: any) {
      if (error.code === 'EEXIST') {
        throw new WorkspaceError(`${name} exists already. Reload to see it`, 409);
      }
      throw error;
    }
    this.watch();
    this.writeFeedback();
    this.tell('wireframe', [name]);
  }

  /** null if it would be outside of the folder */
  assetPath(name: string): string | null {
    return this.assetFolder && inside(this.assetFolder, name);
  }

  /** Only files the model refers to: the folder may contain more than the model wants to show */
  attachmentPath(name: string): string | null {
    const wanted = path.normalize(name);
    const attached = this.current?.model?.timeline.some(
      element =>
        'attachments' in element &&
        element.attachments?.some(a => a.path && path.normalize(a.path) === wanted)
    );
    return attached && this.modelFolder ? inside(this.modelFolder, wanted) : null;
  }

  close(): void {
    clearTimeout(this.debounce);
    clearInterval(this.lookAgain);
    this.watchers.splice(0).forEach(watcher => watcher.close());
    this.listeners.clear();
  }

  private tell(change: 'model' | 'wireframe', wireframes: string[] = []): void {
    for (const listener of this.listeners) listener(change, wireframes);
  }

  private pathOf(name: string): string {
    // The file from the command line may be outside of the folder
    if (this.filePath && path.basename(this.filePath) === name) return this.filePath;
    if (path.basename(name) !== name || !name.endsWith(EXTENSION)) {
      throw new WorkspaceError(`Not a model: ${name}`, 403);
    }
    const file = path.join(this.folder, name);
    if (!fs.existsSync(file)) throw new WorkspaceError(`File not found: ${name}`, 404);
    return file;
  }

  private parse(raw: string): { error: string | null } {
    try {
      JSON.parse(raw);
      return { error: null };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }

  /** @returns Whether something has changed */
  private load(): boolean {
    if (!this.filePath) return false;
    const watchedFile = path.basename(this.filePath);
    const before = this.current;
    let content: Buffer;
    try {
      content = fs.readFileSync(this.filePath);
    } catch {
      const error = `${watchedFile} is gone. It was deleted or renamed`;
      if (before?.error === error) return false;
      this.current = {
        ...(before ?? { raw: '', model: null }),
        watchedFile,
        version: '',
        error,
      };
      return true;
    }
    const version = versionOf(content);
    if (before?.version === version) return false;

    const raw = toText(content);
    const { model, error } = readModel(raw);
    // While somebody is typing in another editor, the last good state stays visible
    this.current = { watchedFile, raw, version, model: model ?? before?.model ?? null, error };
    if (model) this.writeSlices(model);
    this.writeFeedback();
    return true;
  }

  /** For whoever writes the model without seeing Giraflow, like an AI */
  private writeFeedback(): void {
    const folder = this.assetFolder;
    const schemaPath = getBundledSchemaPath();
    if (!folder || !schemaPath || !this.current?.version) return;
    const { raw, watchedFile } = this.current;
    try {
      this.checkSchema ??= createSchemaCheck(JSON.parse(fs.readFileSync(schemaPath, 'utf-8')));
      let json: unknown = null;
      try {
        json = JSON.parse(raw);
      } catch {
        // Then the feedback says so
      }
      this.write(FEEDBACK_FILE, feedbackFor(watchedFile, raw, this.checkSchema, readWireframes(folder, json)));
    } catch (error) {
      console.error(`  Could not write the feedback: ${error instanceof Error ? error.message : error}`);
    }
  }

  /** Into the folder of the model, but only if it is different, so that nobody sees a change where there is none */
  private write(name: string, content: string): void {
    const file = path.join(this.assetFolder!, name);
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf-8') === content) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }

  private writeSlices(model: GiraflowModel): void {
    const folder = this.assetFolder;
    if (!folder) return;
    try {
      this.write('slices.json', exportSlicesToJson(buildSliceViewModel(model).slices));
    } catch (error) {
      console.error(`  Could not write slices.json: ${error instanceof Error ? error.message : error}`);
    }
  }

  private watch(): void {
    this.watchers.splice(0).forEach(watcher => watcher.close());
    clearInterval(this.lookAgain);
    if (!this.filePath) return;
    const name = path.basename(this.filePath);
    const wireframes = new Set<string>();
    const look = () => {
      clearTimeout(this.debounce);
      this.debounce = setTimeout(() => {
        if (this.load()) this.tell('model');
        if (wireframes.size > 0) {
          this.writeFeedback();
          this.tell('wireframe', [...wireframes]);
        }
        wireframes.clear();
      }, DEBOUNCE_MS);
    };
    const add = (folder: string, recursive: boolean, listener: (file: string | null) => void) => {
      try {
        const watcher = fs.watch(folder, { recursive }, (_, file) => listener(file));
        watcher.on('error', () => {});
        this.watchers.push(watcher);
      } catch {
        // Then looking from time to time has to do
      }
    };
    // The folder, not the file: many editors and Git replace the file by a new one when they save, and a watcher of the
    // file would go on watching the old one
    add(path.dirname(this.filePath), false, file => {
      if (file === null || file === name) look();
    });
    const assets = this.assetFolder;
    if (assets && fs.existsSync(assets)) {
      add(assets, true, file => {
        if (file && OUR_FILES.has(file)) return;
        wireframes.add(file?.split(path.sep).join('/') ?? '');
        look();
      });
    }
    this.lookAgain = setInterval(look, LOOK_AGAIN_MS);
    this.lookAgain.unref();
  }
}

function inside(folder: string, name: string): string | null {
  const root = path.resolve(folder);
  const file = path.resolve(root, name);
  return !name.includes('\0') && file.startsWith(root + path.sep) ? file : null;
}
