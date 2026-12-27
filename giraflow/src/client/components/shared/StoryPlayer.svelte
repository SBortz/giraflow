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

  const symbols = { event: '●', state: '◆', command: '▶', actor: '○' };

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
    const next = steps[index + by];
    if (next) onStep(next.id);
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
      ArrowRight: () => go(1),
      ArrowLeft: () => go(-1),
      Escape: onClose,
    }[e.key];
    if (!action) return;
    // Before the timeline, which uses the same keys
    e.preventDefault();
    e.stopImmediatePropagation();
    action();
  }
</script>

<svelte:window onkeydowncapture={handleKeydown} />

{#if step}
  <section aria-label="Story">
    <div class="progress" aria-hidden="true">
      <span style="width: {((index + 1) / steps.length) * 100}%"></span>
    </div>
    <p aria-live="polite">
      <small class={step.element.type}>{symbols[step.element.type]} {step.element.name}</small>
      {#key step.id}
        <span class="text">
          {#each step.text as part}{#if typeof part === 'string'}{part}{:else}<b class={part.type}>{part.name}</b
              >{/if}{/each}
        </span>
      {/key}
    </p>
    <div class="controls">
      <button onclick={() => go(-1)} disabled={index === 0} aria-label="The step before">‹</button>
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
      <button onclick={() => go(1)} disabled={isLast} aria-label="The next step">›</button>
      <small>{index + 1} / {steps.length}</small>
      <button onclick={onClose} aria-label="End the story">✕</button>
    </div>
  </section>
{/if}

<style>
  section {
    position: fixed;
    bottom: 1.25rem;
    left: 50%;
    z-index: 95;
    display: grid;
    gap: 0.25rem;
    width: min(44rem, calc(100vw - 2rem));
    transform: translateX(-50%);
    overflow: hidden;
    padding: 1.25rem 1.5rem 0.9rem;
    border-radius: 1rem;
    background: var(--bg-card);
    box-shadow: 0 0.75rem 3rem rgba(26, 29, 38, 0.25);
    font-family: var(--font-sans);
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
    background: var(--text-command);
    transition: width 0.4s;
  }

  p small {
    display: block;
    margin-bottom: 0.15rem;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-weight: 600;
  }

  p {
    min-height: 4em;
    font-size: 1.15rem;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .text {
    animation: tell 0.5s ease-out;
  }

  @keyframes tell {
    from {
      opacity: 0;
    }
  }

  b {
    font-weight: 600;
  }

  .event { color: var(--text-event); }
  .state { color: var(--text-state); }
  .command { color: var(--text-command); }
  .actor { color: var(--text-secondary); }

  .controls {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .controls small {
    flex: 1;
    padding-left: 0.5rem;
    color: var(--text-secondary);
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
    background: var(--text-command);
    color: white;
  }

  .play:hover:not(:disabled) {
    background: var(--text-command);
    opacity: 0.9;
  }

  @media (max-width: 900px) {
    section {
      bottom: 0.75rem;
      padding: 1rem 1rem 0.6rem;
    }

    p {
      font-size: 1rem;
    }
  }
</style>
