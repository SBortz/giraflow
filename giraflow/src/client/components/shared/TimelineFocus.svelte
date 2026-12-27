<!-- Which item is shown alone, and the way to its other places and back -->
<script lang="ts">
  import type { TimelineItem } from '../../lib/models';
  import { modelStore } from '../../stores/model.svelte';

  let { items }: { items: TimelineItem[] } = $props();

  let focused = $derived(items.find(i => i.id === modelStore.focusId));
  let places = $derived(
    items.filter(i => i.element.type === focused?.element.type && i.element.name === focused?.element.name)
  );
  let index = $derived(places.findIndex(i => i.id === focused?.id));
</script>

{#if focused}
  <div class="focus {focused.element.type}">
    {#if places.length > 1}
      <button onclick={() => (modelStore.focusId = places[index - 1].id)} disabled={index === 0} title="The place before">‹</button>
    {/if}
    <span>{focused.element.name} @{focused.element.tick}</span>
    {#if places.length > 1}
      <button
        onclick={() => (modelStore.focusId = places[index + 1].id)}
        disabled={index === places.length - 1}
        title="The next place">›</button
      >
    {/if}
    <button onclick={() => (modelStore.focusId = null)} title="Back to everything" aria-label="Back to everything">✕</button>
  </div>
{/if}

<style>
  .focus {
    display: flex;
    align-items: center;
    min-width: 0;
    height: 1.75rem;
    padding: 0 0.25rem;
    border-radius: 0.375rem;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--text-primary);
  }

  .focus.event { background: color-mix(in srgb, var(--color-event) 35%, var(--bg-card)); }
  .focus.state { background: color-mix(in srgb, var(--color-state) 40%, var(--bg-card)); }
  .focus.command { background: color-mix(in srgb, var(--color-command) 35%, var(--bg-card)); }
  .focus.actor { background: color-mix(in srgb, var(--color-actor) 25%, var(--bg-card)); }

  span {
    overflow: hidden;
    padding: 0 0.35rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  button {
    padding: 0 0.4rem;
    border: none;
    background: none;
    color: inherit;
    font-size: 1rem;
    line-height: 1;
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.3;
    cursor: default;
  }
</style>
