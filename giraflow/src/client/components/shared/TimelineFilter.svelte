<!-- Shows only the part that somebody has in the flow. The same for all kinds of the timeline -->
<script lang="ts">
  import { modelStore } from '../../stores/model.svelte';
  import { type Part, partKey } from '../../lib/models';

  let { parts }: { parts: Part[] } = $props();

  let isOpen = $state(false);
  let root = $state<HTMLDivElement>();
  let chosen = $derived(parts.filter(p => modelStore.timelineFilter.has(partKey(p))));
  let groups = $derived(
    [
      { title: 'Roles', kind: 'role' },
      { title: 'Actors', kind: 'actor' },
      { title: 'Systems', kind: 'system' },
    ]
      .map(group => ({ ...group, parts: parts.filter(p => p.kind === group.kind) }))
      .filter(group => group.parts.length > 0)
  );

  function toggle(part: Part) {
    const filter = new Set(chosen.map(partKey));
    if (!filter.delete(partKey(part))) filter.add(partKey(part));
    modelStore.timelineFilter = filter;
  }
</script>

<svelte:window
  onpointerdown={e => {
    if (!root?.contains(e.target as Node)) isOpen = false;
  }}
  onkeydown={e => {
    if (e.key === 'Escape') isOpen = false;
  }}
/>

{#if parts.length > 1}
  <div class="filter" bind:this={root}>
    <button
      class="ctrl-btn filter-button"
      class:active={chosen.length > 0}
      aria-expanded={isOpen}
      onclick={() => (isOpen = !isOpen)}
      title="Show only the part of a role or a system"
    >
      {chosen.length === 0 ? 'Filter' : chosen.length === 1 ? chosen[0].name : `${chosen.length} parts`}
    </button>
    {#if isOpen}
      <div class="panel">
        <p>Only what they see, what they do, and what comes of it</p>
        {#each groups as { title, parts: group }}
          <h3>{title}</h3>
          <div class="chips">
            {#each group as part}
              <button aria-pressed={chosen.includes(part)} onclick={() => toggle(part)}>{part.name}</button>
            {/each}
          </div>
        {/each}
        {#if chosen.length > 0}
          <button class="all" onclick={() => (modelStore.timelineFilter = new Set())}>Show everything</button>
        {/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  .filter {
    position: relative;
  }

  .filter .filter-button {
    width: auto;
    max-width: 10rem;
    padding: 0 0.6rem;
    font-size: 0.75rem;
    white-space: nowrap;
  }

  .panel {
    position: absolute;
    top: calc(100% + 0.4rem);
    right: 0;
    z-index: 50;
    width: min(20rem, calc(100vw - 2rem));
    max-height: 60vh;
    overflow-y: auto;
    padding: 1rem;
    border-radius: 0.6rem;
    background: var(--bg-card);
    box-shadow: 0 0.5rem 2rem rgba(26, 29, 38, 0.2);
    font-family: var(--font-sans);
    font-size: 0.8rem;
  }

  p {
    color: var(--text-secondary);
  }

  h3 {
    margin: 0.75rem 0 0.35rem;
    font-size: 0.75rem;
    font-weight: 600;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .chips button,
  .all {
    padding: 0.3rem 0.7rem;
    border: 1px solid var(--border);
    border-radius: 1rem;
    background: var(--bg-card);
    color: var(--text-primary);
    font-size: 0.8rem;
    cursor: pointer;
  }

  .chips button[aria-pressed='true'] {
    border-color: var(--text-command);
    background: var(--text-command);
    color: white;
  }

  .all {
    margin-top: 1rem;
    border-radius: 0.375rem;
  }

  @media (max-width: 900px) {
    .panel {
      position: fixed;
      top: auto;
      right: 1rem;
    }
  }
</style>
