<script lang="ts">
  import { untrack } from "svelte";
  import { findEverything } from "./lib/validation";
  import { modelStore, wireframeReloadSignal } from "./stores/model.svelte";
  import ChangeFeed from "./components/ChangeFeed.svelte";
  import Header from "./components/Header.svelte";
  import FolderDialog from "./components/FolderDialog.svelte";
  import Navigation from "./components/Navigation.svelte";
  import TimelineView from "./components/views/TimelineView.svelte";
  import SliceView from "./components/views/SliceView.svelte";
  import TableView from "./components/views/TableView.svelte";
  import EditorView from "./components/views/EditorView.svelte";
  import HowtoView from "./components/views/HowtoView.svelte";

  // Measure page header height and set CSS variable dynamically
  let stickyHeaderEl: HTMLDivElement;
  $effect(() => {
    if (!stickyHeaderEl) return;
    const update = () => {
      const h = Math.round(stickyHeaderEl.getBoundingClientRect().height);
      document.documentElement.style.setProperty('--page-header-height', `${h}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stickyHeaderEl);
    return () => observer.disconnect();
  });

  let folderDialog = $state<FolderDialog>();
  let isStartSeen = $state(localStorage.getItem('giraflow-start-seen') !== null);

  function seeStart() {
    isStartSeen = true;
    localStorage.setItem('giraflow-start-seen', 'yes');
  }

  let tryAgain: (() => void) | null = null;

  function viewFailed(error: unknown, reset: () => void) {
    console.error(error);
    tryAgain = reset;
  }

  // The next state of the model may be fine again, and so may another view
  $effect(() => {
    void [modelStore.model, modelStore.view];
    const reset = tryAgain;
    tryAgain = null;
    if (reset) untrack(reset);
  });

  // What the cards, the list above them and the editor say. Not with every key, because large models take a moment
  $effect(() => {
    const raw = modelStore.rawJson;
    const reloads = wireframeReloadSignal.value;
    const { wireframeDrafts: drafts, editedWireframes: edited, editorId } = modelStore;
    if (raw === '') return;
    let isStale = false;
    const timer = setTimeout(async () => {
      const findings = await findEverything(raw, {
        version: `${editorId} ${reloads}`,
        reloads,
        addressOf: name => modelStore.getWireframePath(name),
        changedOf: address => drafts.get(address)?.text ?? edited[address],
      });
      // The timeline is drawn again only if something has changed
      if (!isStale && JSON.stringify(findings) !== JSON.stringify(modelStore.findings)) modelStore.findings = findings;
    }, 300);
    return () => {
      isStale = true;
      clearTimeout(timer);
    };
  });

  // Another view begins at its top, unless the address names a place in it
  $effect(() => {
    void modelStore.view;
    if (!window.location.hash.includes("/")) window.scrollTo(0, 0);
  });

  // Handle browser back/forward navigation and hash changes
  $effect(() => {
    const handleHashChange = () => {
      modelStore.handleHashChange();
    };

    // Handle initial hash on load
    if (window.location.hash) {
      requestAnimationFrame(() => {
        modelStore.handleHashChange();
      });
    }

    window.addEventListener("popstate", handleHashChange);
    window.addEventListener("hashchange", handleHashChange);
    return () => {
      window.removeEventListener("popstate", handleHashChange);
      window.removeEventListener("hashchange", handleHashChange);
    };
  });
</script>

<div class="sticky-header" bind:this={stickyHeaderEl}>
  <Header onAi={() => folderDialog?.open()} />
  <Navigation />
  {#if modelStore.isPublicMode && !modelStore.folderBefore && !isStartSeen}
    <div class="start">
      <span>
        <b>Your own system?</b> Talk to your AI, and watch it take shape here.
        <span class="promise">Nothing leaves your computer.</span>
      </span>
      <button onclick={() => folderDialog?.open()}>Show me how</button>
      <button class="close" onclick={seeStart} aria-label="Close this hint">✕</button>
    </div>
  {/if}
  {#if modelStore.folderBefore}
    <div class="notice quiet">
      <span>The folder “{modelStore.folderBefore.name}” was open here.</span>
      <button onclick={() => modelStore.reopenFolder()}>Open it again</button>
      <button onclick={() => modelStore.forgetFolderBefore()}>No</button>
    </div>
  {/if}
  {#if modelStore.notice}
    <div class="notice" role="alert">{modelStore.notice}</div>
  {/if}
  {#if modelStore.outside}
    <div class="notice" role="alert">
      <span>The file was changed elsewhere, and there are unsaved changes here.</span>
      <button onclick={() => modelStore.takeOutside()}>Load the file, discard mine</button>
      <button onclick={() => modelStore.keepMine()}>Keep mine</button>
    </div>
  {/if}
</div>

<main>
  {#if !modelStore.loaded}
    <div class="loading">Loading...</div>
  {:else if modelStore.view === 'howto'}
    <HowtoView />
  {:else if !modelStore.isPublicMode && !modelStore.watchedFile}
    <div class="panel">
      <h2>No model here yet</h2>
      {#if modelStore.folder}
        <p>
          A model is a file that ends with <code>.giraflow.json</code>. As soon as there is one in
          “{modelStore.folder.handle.name}”, you see it here.
        </p>
        <p><button onclick={() => folderDialog?.open()}>What to say to your AI</button></p>
      {:else}
        <p>
          A model is a file that ends with <code>.giraflow.json</code>. Create one with <b>+ New</b> at the top, or
          copy an example in the terminal:
        </p>
        <pre>npx giraflow copy-example</pre>
        <p>Then start giraflow again.</p>
      {/if}
    </div>
  {:else if modelStore.view === 'editor'}
    <EditorView />
  {:else if !modelStore.model}
    <div class="panel">
      <h2>This model cannot be shown yet</h2>
      <pre>{modelStore.error ?? modelStore.notice}</pre>
      <button onclick={() => modelStore.setView('editor')}>Open it in the editor</button>
    </div>
  {:else}
    <!-- A model can be wrong in ways that nobody has thought of. Then only this view fails -->
    <svelte:boundary onerror={viewFailed}>
      <!-- Another model begins at its own start -->
      {#key modelStore.editorId}
        {#if modelStore.view === 'timeline'}
          <TimelineView />
        {:else if modelStore.view === 'slice'}
          <SliceView />
        {:else if modelStore.view === 'table'}
          <TableView />
        {/if}
      {/key}
      {#snippet failed(error)}
        <div class="panel">
          <h2>This view cannot show the model</h2>
          <pre>{error instanceof Error ? error.message : String(error)}</pre>
          <button onclick={() => modelStore.setView('editor')}>Open it in the editor</button>
        </div>
      {/snippet}
    </svelte:boundary>

    {#if modelStore.error}
      <div class="error-banner" role="alert">
        The text has an error, so this is the last state without one: {modelStore.error}
      </div>
    {/if}
  {/if}
</main>

<ChangeFeed />
{#if modelStore.isWebVersion}<FolderDialog bind:this={folderDialog} />{/if}

<style>
  .sticky-header {
    position: sticky;
    top: 0;
    z-index: 100;
  }

  main {
    min-height: calc(100vh - var(--page-header-height));
  }

  .panel {
    max-width: 40rem;
    margin: 3rem auto;
    padding: 2rem;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--bg-card);
  }

  .panel h2 {
    margin-bottom: 0.75rem;
  }

  .panel pre {
    margin: 1rem 0;
    padding: 0.75rem 1rem;
    border-radius: 0.5rem;
    background: var(--bg-secondary);
    font-family: var(--font-mono);
    font-size: 0.8rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .notice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    padding: 0.6rem 2rem;
    background: color-mix(in srgb, var(--color-warning) 22%, var(--bg-card));
    font-size: 0.875rem;
  }

  .start {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.7rem 2rem;
    background: #0f172a;
    color: #e2e8f0;
    font-size: 0.95rem;
  }

  .start > span {
    margin-right: auto;
  }

  .start .promise {
    color: #fbbf24;
    font-weight: 600;
  }

  .start button {
    flex: none;
    padding: 0.45rem 1rem;
    border: none;
    border-radius: 0.375rem;
    background: #f59e0b;
    color: #0f172a;
    font: inherit;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
  }

  .start .close {
    padding: 0.45rem;
    background: none;
    color: #94a3b8;
  }

  @media (max-width: 900px) {
    .start {
      gap: 0.6rem;
      padding: 0.7rem 1rem;
      font-size: 0.85rem;
    }
  }

  .notice.quiet {
    background: var(--bg-secondary);
  }

  .panel p + p {
    margin-top: 1rem;
  }

  .panel button,
  .notice button {
    padding: 0.35rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    background: var(--bg-card);
    color: var(--text-primary);
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
  }

  .error-banner {
    position: fixed;
    bottom: 1rem;
    left: 50%;
    transform: translateX(-50%);
    background: var(--text-error);
    color: var(--bg-primary);
    padding: 0.5rem 1rem;
    border-radius: 0.5rem;
    font-size: 0.875rem;
  }

  .loading {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 50vh;
    color: var(--text-secondary);
  }
</style>
