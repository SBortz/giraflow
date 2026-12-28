<!-- The timeline as a plain list. Whoever hears the page instead of seeing it gets it always, everybody else only if
     their browser cannot show the timeline in space -->
<script lang="ts">
  import type { TimelineItem, TimelineViewModel } from '../../lib/models';

  interface Props {
    viewModel: TimelineViewModel;
    currentId: string | null;
    isVisible: boolean;
    onChoose: (item: TimelineItem) => void;
  }

  let { viewModel, currentId, isVisible, onChoose }: Props = $props();

  const symbols = { event: '●', state: '◆', command: '▶', actor: '○' };
  const kinds = { event: 'Event', state: 'View', command: 'Command', actor: 'Actor' };

  let root = $state<HTMLElement>();
  let parts = $derived(
    viewModel.chapters.length > 0 ? viewModel.chapters : [{ id: 'all', number: 0, chapter: null, items: viewModel.items }]
  );

  $effect(() => {
    if (isVisible && currentId) root?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  });
</script>

<section class="timeline-list" class:spoken={!isVisible} aria-label="All elements" bind:this={root}>
  {#if isVisible}<p>This browser cannot show the timeline in space, so here it is as a list.</p>{/if}
  {#each parts as { id, number, chapter, items } (id)}
    {#if chapter}
      <h3>{number} {chapter.name}</h3>
      {#if chapter.note}<p>{chapter.note}</p>{/if}
    {/if}
    <ol>
      {#each items as item (item.id)}
        {@const { type, name, tick } = item.element}
        <li>
          <button
            class={type}
            aria-current={item.id === currentId ? 'step' : undefined}
            tabindex={isVisible ? 0 : -1}
            onclick={() => onChoose(item)}
          >
            <span aria-hidden="true">{symbols[type]}</span>
            <span class="kind">{kinds[type]}</span>
            {name}
            <small>@{tick}</small>
          </button>
        </li>
      {/each}
    </ol>
  {/each}
</section>

<style>
  section {
    position: absolute;
    inset: 0;
    overflow-y: auto;
    padding: 1rem 2rem;
    background: var(--bg-primary);
    font-family: var(--font-sans);
  }

  .spoken {
    inset: auto;
    width: 1px;
    height: 1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
  }

  h3 {
    margin: 1.2rem 0 0.4rem;
    padding: 0.5rem 0.9rem;
    border-radius: 0.5rem;
    background: var(--color-chapter);
    color: white;
    font-size: 1rem;
  }

  p {
    margin: 0 0.9rem 0.5rem;
    color: var(--text-secondary);
  }

  ol {
    list-style: none;
  }

  button {
    width: 100%;
    padding: 0.45rem 0.9rem;
    border: none;
    border-radius: 0.4rem;
    background: none;
    font: inherit;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }

  button:hover {
    background: var(--bg-secondary);
  }

  button[aria-current] {
    background: var(--bg-chapter);
  }

  .kind {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  small {
    color: var(--text-secondary);
    font-weight: 400;
  }
</style>
