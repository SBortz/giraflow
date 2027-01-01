<script lang="ts">
  import TimelineView from './components/views/TimelineView.svelte';
  import { modelStore } from './stores/model.svelte';
</script>

{#if modelStore.model}
  <TimelineView />
{:else if modelStore.loaded}
  <div class="failed" role="alert">
    <p>This model cannot be shown.</p>
    <p class="why">{modelStore.error ?? modelStore.notice}</p>
  </div>
{/if}

<style>
  :global(:root) {
    --page-header-height: 0px;
  }

  :global(body) {
    overflow: hidden;
  }

  .failed {
    display: grid;
    place-content: center;
    height: 100dvh;
    padding: 2rem;
    text-align: center;
  }

  .why {
    max-width: 34rem;
    margin-top: 0.5rem;
    color: var(--text-secondary);
    overflow-wrap: anywhere;
  }
</style>
