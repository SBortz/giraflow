<script lang="ts">
  import type { Orientation } from '../../lib/types';

  let { orientation, onChoose }: { orientation: Orientation; onChoose: (next: Orientation) => void } = $props();

  const choices: { id: Orientation; title: string; path?: string }[] = [
    { id: 'vertical', title: 'Vertical (time runs down)', path: 'M12 4v16M8 16l4 4 4-4' },
    { id: 'horizontal', title: 'Horizontal (time runs right)', path: 'M4 12h16M16 8l4 4-4 4' },
    { id: '3d', title: 'In space, with all connections' },
  ];
</script>

<div class="toggle-group">
  {#each choices as { id, title, path }}
    <button class="ctrl-btn" class:active={orientation === id} onclick={() => onChoose(id)} {title}>
      {#if path}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d={path} stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      {:else}
        3D
      {/if}
    </button>
  {/each}
</div>
