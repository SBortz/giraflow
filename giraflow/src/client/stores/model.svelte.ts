import type { GiraflowModel, ViewMode, Event, StateView, Command, Actor } from '../lib/types';
import { buildSliceViewModel, type SliceViewModel } from '../lib/models/slice-model';
import { examples } from '../lib/examples';
import { forgetFolder, lastFolder, LocalFolder, rememberFolder } from '../lib/local-folder';
import { isImage, readWireframesFrom } from '../lib/wireframes';
import { FRESH_MS } from '../lib/fresh';
import type { Finding } from '../lib/validation';
import { type Change, diffModels } from '../../shared/diff-model.js';
import { readModel } from '../../shared/read-model.js';
import type { TimelineElement } from '../lib/types';

/** What the server says about the open file */
export interface FileState {
  watchedFile: string;
  availableFiles: string[];
  raw: string;
  /** Empty if the file is gone */
  version: string;
  error: string | null;
}

/** A model of the web version. It is kept in this browser */
export interface OwnModel {
  id: string;
  name: string;
  rawJson: string;
  editedWireframes: Record<string, string>;
  /** The example it was made from, which has the wireframes that were not edited */
  folder?: string | null;
}

/** Which model of the web version is open. Older versions kept the text here too */
interface PublicSession {
  selectedExampleId: string;
  currentView: ViewMode;
  currentRawJson?: string;
  editedWireframes?: Record<string, string>;
}

const PUBLIC_SESSION_KEY = 'giraflow-public-session';
const OWN_MODELS_KEY = 'giraflow-session-giraflows';

/** Stays the same when the model is read again */
export const elementKey = ({ type, name, tick }: { type: string; name: string; tick: number }) => `${type} ${name} ${tick}`;

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

function readStorage<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

async function request<T>(path: string, body?: unknown): Promise<{ status: number; data: T }> {
  const res = await fetch(
    path,
    body === undefined
      ? {}
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
  );
  const data = await res.json();
  if (!res.ok && data.error) throw new Error(data.error);
  return { status: res.status, data };
}

class ModelStore {
  /** The last state of the text that could be shown */
  model = $state.raw<GiraflowModel | null>(null);
  slices = $state.raw<SliceViewModel | null>(null);
  /** Why the text cannot be shown as it is */
  error = $state<string | null>(null);
  loaded = $state(false);
  /** Another one for every model that is opened, but the same while it changes */
  editorId = $state(0);
  view = $state<ViewMode>('timeline');

  /** Shows examples and what is kept in this browser. Not while a folder is open: then it works like the local version */
  isPublicMode = $state(false);
  /** Runs as a web page, without a server of its own */
  isWebVersion = $state(false);
  /** The address of a model that is shown inside of another page */
  embedded = $state<string | null>(null);
  /** A folder on this computer, open in the web version */
  folder = $state.raw<LocalFolder | null>(null);
  /** It was open the last time. The browser wants a click before it may be read again */
  folderBefore = $state.raw<FileSystemDirectoryHandle | null>(null);

  /** Where each view was when another one was opened */
  private places = new Map<ViewMode, string>();

  /** What the timeline is limited to (see findParts). Empty for everything */
  timelineFilter = $state.raw<ReadonlySet<string>>(new Set());
  /** One item of the timeline that is shown alone, with what explains it (see focusOn) */
  focusId = $state<string | null>(null);
  /** Not only what is next to it, but everything that led there and that it leads to */
  isWholeWay = $state(false);

  /** The text in the editor. All views show it, saved or not */
  rawJson = $state('');

  // The file (local version)
  watchedFile = $state('');
  availableFiles = $state<string[]>([]);
  savedRaw = $state('');
  private version = '';
  /** Deleted or renamed. Saving writes it again */
  isGone = $state(false);
  /** The file was changed by somebody else while there were unsaved changes here */
  outside = $state.raw<{ raw: string; version: string } | null>(null);
  dirty = $derived(!this.isPublicMode && this.rawJson !== this.savedRaw);
  saving = $state(false);
  private sentRaw: string | null = null;
  saveError = $state<string | null>(null);
  // What somebody else has changed in the file, for example an AI
  /** The latest first */
  changes = $state.raw<(Change & { id: number })[]>([]);
  /** What is marked, by elementKey() */
  fresh = $state.raw<ReadonlyMap<string, 'new' | 'changed'>>(new Map());
  /** Whether the timeline goes to where something changes */
  isFollowing = $state(localStorage.getItem('giraflow-follow') !== 'no');
  /** What the timeline is to show now. Somebody chose it, or it has just changed */
  wanted = $state.raw<{ keys: string[]; isChosen: boolean } | null>(null);
  private changeCount = 0;
  private freshUntil = new Map<string, number>();
  private freshTimer: ReturnType<typeof setTimeout> | undefined;
  private ownWireframes = new Set<string>();

  /** What somebody has to look at again (see validation.ts). Empty inside of another page, where nobody can change it */
  findings = $state.raw<Finding[]>([]);

  /** Something is wrong with the file or the connection, whatever the text says */
  notice = $state<string | null>(null);

  // The web version
  selectedExampleId = $state('');
  ownModels = $state.raw<OwnModel[]>([]);
  private example = $derived(examples.find(e => e.id === this.selectedExampleId));
  private ownModel = $derived(this.ownModels.find(m => m.id === this.selectedExampleId));

  /** Unsaved text of wireframes by address, with what it was when the editing began */
  wireframeDrafts = $state.raw<ReadonlyMap<string, { text: string; from: string }>>(new Map());

  get isOwnModel(): boolean {
    return this.ownModel !== undefined;
  }

  get hasUnsaved(): boolean {
    return this.dirty || this.wireframeDrafts.size > 0;
  }

  /** From the editor */
  edit(raw: string) {
    if (raw === this.rawJson) return;
    this.saveError = null;
    this.show(raw);
    if (this.isPublicMode) this.keep({ rawJson: raw });
  }

  private show(raw: string) {
    this.rawJson = raw;
    const { model, error } = readModel(raw);
    this.error = error;
    // While somebody is typing, the last good state stays visible
    if (!model) return;
    try {
      this.slices = buildSliceViewModel(model);
      this.model = model;
    } catch (error) {
      this.error = message(error);
    }
  }

  /** Before another model replaces this one */
  mayLeave(): boolean {
    return !this.hasUnsaved || confirm('There are changes that are not saved. Discard them?');
  }

  private forget() {
    this.editorId++;
    // The address names a place in the model before. At the start of the page it is meant for this one
    if (this.model) history.replaceState(null, '', `#${this.view}`);
    this.places.clear();
    this.timelineFilter = new Set();
    this.focusId = null;
    this.changes = [];
    this.fresh = new Map();
    this.freshUntil.clear();
    this.wanted = null;
    this.model = null;
    this.slices = null;
    this.findings = [];
    this.error = null;
    this.saveError = null;
    this.outside = null;
    this.wireframeDrafts = new Map();
  }

  /** The server, or the folder that takes its place */
  private ask<T>(path: string, body?: unknown): Promise<{ status: number; data: T }> {
    return this.folder ? this.folder.request(path, body) : request<T>(path, body);
  }

  // --- Local version, and a folder in the web version ---

  async fetchFile() {
    try {
      this.receive((await this.ask<FileState>('/api/model')).data);
    } catch (error) {
      this.notice = this.folder ? `The folder cannot be read: ${message(error)}` : `No answer from giraflow: ${message(error)}`;
    }
    this.loaded = true;
  }

  receive(file: FileState) {
    this.availableFiles = file.availableFiles;
    const isGone = file.watchedFile !== '' && !file.version;
    if (file.watchedFile !== this.watchedFile) {
      // Another window has opened another file. What is unsaved here stays here
      if (this.hasUnsaved) return;
      this.forget();
      this.watchedFile = file.watchedFile;
      this.adopt(file);
      this.isGone = isGone;
      this.notice = isGone ? file.error : null;
      return;
    }
    this.isGone = isGone;
    this.notice = isGone ? file.error : null;
    if (isGone) this.version = '';
    if (file.version === this.version) return;
    if (file.raw === this.sentRaw) {
      // Our own change, which can arrive before the answer to it
      this.savedRaw = file.raw;
      this.version = file.version;
    } else if (!this.dirty || file.raw === this.rawJson) {
      this.adopt(file);
    } else {
      this.outside = file;
    }
  }

  private adopt({ raw, version }: { raw: string; version: string }) {
    const before = this.model;
    this.savedRaw = raw;
    this.version = version;
    this.outside = null;
    if (version) this.show(raw);
    else this.rawJson = raw;
    if (before && this.model && this.model !== before) this.note(diffModels(before, this.model));
    const attached = this.model?.timeline.flatMap(e => ('attachments' in e ? (e.attachments ?? []) : [])).flatMap(a => a.path ?? []);
    if (attached?.length) void this.folder?.showAttachments(attached).then(isNew => isNew && triggerWireframeReload());
  }

  private note(changes: Change[]) {
    if (changes.length === 0) return;
    this.changes = [...changes.map(change => ({ ...change, id: this.changeCount++ })), ...this.changes].slice(0, 100);
    const marked = changes.filter(change => change.kind !== 'removed');
    const kinds = new Map(this.fresh);
    for (const { element, kind } of marked) {
      const key = elementKey(element);
      this.freshUntil.set(key, Date.now() + FRESH_MS);
      // What is new stays new when more is added to it
      if (kinds.get(key) !== 'new') kinds.set(key, kind as 'new' | 'changed');
    }
    this.fresh = kinds;
    this.forgetOld();
    if (this.isFollowing && marked.length > 0) {
      this.wanted = { keys: marked.map(({ element }) => elementKey(element)), isChosen: false };
    }
  }

  private forgetOld() {
    clearTimeout(this.freshTimer);
    const now = Date.now();
    for (const [key, until] of this.freshUntil) if (until <= now) this.freshUntil.delete(key);
    if (this.fresh.size !== this.freshUntil.size) {
      this.fresh = new Map([...this.fresh].filter(([key]) => this.freshUntil.has(key)));
    }
    const next = Math.min(...this.freshUntil.values());
    if (next < Infinity) this.freshTimer = setTimeout(() => this.forgetOld(), next - now + 50);
  }

  /** The actors who see them are marked */
  noteWireframes(names: string[]) {
    const foreign = names.filter(name => !this.ownWireframes.delete(name));
    const elements = this.model?.timeline.filter(
      e => e.type === 'actor' && e.wireframes?.some(wireframe => foreign.includes(wireframe))
    );
    this.note((elements ?? []).map(element => ({ kind: 'changed', element, what: ['wireframe'] })));
  }

  setFollowing(isFollowing: boolean) {
    this.isFollowing = isFollowing;
    localStorage.setItem('giraflow-follow', isFollowing ? 'yes' : 'no');
  }

  /** From the list of changes */
  goToElement(element: Pick<TimelineElement, 'type' | 'name' | 'tick'>) {
    this.setView('timeline');
    this.wanted = { keys: [elementKey(element)], isChosen: true };
  }

  takeOutside() {
    if (this.outside) this.adopt(this.outside);
  }

  /** The next time it is saved, it replaces what is in the file now */
  keepMine() {
    if (!this.outside) return;
    this.savedRaw = this.outside.raw;
    this.version = this.outside.version;
    this.outside = null;
  }

  async save() {
    if (this.isPublicMode || this.saving || this.outside) return;
    if (!this.dirty && !this.isGone) return;
    const raw = this.rawJson;
    this.saving = true;
    this.saveError = null;
    this.sentRaw = raw;
    try {
      type Result = { saved: boolean; version: string; conflict: { raw: string; version: string } };
      const { data } = await this.ask<Result>('/api/model', {
        file: this.watchedFile,
        raw,
        basedOn: this.version,
      });
      if (data.saved) {
        this.savedRaw = raw;
        this.version = data.version;
        this.isGone = false;
        this.notice = null;
      } else {
        this.outside = data.conflict;
      }
    } catch (error) {
      this.saveError = message(error);
    }
    this.sentRaw = null;
    this.saving = false;
  }

  async selectFile(file: string) {
    if (file === this.watchedFile || !this.mayLeave()) return;
    try {
      await this.ask('/api/select-file', { file });
      this.discard();
      await this.fetchFile();
    } catch (error) {
      alert(message(error));
    }
  }

  private discard() {
    this.rawJson = this.savedRaw;
    this.outside = null;
    this.wireframeDrafts = new Map();
  }

  // --- Inside of another page ---

  async openEmbedded(address: string) {
    try {
      const url = new URL(address, location.href);
      if (!address || !/^https?:$/.test(url.protocol)) throw new Error('The address needs ?model= with where the .giraflow.json is.');
      this.embedded = url.href;
      // fetch() does not say why, and nearly always it is this
      const answer = await fetch(url).catch(() => {
        throw new Error(`No answer from ${url.href}. The server has to allow other pages to read the file (Access-Control-Allow-Origin).`);
      });
      if (!answer.ok) throw new Error(`${url.href} answers with ${answer.status}.`);
      this.show(await answer.text());
    } catch (error) {
      this.notice = message(error);
    }
    this.loaded = true;
  }

  private sentWireframes = $state.raw<Record<string, string>>({});

  /** The page around it has brought the model itself. It goes nowhere else */
  showSent(model: unknown, wireframes: unknown) {
    this.embedded = new URL('/sent.giraflow.json', location.origin).href;
    this.notice = null;
    const texts = Object.entries(typeof wireframes === 'object' && wireframes !== null ? wireframes : {});
    this.sentWireframes = Object.fromEntries(texts.flatMap(([name, text]) => (typeof text === 'string' ? [[this.getWireframePath(name), text]] : [])));
    this.show(typeof model === 'string' ? model : JSON.stringify(model));
    this.loaded = true;
  }

  // --- Web version ---

  openPublic() {
    this.isPublicMode = this.isWebVersion = true;
    this.loaded = true;
    this.ownModels = readStorage<OwnModel[]>(OWN_MODELS_KEY) ?? [];
    const session = readStorage<PublicSession>(PUBLIC_SESSION_KEY);
    this.select(session?.selectedExampleId ?? '');
    this.view = session?.currentView ?? 'timeline';

    // An edited example from an older version becomes a model of its own
    const { currentRawJson: raw, editedWireframes = {} } = session ?? {};
    if (raw && this.example && session?.selectedExampleId === this.example.id) {
      const isEdited = raw !== this.rawJson || Object.keys(editedWireframes).length > 0;
      if (isEdited) this.keep({ rawJson: raw, editedWireframes });
      this.show(raw);
    }
    this.keepSession();

    // Another tab has changed one of the models
    addEventListener('storage', event => {
      if (event.key !== OWN_MODELS_KEY) return;
      const before = this.ownModel;
      this.ownModels = readStorage<OwnModel[]>(OWN_MODELS_KEY) ?? [];
      if (this.ownModel && this.ownModel.rawJson !== this.rawJson) this.show(this.ownModel.rawJson);
      // Deleted there, but still open here: it stays until something else is opened
      if (before && !this.ownModel) this.ownModels = [...this.ownModels, before];
    });
  }

  /** @param wanted The model that is to be shown, if it is there */
  async openFolder(handle: FileSystemDirectoryHandle, wanted?: string) {
    if (!this.mayLeave()) return;
    const folder = new LocalFolder(handle, {
      onModel: () => void this.fetchFile(),
      onWireframes: names => {
        triggerWireframeReload();
        this.noteWireframes(names);
      },
    });
    await folder.open(wanted);
    this.folder?.close();
    this.forget();
    this.folder = folder;
    this.folderBefore = null;
    this.isPublicMode = false;
    this.watchedFile = this.rawJson = this.savedRaw = this.version = '';
    readWireframesFrom(name => folder.wireframe(name));
    await this.fetchFile();
    void rememberFolder(handle);
  }

  closeFolder() {
    if (!this.mayLeave()) return;
    this.folder?.close();
    this.folder = null;
    this.notice = null;
    this.isGone = false;
    this.availableFiles = [];
    this.watchedFile = this.savedRaw = this.version = '';
    readWireframesFrom(null);
    void forgetFolder();
    this.isPublicMode = true;
    this.select(this.selectedExampleId);
  }

  /** At the start of the page: opens it at once if the browser still allows it, or offers it */
  async findFolderBefore() {
    const handle = await lastFolder();
    if (!handle || this.folder) return;
    const isAllowed = (await handle.queryPermission?.({ mode: 'read' })) === 'granted';
    if (isAllowed) await this.openFolder(handle).catch(() => forgetFolder());
    else this.folderBefore = handle;
  }

  /** After a click */
  async reopenFolder() {
    const handle = this.folderBefore;
    if (!handle) return;
    const isAllowed = (mode: 'read' | 'readwrite') => handle.requestPermission?.({ mode }).then(state => state === 'granted', () => false);
    if (!(await isAllowed('readwrite')) && !(await isAllowed('read'))) return;
    await this.openFolder(handle).catch(error => {
      this.forgetFolderBefore();
      alert(`The folder cannot be opened: ${message(error)}`);
    });
  }

  forgetFolderBefore() {
    this.folderBefore = null;
    void forgetFolder();
  }

  /** An own model or an example. If there is no such one, the first example */
  select(id: string) {
    this.forget();
    this.selectedExampleId = id;
    if (!this.ownModel && !this.example) this.selectedExampleId = examples[0].id;
    this.show(this.ownModel?.rawJson ?? JSON.stringify(this.example!.model, null, 2));
    this.keepSession();
  }

  addOwnModel(name: string) {
    const template = examples.find(e => e.id === 'empty-template')!;
    const rawJson = JSON.stringify({ ...template.model, name, description: '' }, null, 2);
    const id = `session-${Date.now()}`;
    this.store(id, { id, name, rawJson, editedWireframes: {}, folder: null });
    this.select(id);
  }

  deleteOwnModel() {
    this.store(this.selectedExampleId, null);
    this.select('');
  }

  /** Every change is kept at once. The examples stay as they are: whoever changes one gets a copy */
  private keep(changes: Partial<Pick<OwnModel, 'rawJson' | 'editedWireframes'>>) {
    const before: OwnModel = this.ownModel ?? {
      id: `session-${Date.now()}`,
      name: '',
      rawJson: this.rawJson,
      editedWireframes: {},
      folder: this.example?.folderName ?? null,
    };
    const name = this.model?.name ?? (before.name || 'Untitled');
    this.store(before.id, { ...before, ...changes, name });
    this.selectedExampleId = before.id;
    this.keepSession();
  }

  /** Only this one entry, because another tab may have changed the others */
  private store(id: string, model: OwnModel | null) {
    const all = readStorage<OwnModel[]>(OWN_MODELS_KEY) ?? [...this.ownModels];
    const position = all.findIndex(m => m.id === id);
    if (position >= 0) all.splice(position, 1, ...(model ? [model] : []));
    else if (model) all.push(model);
    this.ownModels = all;
    this.write(OWN_MODELS_KEY, all);
  }

  private keepSession() {
    if (!this.isPublicMode) return;
    this.write(PUBLIC_SESSION_KEY, {
      selectedExampleId: this.selectedExampleId,
      currentView: this.view,
    } satisfies PublicSession);
  }

  private write(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      this.saveError = 'This browser has no room to keep the changes. Download the model';
    }
  }

  // --- Wireframes ---

  /** Where the examples of the web version have their wireframes */
  get currentExampleFolder(): string | null {
    return this.ownModel ? (this.ownModel.folder ?? null) : (this.example?.folderName ?? null);
  }

  /** Attachments of commands and views */
  getAttachmentPath(path: string): string {
    // Pictures in a folder get a new address when they change
    void wireframeReloadSignal.value;
    return this.folder?.pictureAddress('attachments', path) ?? `/attachments/${path}`;
  }

  getWireframePath(wireframe: string): string {
    if (this.folder && isImage(wireframe)) {
      void wireframeReloadSignal.value;
      const address = this.folder.pictureAddress('wireframes', wireframe);
      if (address) return address;
    }
    const folder = this.isPublicMode && this.currentExampleFolder;
    const name = wireframe.split('/').map(encodeURIComponent).join('/');
    // The same places as on a disk: shop.giraflow.json, and beside it the folder shop.giraflow
    if (this.embedded) return new URL(name, this.embedded.replace(/(\.json)?([?#].*)?$/, '/')).href;
    return folder ? `/examples/${folder}/${name}` : `/wireframes/${name}`;
  }

  get editedWireframes(): Record<string, string> {
    return this.ownModel?.editedWireframes ?? this.sentWireframes;
  }

  setWireframeDraft(src: string, draft: { text: string; from: string } | null) {
    const drafts = new Map(this.wireframeDrafts);
    if (draft) drafts.set(src, draft);
    else drafts.delete(src);
    this.wireframeDrafts = drafts;
  }

  /** @param isNew There is no such file yet */
  async saveWireframe(src: string, content: string, isNew: boolean) {
    if (this.isPublicMode) {
      this.keep({ editedWireframes: { ...this.editedWireframes, [src]: content } });
    } else {
      const filename = decodeURIComponent(src.slice('/wireframes/'.length));
      this.ownWireframes.add(filename);
      await this.ask('/api/wireframe', {
        file: this.watchedFile,
        filename,
        content,
        isNew,
      });
    }
  }

  get events(): Event[] {
    if (!this.model) return [];
    return this.model.timeline.filter((el): el is Event => el.type === 'event');
  }

  get states(): StateView[] {
    if (!this.model) return [];
    return this.model.timeline.filter((el): el is StateView => el.type === 'state');
  }

  get commands(): Command[] {
    if (!this.model) return [];
    return this.model.timeline.filter((el): el is Command => el.type === 'command');
  }

  get actors(): Actor[] {
    if (!this.model) return [];
    return this.model.timeline.filter((el): el is Actor => el.type === 'actor');
  }

  setView(newView: ViewMode) {
    if (newView === this.view) return;
    this.places.set(this.view, window.location.hash);
    history.pushState({ view: newView }, '', this.places.get(newView) || `#${newView}`);
    this.view = newView;
    this.keepSession();
  }

  navigateToTick(tick: number) {
    const newHash = `timeline/tick-${tick}`;
    history.pushState({ view: 'timeline', tick }, '', `#${newHash}`);

    this.view = 'timeline';
  }

  handleHashChange() {
    const hash = window.location.hash.slice(1);

    // Default to timeline view if no hash
    if (!hash) {
      this.view = 'timeline';
      return;
    }

    const parts = hash.split('/');
    const viewPart = parts[0];

    if (viewPart === 'timeline') {
      this.view = 'timeline';
    } else if (viewPart === 'slice') {
      this.view = 'slice';
    } else if (viewPart === 'table') {
      this.view = 'table';
    } else if (viewPart === 'editor') {
      this.view = 'editor';
    } else if (viewPart === 'howto') {
      this.view = 'howto';
    }
  }

  async createNewFile(name: string) {
    if (!this.mayLeave()) return;
    const { data } = await this.ask<{ fileName: string }>('/api/create-file', { name });
    this.discard();
    await this.selectFile(data.fileName);
  }
}

export const modelStore = new ModelStore();

// Signal for wireframe-only reloads (increments on each wireframe change)
export const wireframeReloadSignal = $state({ value: 0 });

export function triggerWireframeReload() {
  wireframeReloadSignal.value++;
}
