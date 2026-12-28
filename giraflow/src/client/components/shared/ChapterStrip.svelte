<!-- The names of the chapters above the timeline. Each one stays in sight as long as something of its chapter is -->
<script lang="ts">
  import type { ChapterPart } from '../../lib/models';

  interface Props {
    chapters: ChapterPart[];
    /** Where they are now, in pixels from the left */
    spans: { from: number; to: number }[];
    width: number;
    /** The one that is told or read now */
    currentId: string | null;
    onChoose: (index: number) => void;
  }

  let { chapters, spans, width, currentId, onChoose }: Props = $props();

  const GAP = 2;
  /** For the number alone */
  const NARROW = 56;

  let shown = $derived(
    chapters.flatMap(({ id, chapter }, index) => {
      const span = spans[index];
      if (!chapter || !span) return [];
      const left = Math.max(0, span.from) + GAP;
      const right = Math.min(width, span.to) - GAP;
      return right - left < 12 ? [] : [{ id, chapter, index, left, width: right - left }];
    })
  );
  const isFirstNamed = $derived(chapters[0]?.chapter !== null);
</script>

<nav aria-label="Chapters">
  {#each shown as { id, chapter, index, left, width: ownWidth } (id)}
    <button
      class:current={id === currentId}
      class:other={currentId !== null && id !== currentId}
      style="left: {left}px; width: {ownWidth}px"
      onclick={() => onChoose(index)}
      title={chapter.note ? `${chapter.name}: ${chapter.note}` : chapter.name}
    >
      <b>{index + (isFirstNamed ? 1 : 0)}</b>
      {#if ownWidth > NARROW}<span>{chapter.name}</span>{/if}
    </button>
  {/each}
</nav>

<style>
  nav {
    position: absolute;
    inset: 0 0 auto;
    height: 2.4rem;
    overflow: hidden;
    pointer-events: none;
  }

  button {
    position: absolute;
    top: 0.4rem;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    height: 2rem;
    padding: 0 0.5rem;
    overflow: hidden;
    border: none;
    border-radius: 0.5rem;
    background: var(--color-chapter);
    color: white;
    font: 600 0.85rem var(--font-sans);
    white-space: nowrap;
    cursor: pointer;
    pointer-events: auto;
  }

  button.other {
    background: var(--bg-chapter);
    color: var(--text-chapter);
  }

  button:hover {
    background: var(--text-chapter);
    color: white;
  }

  b {
    flex: none;
    opacity: 0.7;
    font-weight: 600;
  }

  span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
