<script lang="ts">
  import { modelStore } from '../../stores/model.svelte';
  import CodeEditor from '../editor/CodeEditor.svelte';
  import { validateJson } from '../../lib/validation';

  let validation = $derived(validateJson(modelStore.rawJson));
  let copyFeedback = $state('');
  let justSaved = $state(false);

  async function save() {
    // A file that is gone can be written again without a change
    if (modelStore.isPublicMode || !validation.isJson) return;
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
            !validation.isJson}
        >
          {modelStore.saving ? 'Saving...' : 'Save'}
        </button>
      {/if}
      <button class="btn" onclick={format} disabled={!validation.isJson}>Format</button>
      <button class="btn" onclick={copyToClipboard}>
        {copyFeedback || 'Copy JSON'}
      </button>
    </div>
  </div>

  <div class="editor-wrapper">
    <!-- A new editor for every model, so that Undo cannot bring back the text of another one -->
    {#key modelStore.editorId}
      <CodeEditor
        language="json"
        value={modelStore.rawJson}
        onChange={raw => modelStore.edit(raw)}
        onSave={save}
      />
    {/key}
  </div>

  {#if !validation.valid}
    <div class="validation-errors">
      <div class="error-header">
        {validation.isJson ? 'Something is missing in the model' : 'This is not valid JSON yet'}
      </div>
      <div class="error-list">
        {#each validation.errors as error}
          <div class="error-item">
            {#if error.path}<span class="error-path">{error.path}</span>{/if}
            <span class="error-message">{error.message}</span>
          </div>
        {/each}
      </div>
    </div>
  {/if}
</div>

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
    background: var(--color-command, #3b82f6);
    color: white;
    border-color: var(--color-command, #3b82f6);
  }

  .btn-primary:hover:not(:disabled) {
    opacity: 0.9;
    background: var(--color-command, #3b82f6);
    border-color: var(--color-command, #3b82f6);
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

  .editor-wrapper {
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }

  .validation-errors {
    background: rgba(239, 68, 68, 0.1);
    border: 1px solid var(--color-error);
    border-radius: 0.5rem;
    padding: 0.75rem 1rem;
    max-height: 150px;
    overflow-y: auto;
  }

  .error-header {
    font-weight: 600;
    color: var(--color-error);
    margin-bottom: 0.5rem;
    font-size: 0.875rem;
  }

  .error-list {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .error-item {
    font-size: 0.8rem;
    font-family: var(--font-mono);
    color: var(--text-secondary);
  }

  .error-path {
    color: var(--color-error);
    margin-right: 0.5rem;
  }

  .error-message {
    color: var(--text-secondary);
  }
</style>
