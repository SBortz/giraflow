<!-- Tells the timeline step by step. What is told now is marked in the timeline above -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import type { StoryStep } from '../../lib/story';

  interface Props {
    steps: StoryStep[];
    /** Of the step that is told now */
    current: string;
    onStep: (id: string) => void;
    onClose: () => void;
    /** Somebody has moved the timeline, and wants to look around */
    isInterrupted: boolean;
  }

  let { steps, current, onStep, onClose, isInterrupted = $bindable() }: Props = $props();

  let isPlaying = $state(true);
  let index = $derived(Math.max(0, steps.findIndex(s => s.id === current)));
  let step = $derived(steps[index]);
  let isLast = $derived(index === steps.length - 1);
  let playButton = $state<HTMLButtonElement>();

  onMount(() => playButton?.focus({ preventScroll: true }));

  $effect(() => {
    if (isInterrupted) isPlaying = false;
  });

  $effect(() => {
    if (!isPlaying || !step) return;
    const { duration } = step;
    const timer = setTimeout(() => {
      if (untrack(() => isLast)) isPlaying = false;
      else go(1);
    }, duration);
    return () => clearTimeout(timer);
  });

  function go(by: number) {
    const next = steps[Math.max(0, Math.min(steps.length - 1, index + by))];
    if (next && next.id !== current) onStep(next.id);
  }

  /** Whoever turns the pages sets the pace too */
  function turnPage(by: number) {
    isPlaying = false;
    isInterrupted = false;
    go(by);
  }

  /** One finger, from side to side. Null if it is something else */
  let swipe: { x: number; y: number } | null = null;
  const SWIPE = 45;

  function touchStart(e: TouchEvent) {
    const isElsewhere = !!(e.target as HTMLElement).closest?.('button, input, header, .sticky-header');
    const [finger] = e.touches;
    swipe = e.touches.length === 1 && !isElsewhere ? { x: finger.clientX, y: finger.clientY } : null;
  }

  function touchEnd(e: TouchEvent) {
    if (!swipe || e.touches.length > 0) return;
    const [finger] = e.changedTouches;
    const [x, y] = [finger.clientX - swipe.x, finger.clientY - swipe.y];
    const isSwipe = Math.abs(x) > SWIPE && Math.abs(x) > 1.5 * Math.abs(y);
    swipe = null;
    if (isSwipe) turnPage(x < 0 ? 1 : -1);
  }

  function toggle() {
    isInterrupted = false;
    if (!isPlaying && isLast) onStep(steps[0].id);
    // Also when it goes on, to come back from where somebody has looked around
    else if (!isPlaying) onStep(current);
    isPlaying = !isPlaying;
  }

  function handleKeydown(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest?.('input, textarea, select, .cm-editor')) return;
    const action = {
      ' ': toggle,
      ArrowRight: () => turnPage(1),
      ArrowDown: () => turnPage(1),
      PageDown: () => turnPage(1),
      ArrowLeft: () => turnPage(-1),
      ArrowUp: () => turnPage(-1),
      PageUp: () => turnPage(-1),
      Home: () => turnPage(-steps.length),
      End: () => turnPage(steps.length),
      Escape: onClose,
    }[e.key];
    if (!action) return;
    // Before the timeline, which uses the same keys
    e.preventDefault();
    e.stopImmediatePropagation();
    action();
  }
</script>

<svelte:window onkeydowncapture={handleKeydown} ontouchstart={touchStart} ontouchend={touchEnd} ontouchcancel={() => (swipe = null)} />

{#if step}
  <section aria-label="Story">
    <div class="progress" aria-hidden="true">
      <span style="width: {((index + 1) / steps.length) * 100}%"></span>
    </div>
    {#if step.chapter}
      {#key step.id}
        <div class="chapter">
          <h3><span>{step.chapter.number}</span> {step.chapter.name}</h3>
          {#if step.chapter.note}<p>{step.chapter.note}</p>{/if}
        </div>
      {/key}
    {/if}
    <!-- Somebody who cannot see the stage hears the name too -->
    <p aria-live="polite" class:empty={!step.text}>
      <span class="spoken">{step.element.name}.</span>
      {#key step.id}<span class="text">{step.text}</span>{/key}
    </p>
    <div class="controls">
      <button onclick={() => turnPage(-1)} disabled={index === 0} aria-label="The step before">‹</button>
      <button class="play" bind:this={playButton} onclick={toggle} aria-label={isPlaying ? 'Pause' : 'Go on'}>
        {#if isPlaying}
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
        {:else if isLast}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"
            ><path d="M5 12a7 7 0 1 0 2.2-5.1M7 3v4h4" /></svg
          >
        {:else}
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l12 7-12 7z" /></svg>
        {/if}
      </button>
      <button onclick={() => turnPage(1)} disabled={isLast} aria-label="The next step">›</button>
      <small>{index + 1} / {steps.length}</small>
      <small class="keys" aria-hidden="true"><kbd>←</kbd> <kbd>→</kbd> <kbd>space</kbd></small>
      <small class="swipe" aria-hidden="true">swipe</small>
      <button onclick={onClose} aria-label="End the story">✕</button>
    </div>
  </section>
{/if}

<style>
  section {
    position: fixed;
    bottom: 1rem;
    left: 50%;
    z-index: 95;
    width: max-content;
    max-width: min(52rem, calc(100vw - 2rem));
    transform: translateX(-50%);
    overflow: hidden;
    padding: 0.7rem 0.9rem 0.5rem;
    border-radius: 1rem;
    background: var(--bg-card);
    box-shadow: 0 0.5rem 2rem rgba(26, 29, 38, 0.2);
    font-family: var(--font-sans);
  }

  .chapter {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: baseline;
    gap: 0 0.8rem;
    margin: 0.1rem 0 0.4rem;
    padding: 0.4rem 1.1rem;
    border-radius: 0.6rem;
    background: var(--color-chapter);
    color: white;
    animation: tell 0.5s ease-out backwards;
  }

  .chapter h3 {
    margin: 0;
    font-size: 1.2rem;
  }

  .chapter p {
    padding: 0;
    font-size: 1rem;
  }

  .chapter h3 span {
    opacity: 0.75;
  }

  .progress {
    position: absolute;
    inset: 0 0 auto;
    height: 4px;
    background: var(--bg-secondary);
  }

  .progress span {
    display: block;
    height: 100%;
    background: var(--fill-command);
    transition: width 0.4s;
  }

  p {
    padding: 0.2rem 0.4rem 0.3rem;
    font-size: 1.1rem;
    line-height: 1.45;
    text-align: center;
    overflow-wrap: anywhere;
  }

  p.empty {
    padding: 0;
    line-height: 0;
  }

  .spoken {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .text {
    animation: tell 0.6s 0.9s ease-out backwards;
  }

  @keyframes tell {
    from {
      opacity: 0;
    }
  }

  .controls {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 0.4rem;
    min-width: 17rem;
  }

  .controls small {
    flex: 1;
    padding-left: 0.5rem;
    color: var(--text-secondary);
  }

  .controls .keys {
    flex: none;
    padding-right: 0.5rem;
  }

  kbd {
    padding: 0.1rem 0.35rem;
    border-radius: 0.25rem;
    background: var(--bg-secondary);
    font-family: var(--font-mono);
    font-size: 0.7rem;
  }

  .controls .swipe {
    display: none;
  }

  @media (pointer: coarse) {
    .controls .keys {
      display: none;
    }

    .controls .swipe {
      display: block;
      flex: none;
      padding-right: 0.5rem;
    }
  }

  button {
    width: 2.25rem;
    height: 2.25rem;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text-primary);
    font-size: 1.3rem;
    line-height: 1;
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
    padding: 0.5rem;
    background: var(--fill-command);
    color: white;
  }

  .play:hover:not(:disabled) {
    background: var(--fill-command);
    opacity: 0.9;
  }
</style>
