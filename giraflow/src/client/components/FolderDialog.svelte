<!-- Leads step by step to a model that an AI writes and Giraflow shows, in the web version -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { canOpenFolders } from '../lib/local-folder';
  import { modelStore } from '../stores/model.svelte';

  let dialog: HTMLDialogElement;
  let quote = $state<HTMLElement>()!;
  let error = $state('');
  let isCopied = $state(false);
  let isOpen = $state(false);
  /** The text when the waiting began. Null if nobody waits */
  let before = $state<string | null>(null);

  const isPossible = canOpenFolders();
  const sentence =
    `Read ${location.origin}/giraflow-ai-instructions.md. Then let us talk about my system, and write the model ` +
    'step by step, with a wireframe for every actor, into a file in this folder that ends with .giraflow.json.';
  let folderName = $derived(modelStore.folder?.handle.name);

  export function open() {
    error = '';
    isCopied = false;
    before = modelStore.folder ? modelStore.savedRaw : null;
    isOpen = true;
    dialog.showModal();
  }

  // From the landing page
  onMount(() => {
    if (location.hash !== '#start') return;
    history.replaceState(null, '', location.pathname);
    open();
  });

  // The AI has written something: that is what everybody wants to see now
  $effect(() => {
    if (isOpen && before !== null && modelStore.savedRaw !== before && modelStore.model) dialog.close();
  });

  async function choose() {
    error = '';
    try {
      const handle = await window.showDirectoryPicker!({ id: 'giraflow' });
      before = null;
      // Without it, Giraflow only reads, and cannot tell the AI what does not fit
      await handle.requestPermission?.({ mode: 'readwrite' }).catch(() => {});
      await modelStore.openFolder(handle);
      if (modelStore.folder) before = modelStore.savedRaw;
    } catch (e) {
      // Nothing was chosen
      if (e instanceof DOMException && e.name === 'AbortError') return;
      error = `The folder cannot be opened: ${e instanceof Error ? e.message : String(e)}`;
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(sentence);
    } catch {
      // Not allowed: then it is at least selected
      getSelection()?.selectAllChildren(quote);
    }
    isCopied = true;
  }

  /** The step that is next */
  let step = $derived(!modelStore.folder ? 1 : isCopied ? 3 : 2);
</script>

{#snippet number(n: number)}
  <span class="number" aria-hidden="true">{step > n ? '✓' : n}</span>
{/snippet}

<dialog bind:this={dialog} onclose={() => (isOpen = false)} aria-labelledby="talk-to-ai">
  <header>
    <h2 id="talk-to-ai">Talk to your AI, watch it here</h2>
    <p><b>Nothing leaves your computer.</b> Giraflow reads the files here in the browser. It sends them nowhere.</p>
  </header>

  {#if isPossible}
    <ol>
      <li class:now={step === 1} class:done={step > 1}>
        {@render number(1)}
        <h3>Choose a folder</h3>
        {#if folderName}
          <p>Giraflow watches “{folderName}”, and tells your AI in a file there what does not fit together.</p>
          <button onclick={choose}>Choose another one</button>
        {:else}
          <p>A new one for your system, or one with a model in it. The browser asks whether Giraflow may read it, and write into it.</p>
          <button onclick={choose}>Choose a folder</button>
        {/if}
        {#if error}<p class="error" role="alert">{error}</p>{/if}
      </li>
      <li class:now={step === 2} class:done={step > 2}>
        {@render number(2)}
        <h3>Say this to your AI{folderName ? `, in the folder “${folderName}”` : ''}</h3>
        <p>To one that can change files, in the terminal, in your editor or as an app.</p>
        <blockquote bind:this={quote}>{sentence}</blockquote>
        <button onclick={copy}>{isCopied ? 'Copied' : 'Copy'}</button>
      </li>
      <li class:now={step === 3}>
        {@render number(3)}
        <h3>Watch</h3>
        <p role="status">
          {step === 3 ? 'Waiting for the first change. This window closes by itself.' : 'Every change appears here, the moment it is made.'}
        </p>
      </li>
    </ol>
  {:else}
    <div class="other">
      <p>
        This browser cannot watch a folder. <b>Chrome and Edge on a computer can.</b> Or install Giraflow, then every
        browser will do:
      </p>
      <pre>npm install -g giraflow
giraflow copy-ai-instructions
giraflow</pre>
    </div>
  {/if}

  <footer>
    <span>What your AI sends to its maker is up to that AI. One that runs on your computer works just as well.</span>
    <button onclick={() => dialog.close()}>Close</button>
  </footer>
</dialog>

<style>
  dialog {
    width: min(38rem, calc(100vw - 2rem));
    max-height: calc(100dvh - 2rem);
    margin: auto;
    padding: 0;
    border: none;
    border-radius: 0.9rem;
    background: var(--bg-card);
    color: var(--text-primary);
    box-shadow: 0 1rem 3rem rgba(0, 0, 0, 0.25);
    font-size: 0.95rem;
    line-height: 1.5;
  }

  dialog::backdrop {
    background: rgba(26, 29, 38, 0.45);
  }

  header {
    padding: 1.6rem 1.75rem 1.4rem;
    background: #0f172a;
    color: #cbd5e1;
  }

  header h2 {
    margin-bottom: 0.35rem;
    color: white;
    font-size: 1.45rem;
    line-height: 1.2;
  }

  header b {
    color: #fbbf24;
    font-weight: 600;
  }

  ol {
    display: grid;
    gap: 1.4rem;
    margin: 0;
    padding: 1.5rem 1.75rem 0;
    list-style: none;
  }

  li {
    position: relative;
    padding-left: 3rem;
  }

  .number {
    position: absolute;
    left: 0;
    top: -0.15rem;
    display: grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    background: var(--bg-secondary);
    color: var(--text-secondary);
    font-weight: 600;
  }

  .now .number {
    background: #f59e0b;
    color: #0f172a;
  }

  .done .number {
    background: var(--color-success);
    color: #0f172a;
  }

  h3 {
    font-size: 1.05rem;
  }

  li p,
  .other p {
    color: var(--text-secondary);
  }

  .error {
    margin-top: 0.5rem;
    color: var(--text-error);
  }

  blockquote,
  pre {
    margin: 0.5rem 0 0;
    padding: 0.75rem 1rem;
    border-radius: 0.5rem;
    background: var(--bg-secondary);
    font-family: var(--font-mono);
    font-size: 0.82rem;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  button {
    margin-top: 0.6rem;
    padding: 0.5rem 1rem;
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    background: var(--bg-card);
    color: var(--text-primary);
    font: inherit;
    font-size: 0.875rem;
    cursor: pointer;
  }

  .now button {
    border-color: var(--text-command);
    background: var(--text-command);
    color: white;
    font-weight: 600;
  }

  .other {
    padding: 1.5rem 1.75rem 0;
  }

  footer {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 1.5rem;
    padding: 1.25rem 1.75rem 1.5rem;
    color: var(--text-secondary);
    font-size: 0.82rem;
  }

  footer button {
    flex: none;
  }
</style>
