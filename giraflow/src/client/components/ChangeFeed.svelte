<!-- What somebody else is changing right now, for example an AI. It appears with the first change and goes by itself -->
<script lang="ts">
  import { modelStore } from '../stores/model.svelte';

  const SHOWN = 6;
  const VISIBLE_MS = 30_000;

  let isVisible = $state(false);
  let isHeld = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let list = $derived(modelStore.changes.slice(0, SHOWN));

  function hideLater() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (isHeld) hideLater();
      else isVisible = false;
    }, VISIBLE_MS);
  }

  $effect(() => {
    if (modelStore.changes.length === 0) {
      isVisible = false;
      return;
    }
    isVisible = true;
    hideLater();
  });

  const signs = { new: '+', changed: '~', removed: '−' };
  const symbols = { event: '●', state: '◆', command: '▶', actor: '○' };
</script>

{#if isVisible}
  <aside
    aria-label="Changes in the file"
    onpointerenter={() => (isHeld = true)}
    onpointerleave={() => (isHeld = false)}
  >
    <header>
      <h2>Just changed</h2>
      <label title="The timeline goes to where something changes">
        <input
          type="checkbox"
          checked={modelStore.isFollowing}
          onchange={e => modelStore.setFollowing(e.currentTarget.checked)}
        />
        Follow
      </label>
      <button class="close" onclick={() => (isVisible = false)} aria-label="Close the list of changes">✕</button>
    </header>
    <ul>
      {#each list as { id, kind, element, what } (id)}
        <li>
          <button disabled={kind === 'removed'} onclick={() => modelStore.goToElement(element)}>
            <span class="sign {kind}">{signs[kind]}</span>
            <span class={element.type}>{symbols[element.type]} {element.name}</span>
            <small>{kind === 'removed' ? 'removed' : what.length > 0 ? what.join(', ') : `@${element.tick}`}</small>
          </button>
        </li>
      {/each}
    </ul>
    {#if modelStore.changes.length > SHOWN}
      <p>and {modelStore.changes.length - SHOWN} more</p>
    {/if}
  </aside>
{/if}

<style>
  aside {
    position: fixed;
    bottom: 1rem;
    left: 1rem;
    z-index: 90;
    width: min(21rem, calc(100vw - 2rem));
    padding: 0.75rem;
    border-radius: 0.75rem;
    background: var(--bg-card);
    box-shadow: 0 0.5rem 2rem rgba(26, 29, 38, 0.2);
    font-size: 0.8rem;
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 0.35rem;
  }

  h2 {
    flex: 1;
    font-size: 0.8rem;
    font-weight: 600;
  }

  label {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    cursor: pointer;
  }

  .close {
    border: none;
    background: none;
    color: var(--text-secondary);
    cursor: pointer;
  }

  ul {
    list-style: none;
  }

  li {
    animation: arrive 0.35s ease-out;
  }

  li button {
    display: flex;
    align-items: baseline;
    gap: 0.4rem;
    width: 100%;
    padding: 0.2rem 0.3rem;
    border: none;
    border-radius: 0.35rem;
    background: none;
    font-size: 0.8rem;
    text-align: left;
    cursor: pointer;
  }

  li button:not(:disabled):hover {
    background: var(--bg-secondary);
  }

  li button:disabled {
    cursor: default;
    text-decoration: line-through;
  }

  .sign {
    width: 0.8rem;
    font-family: var(--font-mono);
    font-weight: 600;
  }

  .sign.new { color: var(--text-success); }
  .sign.changed { color: var(--text-warning); }
  .sign.removed { color: var(--text-error); }

  .event { color: var(--text-event); }
  .state { color: var(--text-state); }
  .command { color: var(--text-command); }
  .actor { color: var(--text-secondary); }

  small,
  p {
    color: var(--text-secondary);
  }

  p {
    padding: 0.2rem 0.3rem 0;
  }

  @keyframes arrive {
    from {
      opacity: 0;
      transform: translateY(-0.5rem);
    }
  }
</style>
