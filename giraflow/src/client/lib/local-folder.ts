/**
 * A folder on this computer that somebody has opened in the web version. It takes the place of the server of the
 * installed version and answers the same requests, so everything else works the same way: live changes, conflicts,
 * new models, wireframes. The browser reads and writes the files itself. Nothing leaves the computer.
 */

import schema from '../../../../giraflow.schema.json';
import { createSchemaCheck } from '../../shared/check-schema.js';
import { isHtml, wireframeNames } from '../../shared/check-wireframes.js';
import { FEEDBACK_FILE, feedbackFor } from '../../shared/feedback.js';
import { readModel } from '../../shared/read-model.js';
import { buildSliceViewModel, exportSlicesToJson } from '../../shared/slice-builder.js';
import { EXTENSION, fileNameFor, newModel, NO_NAME } from '../../shared/new-model.js';
import type { FileState } from '../stores/model.svelte';

declare global {
  interface Window {
    showDirectoryPicker?(options?: { id?: string; mode?: 'read' | 'readwrite' }): Promise<FileSystemDirectoryHandle>;
  }
  interface FileSystemHandle {
    queryPermission?(options: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
    requestPermission?(options: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
  }
  interface FileSystemDirectoryHandle {
    values(): AsyncIterableIterator<FileSystemFileHandle | FileSystemDirectoryHandle>;
  }
}

/** Firefox and Safari cannot */
export const canOpenFolders = () => typeof window.showDirectoryPicker === 'function';

/** The browser does not tell when a file changes, so we look */
const LOOK_MS = 250;
/** What we write ourselves into the folder of a model */
const OUR_FILES = new Set(['slices.json', FEEDBACK_FILE]);
/** The wireframes and the list of models */
const LOOK_WIDER_MS = 1000;

const toText = (raw: string) => raw.replace(/^﻿/, '').replace(/\r\n/g, '\n');
/** Never empty, because that means that the file is gone */
const versionOf = (raw: string) => `=${raw}`;
const stampOf = (file: File) => `${file.lastModified} ${file.size}`;
const isMissing = (error: unknown) =>
  error instanceof DOMException && (error.name === 'NotFoundError' || error.name === 'TypeMismatchError');

const dataAddress = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

export interface FolderListener {
  onModel(): void;
  onWireframes(names: string[]): void;
}

export class LocalFolder {
  private file: Omit<FileState, 'availableFiles'> | null = null;
  private stamp = '';
  /** A file that is being written may be read half. It counts once it has stayed the same for one look */
  private restless = '';
  private names: string[] = [];
  private assets = new Map<string, string>();
  private pictures = new Map<string, { stamp: string; address: string }>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private lookedWider = 0;
  private isClosed = false;

  constructor(
    readonly handle: FileSystemDirectoryHandle,
    private readonly listener: FolderListener
  ) {}

  /** @param wanted Is opened if it is still there. Otherwise the one that was changed last */
  async open(wanted?: string): Promise<void> {
    this.names = await this.findModels();
    const name = wanted && this.names.includes(wanted) ? wanted : await this.latest();
    if (name) await this.choose(name);
    this.lookLater();
    document.addEventListener('visibilitychange', this.lookNow);
  }

  /** Whoever comes back to the page does not want to wait */
  private readonly lookNow = (): void => {
    this.lookedWider = 0;
    if (!document.hidden) this.lookLater(0);
  };

  close(): void {
    this.isClosed = true;
    document.removeEventListener('visibilitychange', this.lookNow);
    clearTimeout(this.timer);
    for (const { address } of this.pictures.values()) URL.revokeObjectURL(address);
    this.pictures.clear();
  }

  /** What the server of the installed version would answer */
  async request(path: string, body?: any): Promise<{ status: number; data: any }> {
    if (path === '/api/model' && !body) {
      const nothing = { watchedFile: '', raw: '', version: '', error: null };
      return { status: 200, data: { ...(this.file ?? nothing), availableFiles: this.names } };
    }
    switch (path) {
      case '/api/model':
        return this.save(body);
      case '/api/select-file':
        await this.choose(body.file);
        return { status: 200, data: { success: true } };
      case '/api/create-file':
        return { status: 200, data: { success: true, fileName: await this.create(body.name) } };
      case '/api/wireframe':
        await this.saveWireframe(body);
        return { status: 200, data: { success: true } };
    }
    throw new Error(`Unknown: ${path}`);
  }

  /** The text of a wireframe. Null if there is no such file */
  async wireframe(name: string): Promise<string | null> {
    const path = [this.assetFolder, ...name.split('/')];
    const file = await this.read(path);
    return file && this.withItsFiles(await file.text(), path.slice(0, -1));
  }

  /** What a page refers to next to it, for example a style sheet for all wireframes, has no address. So it goes into the page */
  private async withItsFiles(html: string, folder: string[]): Promise<string> {
    const wanted = /<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>|<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>\s*<\/script>|(<img\b[^>]*\bsrc=["'])([^"']+)(["'])/gi;
    const parts = await Promise.all(
      [...html.matchAll(wanted)].map(async ([all, style, script, before, picture, after]) => {
        const address = style ?? script ?? picture;
        // From elsewhere, or from Giraflow like the sketched elements
        if (/^([a-z][a-z\d+.-]*:|\/|#)/i.test(address)) return all;
        const path = [...folder];
        for (const part of address.split(/[?#]/)[0].split('/')) {
          if (part === '..') path.pop();
          else if (part !== '.') path.push(decodeURIComponent(part));
        }
        const file = path[0] === this.assetFolder ? await this.read(path) : null;
        if (!file) return all;
        if (style) return /stylesheet/i.test(all) ? `<style>${(await file.text()).replace(/<\/style/gi, '')}</style>` : all;
        if (script) return `<script${/type=["']module/i.test(all) ? ' type="module"' : ''}>${(await file.text()).replace(/<\/script/gi, '<\\/script')}</script>`;
        return `${before}${await dataAddress(file)}${after}`;
      })
    );
    return html.replace(wanted, () => parts.shift()!);
  }

  /** Pictures have no address in a folder, so they get one here. Undefined until they are read */
  pictureAddress(kind: 'wireframes' | 'attachments', name: string): string | undefined {
    return this.pictures.get(`${kind}/${name}`)?.address;
  }

  // --- Looking ---

  private lookLater(delay = LOOK_MS): void {
    clearTimeout(this.timer);
    if (this.isClosed) return;
    // If the folder is gone, or on a drive that is not there right now, it is tried again
    this.timer = setTimeout(() => void this.look().catch(() => {}).finally(() => this.lookLater()), delay);
  }

  private async look(): Promise<void> {
    if (await this.load()) {
      this.listener.onModel();
      void this.writeNotes();
    }
    // By the clock: a page that nobody sees may look only once a minute
    if (Date.now() - this.lookedWider < LOOK_WIDER_MS) return;
    this.lookedWider = Date.now();
    const names = await this.findModels();
    if (String(names) !== String(this.names)) {
      this.names = names;
      // The first model in an empty folder, for example from an AI
      if (!this.file && names[0]) await this.choose(names[0]);
      this.listener.onModel();
    }
    const changed = await this.lookAtAssets();
    if (changed.length > 0) {
      this.listener.onWireframes(changed);
      void this.writeNotes();
    }
  }

  /** @returns Whether something has changed */
  private async load(isFirst = false): Promise<boolean> {
    const watchedFile = this.file?.watchedFile;
    if (!watchedFile) return false;
    const file = await this.read([watchedFile]);
    if (this.isClosed || this.file?.watchedFile !== watchedFile) return false;
    if (!file) {
      if (!this.file.version) return false;
      // Programs that replace a file may take it away for a moment
      if (this.restless !== 'gone' && !isFirst) {
        this.restless = 'gone';
        return false;
      }
      this.stamp = '';
      this.file = { ...this.file, version: '', error: `${watchedFile} is gone. It was deleted or renamed` };
      return true;
    }
    const stamp = stampOf(file);
    if (stamp === this.stamp) return false;
    if (stamp !== this.restless && !isFirst) {
      this.restless = stamp;
      return false;
    }
    let raw: string;
    try {
      raw = toText(await file.text());
    } catch {
      // Changed again while it was read
      return false;
    }
    this.stamp = stamp;
    if (versionOf(raw) === this.file.version) return false;
    this.file = { watchedFile, raw, version: versionOf(raw), error: null };
    return true;
  }

  private async lookAtAssets(): Promise<string[]> {
    const folder = this.file && (await this.folder([this.assetFolder]));
    const now = new Map<string, string>();
    if (folder) await this.collect(folder, '', now);
    const names = new Set([...now.keys(), ...this.assets.keys()]);
    const changed = [...names].filter(name => now.get(name) !== this.assets.get(name));
    this.assets = now;
    for (const name of changed) await this.showPicture('wireframes', [this.assetFolder, ...name.split('/')], name);
    return changed;
  }

  private async collect(folder: FileSystemDirectoryHandle, path: string, into: Map<string, string>): Promise<void> {
    for await (const entry of folder.values()) {
      const name = path + entry.name;
      if (entry.kind === 'directory') await this.collect(entry, `${name}/`, into);
      else if (!OUR_FILES.has(name)) {
        const file = await entry.getFile().catch(() => null);
        if (file) into.set(name, stampOf(file));
      }
    }
  }

  private async showPicture(kind: 'wireframes' | 'attachments', path: string[], name: string): Promise<void> {
    if (!/\.(png|jpe?g|gif|svg|webp|pdf)$/i.test(name)) return;
    const key = `${kind}/${name}`;
    const file = await this.read(path);
    const before = this.pictures.get(key);
    if (before) URL.revokeObjectURL(before.address);
    // With its name at the end, so that it can still be seen what it is
    if (file) this.pictures.set(key, { stamp: stampOf(file), address: `${URL.createObjectURL(file)}#/${encodeURIComponent(name)}` });
    else this.pictures.delete(key);
  }

  /** Only what the model refers to */
  async showAttachments(paths: string[]): Promise<boolean> {
    const missing = paths.filter(path => !this.pictures.has(`attachments/${path}`));
    for (const path of missing) await this.showPicture('attachments', path.split('/').filter(part => part !== '.'), path);
    return missing.some(path => this.pictures.has(`attachments/${path}`));
  }

  // --- Reading and writing ---

  private get assetFolder(): string {
    return this.file?.watchedFile.replace(/\.json$/i, '') ?? '';
  }

  private async findModels(): Promise<string[]> {
    const names: string[] = [];
    for await (const entry of this.handle.values()) {
      if (entry.kind === 'file' && entry.name.endsWith(EXTENSION)) names.push(entry.name);
    }
    return names.sort();
  }

  private async latest(): Promise<string | undefined> {
    const files = await Promise.all(this.names.map(name => this.read([name])));
    return files.filter(file => file !== null).sort((a, b) => b.lastModified - a.lastModified)[0]?.name;
  }

  private async choose(name: string): Promise<void> {
    if (!(await this.read([name]))) throw new Error(`File not found: ${name}`);
    this.file = { watchedFile: name, raw: '', version: '', error: null };
    this.stamp = this.restless = '';
    for (const { address } of this.pictures.values()) URL.revokeObjectURL(address);
    this.pictures.clear();
    this.assets.clear();
    await this.load(true);
    await this.lookAtAssets();
    void this.writeNotes();
  }

  private async folder(path: string[], create = false): Promise<FileSystemDirectoryHandle | null> {
    let folder = this.handle;
    try {
      for (const part of path) folder = await folder.getDirectoryHandle(part, { create });
      return folder;
    } catch (error) {
      if (create) throw error;
      return null;
    }
  }

  /** Null if there is no such file. Names like ".." are refused by the browser */
  private async read(path: string[]): Promise<File | null> {
    try {
      const folder = await this.folder(path.slice(0, -1));
      return folder && (await (await folder.getFileHandle(path.at(-1)!)).getFile());
    } catch (error) {
      if (isMissing(error) || error instanceof TypeError) return null;
      throw error;
    }
  }

  private checkSchema: ReturnType<typeof createSchemaCheck> | undefined;
  private writing: Promise<void> = Promise.resolve();

  /**
   * The same files that the installed version writes: the slices, and what does not fit, for an AI that does not see
   * Giraflow. Only if the browser may write here anyway: nobody is asked because of this
   */
  private writeNotes(): Promise<void> {
    // One after the other, so that the last state wins
    this.writing = this.writing.then(async () => {
      const file = this.file;
      if (this.isClosed || !file?.version || !(await this.canWrite())) return;
      const folder = this.assetFolder;
      let json: unknown = null;
      try {
        json = JSON.parse(file.raw);
      } catch {
        // Then the feedback says so
      }
      const wireframes = new Map<string, string | null>();
      for (const name of wireframeNames(json)) {
        const wireframe = await this.read([folder, ...name.split('/')]);
        wireframes.set(name, wireframe && (isHtml(name) ? await wireframe.text() : ''));
      }
      this.checkSchema ??= createSchemaCheck(schema);
      const { model } = readModel(file.raw);
      const notes = [[FEEDBACK_FILE, feedbackFor(file.watchedFile, file.raw, this.checkSchema, wireframes)]];
      if (model) notes.push(['slices.json', exportSlicesToJson(buildSliceViewModel(model).slices)]);
      for (const [name, content] of notes) {
        const before = await (await this.read([folder, name]))?.text();
        if (before !== content && this.file?.watchedFile === file.watchedFile) await this.write([folder, name], content);
      }
    }).catch(error => console.warn('The feedback could not be written', error));
    return this.writing;
  }

  async canWrite(): Promise<boolean> {
    return (await this.handle.queryPermission?.({ mode: 'readwrite' })) === 'granted';
  }

  /** The browser asks for this only once, and only when something is to be saved */
  private async mayWrite(): Promise<void> {
    const mode = 'readwrite';
    if ((await this.handle.queryPermission?.({ mode })) === 'prompt') await this.handle.requestPermission?.({ mode });
    if ((await this.handle.queryPermission?.({ mode })) === 'denied') {
      throw new Error('The browser may only read this folder. Allow it to save changes');
    }
  }

  private async write(path: string[], content: string): Promise<void> {
    await this.mayWrite();
    const folder = (await this.folder(path.slice(0, -1), true))!;
    const file = await folder.getFileHandle(path.at(-1)!, { create: true });
    const stream = await file.createWritable();
    await stream.write(content);
    await stream.close();
  }

  private async save({ file, raw, basedOn }: { file: string; raw: string; basedOn: string }) {
    JSON.parse(raw);
    const before = await (await this.read([file]))?.text();
    if (before !== undefined && versionOf(toText(before)) !== basedOn) {
      return { status: 409, data: { saved: false, conflict: { raw: toText(before), version: versionOf(toText(before)) } } };
    }
    const mark = before?.startsWith('﻿') ? '﻿' : '';
    await this.write([file], mark + (before?.includes('\r\n') ? raw.replace(/\r?\n/g, '\r\n') : raw));
    return { status: 200, data: { saved: true, version: versionOf(raw) } };
  }

  private async create(title: string): Promise<string> {
    const name = fileNameFor(title);
    if (!name) throw new Error(NO_NAME);
    if (await this.read([name])) throw new Error(`${name} already exists`);
    await this.write([name], `${JSON.stringify(newModel(title), null, 2)}\n`);
    this.names = await this.findModels();
    return name;
  }

  private async saveWireframe({ file, filename, content, isNew }: { file: string; filename: string; content: string; isNew: boolean }) {
    if (file !== this.file?.watchedFile) throw new Error('Another model has been opened meanwhile');
    const path = [this.assetFolder, ...filename.split('/')];
    if (!filename.endsWith('.html')) throw new Error('Invalid filename');
    if (isNew && (await this.read(path))) throw new Error(`${filename} exists already. Reload to see it`);
    await this.write(path, content);
    const changed = await this.lookAtAssets();
    if (changed.length > 0) this.listener.onWireframes(changed);
  }
}

// --- The folder that was open last ---

/** Only a database can keep a folder. In localStorage there is only room for text */
function store<T>(use: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('giraflow', 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore('folder');
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const request = use(opening.result.transaction('folder', 'readwrite').objectStore('folder'));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.transaction!.oncomplete = () => opening.result.close();
    };
  });
}

/** Without it, the folder only has to be chosen again */
export const rememberFolder = (handle: FileSystemDirectoryHandle) => store(s => s.put(handle, 'last')).catch(() => {});
export const forgetFolder = () => store(s => s.delete('last')).catch(() => {});
export const lastFolder = (): Promise<FileSystemDirectoryHandle | null> =>
  store<FileSystemDirectoryHandle | undefined>(s => s.get('last')).then(h => h ?? null, () => null);
