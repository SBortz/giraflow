<script lang="ts">
  import { untrack } from 'svelte';
  import { modelStore, wireframeReloadSignal } from '../../stores/model.svelte';
  import { DEVICES, deviceOf, isImage as isImageFile, loadWireframe, SANDBOX, withBase } from '../../lib/wireframes';
  import CodeEditor from '../editor/CodeEditor.svelte';

  const TEMPLATE = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=390">
  <script type="module" src="/lib/wired-elements.js"><\/script>
  <style>
    body { font-family: sans-serif; padding: 1rem; }
  </style>
</head>
<body>
  <!-- Wireframe content here -->
</body>
</html>`;

  interface Props {
    src: string;
    title?: string;
  }
  let { src, title = 'Wireframe' }: Props = $props();

  let showCode = $state(false);
  let isSaving = $state(false);
  let saveError = $state<string | null>(null);
  let justSaved = $state(false);

  let status = $state<'loading' | 'there' | 'new' | 'failed'>('loading');
  /** As it is in the file */
  let saved = $state('');

  let draft = $derived(modelStore.wireframeDrafts.get(src));
  let text = $derived(draft?.text ?? saved);
  let changedOutside = $derived(draft && status === 'there' && draft.from !== saved);
  /** Applied in the web version, where there is no file to load */
  let isEdited = $derived(modelStore.editedWireframes[src] !== undefined);

  let displayFilename = $derived(decodeURIComponent(src.split('/').pop() || src));
  let isImage = $derived(isImageFile(src));
  // Otherwise the browser would show the old one again
  let currentSrc = $derived(
    wireframeReloadSignal.value > 0 ? `${src}?_t=${wireframeReloadSignal.value}` : src
  );

  $effect(() => {
    if (isImage) return;
    const edited = modelStore.editedWireframes[src];
    const address = currentSrc;
    let isStale = false;
    void load(address, edited).then(result => {
      if (!isStale) ({ status, saved } = result);
    });
    return () => (isStale = true);
  });

  async function load(address: string, edited: string | undefined) {
    if (edited !== undefined) return { status: 'there' as const, saved: edited };
    const { status, text } = await loadWireframe(address);
    return { status, saved: status === 'there' ? text : status === 'new' ? TEMPLATE : untrack(() => saved) };
  }

  function edit(newText: string) {
    saveError = null;
    modelStore.setWireframeDraft(
      src,
      newText === saved ? null : { text: newText, from: draft?.from ?? saved }
    );
  }

  async function save() {
    if ((!draft && status !== 'new') || isSaving) return;
    const content = text;
    const target = src;
    isSaving = true;
    saveError = null;
    try {
      await modelStore.saveWireframe(target, content, status === 'new');
      saved = content;
      status = 'there';
      // What was typed meanwhile is not saved yet
      const now = modelStore.wireframeDrafts.get(target);
      modelStore.setWireframeDraft(
        target,
        now && now.text !== content ? { text: now.text, from: content } : null
      );
      justSaved = true;
      setTimeout(() => (justSaved = false), 2000);
    } catch (error) {
      saveError = error instanceof Error ? error.message : String(error);
    }
    isSaving = false;
  }

  /** On a phone or a tablet as large as there, or smaller if there is no room. No frame around it, to save space */
  let chosenView = $state<'phone' | 'tablet' | 'full' | null>(null);
  let view = $derived.by(() => {
    const device = deviceOf(text);
    return chosenView ?? (device && device !== 'desktop' ? device : 'full');
  });
  let room = $state(0);
  let size = $derived.by(() => {
    if (view === 'full') return null;
    const { width, height } = DEVICES[view];
    const scale = Math.min(1, room / width);
    return {
      frame: `width: ${width}px; height: ${height}px; transform: scale(${scale})`,
      space: `width: ${width * scale}px; height: ${height * scale}px`,
    };
  });

  const views = [
    { id: 'phone', title: 'As on a phone', path: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2' },
    { id: 'tablet', title: 'As on a tablet', path: 'M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2' },
    { id: 'full', title: 'As wide as there is room', path: 'M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4' },
  ] as const;
</script>

<div class="wireframe-container">
  <div class="wireframe-header">
    <div class="wireframe-label">
      <span class="wireframe-filename">{displayFilename}</span>
    </div>
    {#if !isImage}
      {#if !showCode}
        <div class="views">
          {#each views as { id, title: name, path }}
            <button class:active={view === id} onclick={() => (chosenView = id)} title={name} aria-label={name}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d={path} stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          {/each}
        </div>
      {/if}
      <label class="toggle-switch">
        <span class="toggle-label">Preview</span>
        <input type="checkbox" bind:checked={showCode} />
        <span class="toggle-slider"></span>
        <span class="toggle-label">Code</span>
      </label>
    {/if}
  </div>

  {#if isImage}
    <div class="wireframe-image">
      {#key currentSrc}
        <img src={currentSrc} alt={title} />
      {/key}
    </div>
  {:else if status === 'loading'}
    <p class="message">Loading...</p>
  {:else if status === 'failed' && !draft}
    <p class="message">This wireframe could not be loaded. Is giraflow still running?</p>
  {:else if showCode}
    <div class="code-view">
      <div class="code-toolbar">
        <button
          class="save-button"
          onclick={save}
          disabled={(!draft && status !== 'new') || isSaving}
        >
          {#if modelStore.isPublicMode}
            Apply
          {:else if status === 'new'}
            {isSaving ? 'Creating...' : 'Create'}
          {:else}
            {isSaving ? 'Saving...' : 'Save'}
          {/if}
        </button>
        {#if saveError}
          <span class="save-error" role="alert">{saveError}</span>
        {:else if changedOutside}
          <span class="unsaved-indicator">The file was changed elsewhere. Save replaces that</span>
          <button class="link-button" onclick={() => modelStore.setWireframeDraft(src, null)}>
            Load the file instead
          </button>
        {:else if status === 'new'}
          <span class="unsaved-indicator">New file</span>
        {:else if draft}
          <span class="unsaved-indicator">Unsaved changes</span>
        {:else if justSaved}
          <span class="save-success">{modelStore.isPublicMode ? 'Applied!' : 'Saved!'}</span>
        {/if}
        <span class="save-hint">
          {modelStore.isPublicMode ? 'Ctrl+S to apply. Kept in this browser' : 'Ctrl+S to save'}
        </span>
      </div>
      <div class="editor-wrapper">
        {#key src}
          <CodeEditor language="html" value={text} onChange={edit} onSave={save} />
        {/key}
      </div>
    </div>
  {:else if status === 'new' && !draft}
    <p class="message">There is no such file yet. Switch to Code to create it.</p>
  {:else}
    <div class="stage" bind:clientWidth={room}>
      <div class="space" style={size?.space}>
        {#if draft || isEdited}
          <iframe {title} srcdoc={withBase(text, src)} sandbox={SANDBOX} class="wireframe-iframe" style={size?.frame}
          ></iframe>
        {:else}
          {#key currentSrc}
            <iframe {title} src={currentSrc} sandbox={SANDBOX} class="wireframe-iframe" style={size?.frame}></iframe>
          {/key}
        {/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .wireframe-container {
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    overflow: hidden;
    background: white;
  }

  .wireframe-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.5rem 0.75rem;
    background: var(--bg-secondary, #f5f5f5);
    border-bottom: 1px solid var(--border);
  }

  .wireframe-label {
    min-width: 0;
    display: flex;
    align-items: center;
    font-size: 0.8rem;
    color: var(--text-secondary, #666);
  }

  .wireframe-filename {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font-mono, monospace);
    font-weight: 500;
  }

  .toggle-switch {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    cursor: pointer;
    font-size: 0.75rem;
  }

  .toggle-label {
    white-space: nowrap;
    color: var(--text-secondary, #666);
  }

  .toggle-switch input {
    display: none;
  }

  .toggle-slider {
    position: relative;
    width: 36px;
    height: 20px;
    background: var(--border, #ddd);
    border-radius: 10px;
    transition: background 0.2s;
  }

  .toggle-slider::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    background: white;
    border-radius: 50%;
    transition: transform 0.2s;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  }

  .toggle-switch input:checked + .toggle-slider {
    background: var(--text-command);
  }

  .toggle-switch input:checked + .toggle-slider::after {
    transform: translateX(16px);
  }

  .views {
    display: flex;
    gap: 0.15rem;
    margin-left: auto;
    margin-right: 0.75rem;
  }

  .views button {
    display: flex;
    padding: 0.2rem;
    border: none;
    border-radius: 0.3rem;
    background: none;
    color: var(--text-secondary);
    cursor: pointer;
  }

  .views button.active {
    background: var(--bg-card);
    color: var(--text-command);
  }

  .views svg {
    width: 16px;
    height: 16px;
  }

  .stage {
    background: var(--bg-secondary);
  }

  .space {
    margin: 0 auto;
    overflow: hidden;
    background: white;
  }

  .wireframe-iframe {
    transform-origin: 0 0;
    width: 100%;
    height: 800px;
    border: none;
    display: block;
  }

  .wireframe-image {
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding: 1rem;
    background: var(--bg-secondary, #f9f9f9);
    min-height: 200px;
    max-height: 800px;
    overflow: auto;
  }

  .wireframe-image img {
    max-width: 100%;
    height: auto;
    border-radius: 0.25rem;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  }

  .code-view {
    height: 800px;
    overflow: auto;
    background: var(--bg-card, #fafafa);
    border-top: 1px solid var(--border, #eee);
    display: flex;
    flex-direction: column;
  }

  .code-toolbar {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.5rem 0.75rem;
    background: var(--bg-secondary, #f0f0f0);
    border-bottom: 1px solid var(--border, #ddd);
    flex-shrink: 0;
  }

  .save-button {
    padding: 0.35rem 0.75rem;
    font-size: 0.75rem;
    font-weight: 500;
    border: 1px solid var(--border, #ccc);
    border-radius: 4px;
    background: var(--text-command);
    color: white;
    cursor: pointer;
    transition: opacity 0.2s;
  }

  .save-button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .save-button:not(:disabled):hover {
    opacity: 0.9;
  }

  .unsaved-indicator {
    font-size: 0.75rem;
    color: var(--text-event);
    font-weight: 500;
  }

  .save-error {
    font-size: 0.75rem;
    color: var(--text-error);
    font-weight: 500;
  }

  .save-success {
    font-size: 0.75rem;
    color: var(--text-success);
    font-weight: 500;
  }

  .save-hint {
    font-size: 0.7rem;
    color: var(--text-tertiary, #999);
    margin-left: auto;
  }

  .editor-wrapper {
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }

  .link-button {
    border: none;
    background: none;
    color: var(--text-secondary, #666);
    font: inherit;
    font-size: 0.75rem;
    text-decoration: underline;
    cursor: pointer;
  }

  .message {
    padding: 2rem 1rem;
    text-align: center;
    font-size: 0.85rem;
    color: var(--text-secondary);
  }
</style>
