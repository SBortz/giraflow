<script lang="ts">
  import { modelStore } from '../../stores/model.svelte';
  import CodeEditor from '../editor/CodeEditor.svelte';
  import { findProblems, type Finding } from '../../lib/validation';

  let editor = $state<CodeEditor>();
  let jsonError = $derived.by(() => {
    try {
      JSON.parse(modelStore.rawJson);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  });

  let findings = $state.raw<Finding[]>([]);
  let errors = $derived(findings.filter(f => f.severity === 'error'));
  let hints = $derived(findings.filter(f => f.severity === 'hint'));
  let questions = $derived(findings.filter(f => f.severity === 'question'));

  // Not with every key, because large models take a moment
  let isFirst = true;
  $effect(() => {
    const raw = modelStore.rawJson;
    if (jsonError) return;
    const timer = setTimeout(() => (findings = findProblems(JSON.parse(raw))), isFirst ? 0 : 300);
    isFirst = false;
    return () => clearTimeout(timer);
  });
  let copyFeedback = $state('');
  let justSaved = $state(false);

  async function save() {
    // A file that is gone can be written again without a change
    if (modelStore.isPublicMode || jsonError) return;
    await modelStore.save();
    if (modelStore.saveError || modelStore.outside) return;
    justSaved = true;
    setTimeout(() => (justSaved = false), 2000);
  }

  async function copyToClipboard() {
    try {
      await navigator.clipboard.writeText(modelStore.rawJson);
      copyFeedback = 'Copied!';
    } catch {
      copyFeedback = 'Failed to copy';
    }
    setTimeout(() => (copyFeedback = ''), 2000);
  }

  function format() {
    modelStore.edit(JSON.stringify(JSON.parse(modelStore.rawJson), null, 2) + '\n');
  }
</script>

<div class="editor-view">
  <div class="toolbar">
    <div class="toolbar-left">
      <span class="file-info">
        {#if !modelStore.isPublicMode}
          {modelStore.watchedFile}
        {:else if modelStore.isOwnModel}
          Kept in this browser
        {:else}
          An example. Your changes make a copy of it
        {/if}
      </span>
    </div>

    <div class="toolbar-right">
      {#if modelStore.saveError}
        <span class="save-error" role="alert">{modelStore.saveError}</span>
      {:else if modelStore.dirty}
        <span class="unsaved-indicator">Unsaved changes</span>
      {:else if justSaved}
        <span class="save-success">Saved!</span>
      {/if}
      {#if !modelStore.isPublicMode}
        <button
          class="btn btn-primary"
          onclick={save}
          disabled={(!modelStore.dirty && !modelStore.isGone) ||
            modelStore.saving ||
            !!modelStore.outside ||
            !!jsonError}
        >
          {modelStore.saving ? 'Saving...' : 'Save'}
        </button>
      {/if}
      <button class="btn" onclick={format} disabled={!!jsonError}>Format</button>
      <button class="btn" onclick={copyToClipboard}>
        {copyFeedback || 'Copy JSON'}
      </button>
    </div>
  </div>

  <div class="editor-wrapper">
    <!-- A new editor for every model, so that Undo cannot bring back the text of another one -->
    {#key modelStore.editorId}
      <CodeEditor
        bind:this={editor}
        language="json"
        {findings}
        value={modelStore.rawJson}
        onChange={raw => modelStore.edit(raw)}
        onSave={save}
      />
    {/key}
  </div>

  {#if jsonError}
    <div class="findings errors" role="status">
      <h3>This is not valid JSON yet</h3>
      <p>{jsonError}</p>
    </div>
  {:else if findings.length > 0}
    <div class="findings" class:errors={errors.length > 0} class:questions={errors.length + hints.length === 0} role="status">
      {@render list(errors, 'Does not fit the format')}
      {@render list(hints, 'Hints')}
      {@render list(questions, 'Information Completeness Check')}
    </div>
  {/if}
</div>

{#snippet list(items: Finding[], title: string)}
  {#if items.length > 0}
    <h3>{title} ({items.length})</h3>
    <ul>
      {#each items as { label, message, path }}
        <li>
          <button onclick={() => editor?.goTo(path)}>
            {#if label}<b>{label}</b>{/if}
            {message}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
{/snippet}

<style>
  .editor-view {
    display: flex;
    flex-direction: column;
    height: calc(100vh - var(--page-header-height));
    padding: 1rem 2rem;
    gap: 1rem;
  }

  .toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 1rem;
  }

  .toolbar-left {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  .toolbar-right {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .file-info {
    font-size: 0.875rem;
    color: var(--text-secondary);
    font-family: var(--font-mono);
  }

  .btn {
    padding: 0.5rem 1rem;
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    background: var(--bg-card);
    color: var(--text-primary);
    font-size: 0.875rem;
    font-family: inherit;
    cursor: pointer;
    transition: border-color 0.15s, background-color 0.15s;
  }

  .btn:hover:not(:disabled) {
    border-color: var(--text-tertiary);
    background: var(--bg-secondary);
  }

  .btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .btn-primary {
    background: var(--text-command);
    color: white;
    border-color: var(--text-command);
  }

  .btn-primary:hover:not(:disabled) {
    opacity: 0.9;
    background: var(--text-command);
    border-color: var(--text-command);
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

  .editor-wrapper {
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }

  .findings {
    max-height: 30%;
    overflow-y: auto;
    padding: 0.75rem 1rem;
    border-radius: 0.5rem;
    background: color-mix(in srgb, var(--color-warning) 16%, var(--bg-card));
    font-size: 0.8rem;
  }

  .findings.errors {
    background: color-mix(in srgb, var(--color-error) 14%, var(--bg-card));
  }

  .findings.questions {
    background: color-mix(in srgb, var(--color-command) 12%, var(--bg-card));
  }

  .findings h3 {
    font-size: 0.8rem;
    font-weight: 600;
  }

  .findings ul + h3 {
    margin-top: 0.5rem;
  }

  .findings ul {
    list-style: none;
  }

  .findings li button {
    padding: 0.1rem 0;
    border: none;
    background: none;
    color: var(--text-primary);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .findings li button:hover {
    text-decoration: underline;
  }

  .findings b {
    margin-right: 0.35rem;
    font-weight: 600;
  }
</style>
