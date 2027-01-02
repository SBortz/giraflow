<!-- The story as a film that the page around it plays: all chapters with their steps, and where it is now. A click goes there -->
<script lang="ts">
  import type { ChapterPart } from '../../lib/models';
  import { tellPage } from '../../lib/steering';

  interface Props {
    chapters: ChapterPart[];
    /** All steps, in the order of the story */
    steps: { id: string; element: { name: string } }[];
    current: string;
    isPlaying: boolean;
    onStep: (id: string) => void;
  }

  let { chapters, steps, current, isPlaying = $bindable(), onStep }: Props = $props();

  let index = $derived(Math.max(0, steps.findIndex(s => s.id === current)));
  let isLast = $derived(index === steps.length - 1);
  let parts = $derived(chapters.length > 0 ? chapters : [{ id: 'all', number: 0, chapter: null, items: steps }]);

  const go = (to: number) => onStep(steps[Math.max(0, Math.min(steps.length - 1, to))].id);

  function toggle() {
    if (!isPlaying && isLast) go(0);
    isPlaying = !isPlaying;
    tellPage(isPlaying ? 'play' : 'pause');
  }

  function handleKeydown(e: KeyboardEvent) {
    const action = { ' ': toggle, ArrowRight: () => go(index + 1), ArrowLeft: () => go(index - 1), Home: () => go(0), End: () => go(steps.length) }[e.key];
    if (!action) return;
    // Before the timeline, which uses the same keys
    e.preventDefault();
    e.stopImmediatePropagation();
    action();
  }
</script>

<svelte:window onkeydowncapture={handleKeydown} />

<nav aria-label="Story">
  <button onclick={() => go(index - 1)} disabled={index === 0} aria-label="The step before">‹</button>
  <button class="play" onclick={toggle} aria-label={isPlaying ? 'Pause' : 'Go on'}>
    <svg viewBox="0 0 24 24" fill="currentColor"><path d={isPlaying ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5l12 7-12 7z'} /></svg>
  </button>
  <button onclick={() => go(index + 1)} disabled={isLast} aria-label="The next step">›</button>
  <ol>
    {#each parts as { id, number, chapter, items } (id)}
      {@const isNow = items.some(i => i.id === current)}
      <li style="flex-grow: {items.length}" class:now={isNow}>
        <button class="chapter" onclick={() => onStep(items[0].id)} title={chapter?.note ?? ''} aria-label={chapter ? `Chapter ${number}: ${chapter.name}` : 'The whole story'}>
          {#if chapter}<b>{number}</b> <span>{chapter.name}</span>{/if}
        </button>
        <div class="steps">
          {#each items as item (item.id)}
            {@const place = steps.findIndex(s => s.id === item.id)}
            <button
              class:done={place <= index}
              onclick={() => onStep(item.id)}
              aria-label="Step {place + 1}: {steps[place]?.element.name}"
              aria-current={item.id === current ? 'step' : undefined}
              title={steps[place]?.element.name}
            ></button>
          {/each}
        </div>
      </li>
    {/each}
  </ol>
</nav>

<style>
  nav {
    display: flex;
    align-items: center;
    gap: 0.15rem;
    height: var(--page-header-height);
    padding: 0 0.6rem;
    background: var(--bg-card);
    font-family: var(--font-sans);
  }

  button {
    flex: none;
    width: 2rem;
    height: 2rem;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text-primary);
    font: 1.3rem/1 var(--font-sans);
    cursor: pointer;
  }

  button:hover:not(:disabled) {
    background: var(--bg-secondary);
  }

  button:disabled {
    opacity: 0.3;
    cursor: default;
  }

  .play {
    padding: 0.4rem;
    background: var(--fill-command);
    color: white;
  }

  .play:hover:not(:disabled) {
    background: var(--fill-command);
    opacity: 0.9;
  }

  ol {
    display: flex;
    flex: 1;
    gap: 0.5rem;
    min-width: 0;
    margin-left: 0.6rem;
    list-style: none;
  }

  li {
    flex-basis: 0;
    min-width: 0;
  }

  .chapter {
    display: block;
    width: 100%;
    height: 1.5rem;
    overflow: hidden;
    border-radius: 0.3rem;
    color: var(--text-secondary);
    font: 600 0.85rem/1.5rem var(--font-sans);
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .now .chapter {
    color: var(--text-primary);
  }

  .chapter b {
    color: var(--text-chapter);
  }

  .steps {
    display: flex;
    gap: 2px;
  }

  /* Higher than it looks, for a finger */
  .steps button {
    flex: 1;
    width: auto;
    min-width: 0;
    height: 0.9rem;
    border: solid transparent;
    border-width: 0.25rem 0 0.35rem;
    border-radius: 0;
    background: var(--border) padding-box;
  }

  .steps button:hover:not(:disabled) {
    background: var(--text-secondary) padding-box;
  }

  .steps button.done {
    background: var(--color-chapter) padding-box;
  }

  .steps button[aria-current] {
    border-width: 0.1rem 0 0.2rem;
  }

  @media (max-width: 600px) {
    li:not(.now) .chapter span {
      display: none;
    }

    li.now {
      flex-basis: 4.5rem;
    }
  }
</style>
