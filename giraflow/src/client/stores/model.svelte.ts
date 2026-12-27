import type { GiraflowModel, ViewMode, Event, StateView, Command, Actor } from '../lib/types';
import { buildSliceViewModel, type SliceViewModel } from '../lib/models/slice-model';
import { examples } from '../lib/examples';
import { readModel } from '../../shared/read-model.js';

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
  expandAll = $state(false);
  highlightTick = $state<number | null>(null);

  isPublicMode = $state(false);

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
    this.model = null;
    this.slices = null;
    this.error = null;
    this.saveError = null;
    this.outside = null;
    this.wireframeDrafts = new Map();
  }

  // --- Local version ---

  async fetchFile() {
    try {
      this.receive((await request<FileState>('/api/model')).data);
    } catch (error) {
      this.notice = `No answer from giraflow: ${message(error)}`;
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
    this.savedRaw = raw;
    this.version = version;
    this.outside = null;
    if (version) this.show(raw);
    else this.rawJson = raw;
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
      const { data } = await request<Result>('/api/model', {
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
      await request('/api/select-file', { file });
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

  // --- Web version ---

  openPublic() {
    this.isPublicMode = true;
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

  getWireframePath(wireframe: string): string {
    const folder = this.isPublicMode && this.currentExampleFolder;
    const name = wireframe.split('/').map(encodeURIComponent).join('/');
    return folder ? `/examples/${folder}/${name}` : `/wireframes/${name}`;
  }

  get editedWireframes(): Record<string, string> {
    return this.ownModel?.editedWireframes ?? {};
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
      await request('/api/wireframe', {
        file: this.watchedFile,
        filename: decodeURIComponent(src.slice('/wireframes/'.length)),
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
    history.pushState({ view: newView }, '', `#${newView}`);
    this.view = newView;
    this.keepSession();
  }

  navigateToTick(tick: number) {
    const newHash = `timeline/tick-${tick}`;
    history.pushState({ view: 'timeline', tick }, '', `#${newHash}`);

    this.highlightTick = tick;
    this.view = 'timeline';
    requestAnimationFrame(() => {
      const el = document.getElementById(`tick-${tick}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('highlight-flash');
        setTimeout(() => el.classList.remove('highlight-flash'), 2000);
      }
      this.highlightTick = null;
    });
  }

  navigateToSlice(sliceKey: string) {
    // Use pushState for browser history support
    const newHash = `slice/${sliceKey}`;
    history.pushState({ view: 'slice', sliceKey }, '', `#${newHash}`);

    this.view = 'slice';
    requestAnimationFrame(() => {
      const el = document.getElementById(`slice-${sliceKey}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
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
    const targetPart = parts[1];

    if (viewPart === 'timeline') {
      this.view = 'timeline';
      if (targetPart?.startsWith('tick-')) {
        const tick = parseInt(targetPart.replace('tick-', ''), 10);
        if (!isNaN(tick)) {
          this.highlightTick = tick;
          requestAnimationFrame(() => {
            const el = document.getElementById(`tick-${tick}`);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              el.classList.add('highlight-flash');
              setTimeout(() => el.classList.remove('highlight-flash'), 2000);
            }
            this.highlightTick = null;
          });
        }
      }
    } else if (viewPart === 'slice') {
      this.view = 'slice';
      if (targetPart) {
        requestAnimationFrame(() => {
          const el = document.getElementById(`slice-${targetPart}`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      }
    } else if (viewPart === 'table') {
      this.view = 'table';
    } else if (viewPart === 'editor') {
      this.view = 'editor';
    } else if (viewPart === 'howto') {
      this.view = 'howto';
    }
  }

  setExpandAll(value: boolean) {
    this.expandAll = value;
    localStorage.setItem('expandAll', String(value));
  }

  loadExpandAllFromStorage() {
    const stored = localStorage.getItem('expandAll');
    if (stored !== null) {
      this.expandAll = stored === 'true';
    }
  }

  async createNewFile(name: string) {
    if (!this.mayLeave()) return;
    const { data } = await request<{ fileName: string }>('/api/create-file', { name });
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
