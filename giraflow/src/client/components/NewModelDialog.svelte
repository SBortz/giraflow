<script lang="ts">
  interface Props {
    /** Throws with a message for the user if it does not work */
    onCreate: (name: string) => Promise<void> | void;
  }

  let { onCreate }: Props = $props();

  let dialog: HTMLDialogElement;
  let name = $state('');
  let error = $state('');

  export function open() {
    name = '';
    error = '';
    dialog.showModal();
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    try {
      await onCreate(name.trim());
      dialog.close();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<dialog bind:this={dialog} aria-labelledby="new-model">
  <form onsubmit={submit}>
    <h2 id="new-model">New model</h2>
    <label>
      Name
      <!-- svelte-ignore a11y_autofocus -->
      <input bind:value={name} autofocus autocomplete="off" placeholder="Online Shop" />
    </label>
    {#if error}<p role="alert">{error}</p>{/if}
    <div class="buttons">
      <button type="button" onclick={() => dialog.close()}>Cancel</button>
      <button type="submit" class="primary" disabled={!name.trim()}>Create</button>
    </div>
  </form>
</dialog>

<style>
  dialog {
    width: min(24rem, calc(100vw - 2rem));
    margin: auto;
    padding: 1.5rem;
    border: none;
    border-radius: 0.75rem;
    background: var(--bg-card);
    color: var(--text-primary);
    box-shadow: 0 1rem 3rem rgba(0, 0, 0, 0.25);
  }

  dialog::backdrop {
    background: rgba(26, 29, 38, 0.4);
  }

  h2 {
    margin-bottom: 1rem;
    font-size: 1.1rem;
  }

  label {
    display: grid;
    gap: 0.25rem;
    font-size: 0.8rem;
    color: var(--text-secondary);
  }

  input {
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    font-size: 1rem;
    color: var(--text-primary);
  }

  p {
    margin-top: 0.5rem;
    font-size: 0.85rem;
    color: var(--text-error);
  }

  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 1.25rem;
  }

  .buttons button {
    padding: 0.5rem 1rem;
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    background: var(--bg-card);
    color: var(--text-primary);
    font-size: 0.875rem;
    cursor: pointer;
  }

  .buttons .primary {
    border-color: var(--fill-command);
    background: var(--fill-command);
    color: white;
  }

  .buttons .primary:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
</style>
