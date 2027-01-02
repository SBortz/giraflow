<script lang="ts">
  import { theme } from '../lib/theme.svelte';
  import { modelStore } from '../stores/model.svelte';
  import { examples } from '../lib/examples';
  import NewModelDialog from './NewModelDialog.svelte';
  import { downloadProjectZip } from '../lib/download-zip';

  let { onAi }: { onAi: () => void } = $props();

  async function handleSelect(e: Event) {
    const select = e.currentTarget as HTMLSelectElement;
    if (!modelStore.isPublicMode) await modelStore.selectFile(select.value);
    else if (modelStore.mayLeave()) modelStore.select(select.value);
    // Whoever does not want to leave stays, and then the list must not show another name
    select.value = modelStore.isPublicMode ? modelStore.selectedExampleId : modelStore.watchedFile;
  }

  let newModel: NewModelDialog;

  async function create(name: string) {
    if (!modelStore.isPublicMode) await modelStore.createNewFile(name);
    else if (modelStore.mayLeave()) modelStore.addOwnModel(name);
  }

  function handleDelete() {
    const name = modelStore.ownModels.find(m => m.id === modelStore.selectedExampleId)?.name;
    if (confirm(`Delete “${name}”? It is only in this browser and cannot be brought back.`)) {
      modelStore.deleteOwnModel();
    }
  }

  async function handleDownload() {
    if (!modelStore.model) return;
    await downloadProjectZip(
      modelStore.model,
      modelStore.rawJson,
      modelStore.editedWireframes,
      modelStore.currentExampleFolder
    );
  }
</script>

<header class="header">
  <div class="header-left">
    <img src={theme.isDark ? '/logo-dark.svg' : '/logo.svg'} alt="Giraflow" class="logo" />
  </div>
  <div class="header-right">
    {#if modelStore.folder}
      <span class="promise">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
        </svg>
        Nothing leaves this computer
      </span>
    {/if}
    {#if modelStore.isWebVersion}
      <button class="icon-button ai" onclick={onAi} title="Work on a model together with your AI">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 5h16v11H11l-5 4v-4H4z" />
        </svg>
        <span class="label">Talk to your AI</span>
      </button>
    {/if}
    {#if modelStore.isPublicMode}
      <div class="file-selector">
        <select
          id="example-select"
          value={modelStore.selectedExampleId}
          onchange={handleSelect}
        >
          {#if modelStore.ownModels.length > 0}
            <optgroup label="Yours, in this browser">
              {#each modelStore.ownModels as own (own.id)}
                <option value={own.id}>{own.name}</option>
              {/each}
            </optgroup>
          {/if}
          <optgroup label="Examples">
            {#each examples as example (example.id)}
              <option value={example.id}>{example.name}</option>
            {/each}
          </optgroup>
        </select>
        <button class="icon-button" onclick={() => newModel.open()} title="Create a new model">
          <span class="icon">+</span>
          <span class="label">New</span>
        </button>
        <button class="icon-button" onclick={handleDownload} title="Download as ZIP">
          <span class="icon">↓</span>
          <span class="label">Download</span>
        </button>
        {#if modelStore.isOwnModel}
          <button class="icon-button" onclick={handleDelete} title="Delete this model">
            <span class="icon">×</span>
            <span class="label">Delete</span>
          </button>
        {/if}
      </div>
    {:else}
      <div class="file-selector">
        {#if modelStore.availableFiles.length > 1}
          <select
            id="file-select"
            value={modelStore.watchedFile}
            onchange={handleSelect}
          >
            {#each modelStore.availableFiles as file}
              <option value={file}>{file.replace('.giraflow.json', '')}</option>
            {/each}
          </select>
        {:else if modelStore.watchedFile}
          <span class="status" class:lost={modelStore.notice}>
            Watching {modelStore.watchedFile}
          </span>
        {/if}
        <button class="icon-button" onclick={() => newModel.open()} title="Create a new model">
          <span class="icon">+</span>
          <span class="label">New</span>
        </button>
        {#if modelStore.folder}
          <button class="icon-button" onclick={() => modelStore.closeFolder()} title="Close the folder “{modelStore.folder.handle.name}”">
            <span class="icon">×</span>
            <span class="label">Close</span>
          </button>
        {/if}
      </div>
    {/if}
    <button class="theme" onclick={() => theme.toggle()} aria-label="Dark page" aria-pressed={theme.isDark} title={theme.isDark ? 'Make the page light' : 'Make the page dark'}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        {#if theme.isDark}
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        {:else}
          <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
        {/if}
      </svg>
    </button>
  </div>
</header>

<NewModelDialog bind:this={newModel} onCreate={create} />

<style>
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.5rem 2rem;
    background: var(--bg-secondary);
    border-bottom: 1px solid var(--border);
  }

  .logo {
    width: 150px;
  }

  .header-right {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  .file-selector {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .file-selector select {
    padding: 0.5rem 2rem 0.5rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    background: var(--bg-primary);
    color: var(--text-primary);
    font-size: 0.875rem;
    font-family: inherit;
    cursor: pointer;
    box-shadow: var(--shadow-card);
    appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 0.5rem center;
    transition: all 0.15s;
  }

  .file-selector select:hover {
    border-color: var(--text-tertiary);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  }

  .file-selector select:focus {
    outline: none;
    border-color: var(--text-command);
    box-shadow: 0 0 0 2px rgba(122, 162, 247, 0.3);
  }

  .icon-button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    height: 2rem;
    width: auto;
    padding: 0 0.75rem;
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    background: var(--bg-primary);
    color: var(--text-secondary);
    font-size: 0.8rem;
    font-weight: 500;
    cursor: pointer;
    box-shadow: var(--shadow-card);
    transition: all 0.15s;
  }

  .icon-button .icon {
    font-size: 1rem;
    line-height: 1;
  }

  .icon-button .label {
    font-size: 0.8rem;
  }

  .icon-button:hover {
    border-color: var(--text-command);
    color: var(--text-command);
    background: var(--bg-card);
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(122, 162, 247, 0.25);
  }

  .theme {
    display: grid;
    place-content: center;
    width: 1.75rem;
    height: 1.75rem;
    flex: none;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text-secondary);
    cursor: pointer;
  }

  .theme:hover {
    background: var(--border);
    color: var(--text-primary);
  }

  .theme svg {
    width: 1.05rem;
    height: 1.05rem;
  }

  .promise {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--text-secondary);
    font-size: 0.8rem;
  }

  .promise svg {
    width: 1rem;
    height: 1rem;
  }

  @media (max-width: 1000px) {
    .promise {
      display: none;
    }
  }

  .ai svg {
    width: 1.1rem;
    height: 1.1rem;
    flex: none;
  }

  .status {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.75rem;
    color: var(--text-success);
  }

  .status.lost {
    color: var(--text-secondary);
  }

  .status::before {
    content: '';
    width: 8px;
    height: 8px;
    background: var(--color-success);
    border-radius: 50%;
    animation: pulse 2s infinite;
  }

  .status.lost::before {
    background: var(--color-error);
    animation: none;
  }

  /* Mobile responsive styles */
  @media (max-width: 900px) {
    .header {
      padding: 0.5rem 1rem;
    }

    .logo {
      width: 120px;
    }

    .status {
      font-size: 0.7rem;
    }

    .file-selector select {
      max-width: 150px;
      padding: 0.35rem 1.5rem 0.35rem 0.5rem;
      font-size: 0.8rem;
      box-shadow: none;
    }

    .icon-button {
      width: 1.5rem;
      height: 1.5rem;
      padding: 0;
      box-shadow: none;
    }

    .icon-button .label {
      display: none;
    }

    .icon-button:hover {
      transform: none;
      box-shadow: none;
    }
  }

  @media (max-width: 500px) {
    .logo {
      width: 100px;
    }

    .file-selector select {
      max-width: 120px;
    }
  }
</style>
