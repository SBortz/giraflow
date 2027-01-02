<script lang="ts">
  import type { Snippet } from 'svelte';
  import { modelStore } from '../../stores/model.svelte';
  import Legend from './Legend.svelte';

  interface Props {
    count: number;
    totalCount?: number;
    countLabel: string;
    children?: Snippet;
  }

  let { count, totalCount, countLabel, children }: Props = $props();
</script>

<header class="timeline-header" class:embedded={modelStore.embedded}>
  {#if modelStore.embedded}
    <h2 class="name">{modelStore.model?.name}</h2>
  {:else}
    <h2>Timeline</h2>
    <span class="header-count">{count}{totalCount !== undefined && totalCount !== count ? ` of ${totalCount}` : ''} {countLabel}</span>
  {/if}
  <!-- On a phone it is in the How-To -->
  <div class="legend"><Legend /></div>
  {#if children}
    <div class="header-controls">
      {@render children()}
      {#if modelStore.embedded}
        <a class="ctrl-btn" href={location.href} target="_blank" title="Open it large" aria-label="Open it large">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 4h6v6M20 4l-8 8M10 4H4v16h16v-6" /></svg>
        </a>
      {/if}
    </div>
  {/if}
</header>

<style>
  .timeline-header {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.5rem 2rem;
    border-bottom: 1px solid var(--border);
    font-family: var(--font-mono);
    background: var(--bg-primary, #f9fafb);
  }

  .timeline-header h2 {
    font-size: 1.25rem;
    font-weight: 600;
    line-height: 1;
    margin: 0;
  }

  .timeline-header .name {
    min-width: 0;
    overflow: hidden;
    font-size: 1rem;
    line-height: 1.4;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .header-count {
    font-size: 0.85rem;
    line-height: 1;
    color: var(--text-secondary);
  }

  .header-controls {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  /* Shared button styles for controls passed as children */
  .header-controls :global(.ctrl-btn) {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    background: var(--bg-card);
    color: var(--text-secondary);
    cursor: pointer;
    font-size: 0.75rem;
    transition: all 0.15s;
  }

  .header-controls :global(.ctrl-btn svg) {
    width: 14px;
    height: 14px;
  }

  .header-controls :global(.ctrl-btn:hover) {
    background: var(--bg-secondary);
    color: var(--text-primary);
  }

  .header-controls :global(.ctrl-btn.active) {
    background: var(--fill-command);
    color: white;
    border-color: var(--fill-command);
  }

  /* Grouped toggle styles */
  .header-controls :global(.toggle-group) {
    display: flex;
  }

  .header-controls :global(.toggle-group .ctrl-btn) {
    border-radius: 0;
  }

  .header-controls :global(.toggle-group .ctrl-btn:not(:last-child)) {
    border-right: none;
  }

  .header-controls :global(.toggle-group .ctrl-btn:first-child) {
    border-radius: 0.375rem 0 0 0.375rem;
  }

  .header-controls :global(.toggle-group .ctrl-btn:last-child) {
    border-radius: 0 0.375rem 0.375rem 0;
  }

  .header-controls :global(.ctrl-btn:disabled) {
    opacity: 0.4;
    cursor: default;
  }

  .header-controls :global(.story) {
    gap: 0.3rem;
    width: auto;
    padding: 0 0.7rem 0 0.5rem;
    background: var(--fill-command);
    border-color: var(--fill-command);
    color: white;
  }

  .header-controls :global(.story:hover) {
    background: var(--fill-command);
    color: white;
    opacity: 0.9;
  }

  .header-controls :global(.fit) {
    width: auto;
    padding: 0 0.6rem;
    font-size: 0.75rem;
  }

  /* A finger needs more room than a mouse */
  @media (pointer: coarse) {
    .header-controls :global(.ctrl-btn) {
      min-width: 2.25rem;
      height: 2.25rem;
    }
  }

  @media (max-width: 900px) {
    .timeline-header {
      padding: 0.5rem 1rem;
      gap: 0.5rem;
    }

    .header-controls {
      flex-wrap: wrap;
    }

    /* The tab says it already */
    .timeline-header h2:not(.name),
    .header-count {
      display: none;
    }
  }

  @media (max-width: 600px) {
    .legend {
      display: none;
    }

    /* Two fingers do the same, and there is little room */
    .embedded :global(.toggle-group) {
      display: none;
    }

    .embedded .header-controls {
      flex-wrap: nowrap;
      flex-shrink: 0;
    }
  }
</style>
