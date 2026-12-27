<script lang="ts">
  import { untrack } from 'svelte';
  import { modelStore, wireframeReloadSignal } from '../../stores/model.svelte';
  import CodeEditor from '../editor/CodeEditor.svelte';

  const TEMPLATE = `<!DOCTYPE html>
<html>
<head>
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
  let isImage = $derived(/\.(png|jpe?g|gif|svg|webp)$/i.test(src));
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
    try {
      const res = await fetch(address);
      const content = await res.text();
      // Vite answers with the page of Giraflow itself if there is no such file
      if (res.status === 404 || (res.ok && content.includes('<div id="app">'))) {
        return { status: 'new' as const, saved: TEMPLATE };
      }
      if (res.ok) return { status: 'there' as const, saved: content };
    } catch {
      // Nobody knows whether there is such a file, so it must not look like a new one
    }
    return { status: 'failed' as const, saved: untrack(() => saved) };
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

  /** Text that is not in the file has no address, so what it refers to needs one */
  function withBase(html: string): string {
    const base = `<base href="${src}">`;
    return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, head => head + base) : base + html;
  }
</script>

<div class="wireframe-container">
  <div class="wireframe-header">
    <div class="wireframe-label">
      <span class="wireframe-filename">{displayFilename}</span>
    </div>
    {#if !isImage}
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
  {:else if draft || isEdited}
    <iframe {title} srcdoc={withBase(text)} sandbox="allow-scripts allow-forms" class="wireframe-iframe"
    ></iframe>
  {:else if status === 'new'}
    <p class="message">There is no such file yet. Switch to Code to create it.</p>
  {:else}
    {#key currentSrc}
      <iframe {title} src={currentSrc} sandbox="allow-scripts allow-forms" class="wireframe-iframe"
      ></iframe>
    {/key}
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
    display: flex;
    align-items: center;
    font-size: 0.8rem;
    color: var(--text-secondary, #666);
  }

  .wireframe-filename {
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
    background: var(--color-command, #3b82f6);
  }

  .toggle-switch input:checked + .toggle-slider::after {
    transform: translateX(16px);
  }

  .wireframe-iframe {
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
    background: var(--color-command, #3b82f6);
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
    color: var(--color-event, #f59e0b);
    font-weight: 500;
  }

  .save-error {
    font-size: 0.75rem;
    color: #dc2626;
    font-weight: 500;
  }

  .save-success {
    font-size: 0.75rem;
    color: #16a34a;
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
