<!-- Finds an element, or shows only the part that somebody has in the flow. The same for all kinds of the timeline -->
<script lang="ts">
  import { modelStore } from '../../stores/model.svelte';
  import { type Part, partKey, type TimelineItem } from '../../lib/models';

  interface Props {
    parts: Part[];
    items: TimelineItem[];
  }

  let { parts, items }: Props = $props();

  const symbols = { event: '●', state: '◆', command: '▶', actor: '○' };
  const SHOWN = 8;
  let wanted = $state('');
  let found = $derived.by(() => {
    const word = wanted.trim().toLowerCase();
    return word === '' ? [] : items.filter(({ element }) => element.name.toLowerCase().includes(word));
  });

  function go(item: TimelineItem) {
    isOpen = false;
    wanted = '';
    modelStore.goToElement(item.element);
  }

  let isOpen = $state(false);
  let root = $state<HTMLDivElement>();
  let chosen = $derived(parts.filter(p => modelStore.timelineFilter.has(partKey(p))));
  let groups = $derived(
    [
      { title: 'Chapters', kind: 'chapter' },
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
    // The arrow keys belong to the timeline, which may open something in this place
    if (e.key === 'Escape' || (e.key.startsWith('Arrow') && !root?.contains(e.target as Node))) isOpen = false;
  }}
/>

{#if items.length > 0}
  <div class="filter" bind:this={root}>
    <button
      class="ctrl-btn filter-button"
      class:active={chosen.length > 0}
      aria-expanded={isOpen}
      onclick={() => (isOpen = !isOpen)}
      title="Find something, or show only the part of a role or a system"
    >
      {chosen.length === 0 ? 'Find, filter' : chosen.length === 1 ? chosen[0].name : `${chosen.length} parts`}
    </button>
    {#if isOpen}
      <div class="panel">
        <form
          onsubmit={e => {
            e.preventDefault();
            if (found[0]) go(found[0]);
          }}
        >
          <input bind:value={wanted} placeholder="Find by name" aria-label="Find by name" autocomplete="off" {@attach input => input.focus()} />
        </form>
        {#if wanted.trim() !== ''}
          <ul>
            {#each found.slice(0, SHOWN) as item (item.id)}
              <li>
                <button onclick={() => go(item)}>
                  <span class={item.element.type}>{symbols[item.element.type]} {item.element.name}</span>
                  <small>@{item.element.tick}</small>
                </button>
              </li>
            {:else}
              <li>Nothing has this name</li>
            {/each}
            {#if found.length > SHOWN}<li>and {found.length - SHOWN} more</li>{/if}
          </ul>
        {:else if parts.length > 1}
        <h3>Show only a chapter, or what somebody sees, does, and what comes of it</h3>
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
        {/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  .filter {
    position: relative;
  }

  .filter .filter-button.ctrl-btn {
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

  input {
    width: 100%;
    padding: 0.5rem 0.7rem;
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    background: var(--bg-primary);
    color: var(--text-primary);
    font-size: 1rem;
  }

  ul {
    margin-top: 0.5rem;
    list-style: none;
  }

  li {
    color: var(--text-secondary);
  }

  li button {
    width: 100%;
    padding: 0.3rem 0.4rem;
    border: none;
    border-radius: 0.3rem;
    background: none;
    font-size: 0.8rem;
    text-align: left;
    cursor: pointer;
  }

  li button:hover {
    background: var(--bg-secondary);
  }

  .event { color: var(--text-event); }
  .state { color: var(--text-state); }
  .command { color: var(--text-command); }
  .actor { color: var(--text-secondary); }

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
    border-color: var(--fill-command);
    background: var(--fill-command);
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
