<!-- Everything that somebody has to look at again, above the timeline. Not there if there is nothing -->
<script lang="ts">
  import type { TimelineItem } from '../../lib/models';
  import { type Finding, TITLES } from '../../lib/validation';
  import { elementKey, modelStore } from '../../stores/model.svelte';

  let { items }: { items: TimelineItem[] } = $props();

  let isOpen = $state(false);
  let root = $state<HTMLDivElement>();
  let count = $derived(modelStore.findings.length);
  let groups = $derived(
    (['error', 'hint', 'question'] as const)
      .map(severity => ({ severity, findings: modelStore.findings.filter(f => f.severity === severity) }))
      .filter(group => group.findings.length > 0)
  );

  function go({ element }: Finding) {
    isOpen = false;
    const item = element && items.find(i => elementKey(i.element) === elementKey(element));
    if (item) modelStore.goToElement(item.element);
    // It is not on the timeline, so only the text can show it
    else modelStore.setView('editor');
  }
</script>

<svelte:window
  onpointerdown={e => {
    if (!root?.contains(e.target as Node)) isOpen = false;
  }}
  onkeydown={e => {
    if (e.key === 'Escape') isOpen = false;
  }}
/>

{#if count > 0}
  <div class="findings" bind:this={root}>
    <button class="ctrl-btn to-check" aria-expanded={isOpen} onclick={() => (isOpen = !isOpen)} title="What does not fit, and what may be missing">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path class="sign" d="M12 3.2 22 20.5H2Z" /><path class="mark" d="M12 9.5v5M12 17.4v.1" /></svg>
      {count} to check
    </button>
    {#if isOpen}
      <div class="panel">
        {#each groups as { severity, findings }}
          <h3>{TITLES[severity]} ({findings.length})</h3>
          <ul>
            {#each findings as finding}
              <li>
                <button onclick={() => go(finding)}>
                  {#if finding.label}<b class={finding.element?.type}>{finding.label}</b>{/if}
                  {finding.message}
                </button>
              </li>
            {/each}
          </ul>
        {/each}
      </div>
    {/if}
  </div>
{/if}

<style>
  .findings {
    position: relative;
  }

  .findings .to-check.ctrl-btn {
    gap: 0.35rem;
    width: auto;
    padding: 0 0.6rem 0 0.5rem;
    color: var(--text-primary);
    white-space: nowrap;
  }

  .findings .to-check.ctrl-btn svg {
    width: 15px;
    height: 15px;
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .sign {
    fill: #f5b301;
    stroke: #f5b301;
    stroke-width: 2.5;
  }

  .mark {
    stroke: var(--text-primary);
    stroke-width: 2.4;
  }

  .panel {
    position: absolute;
    top: calc(100% + 0.4rem);
    right: 0;
    z-index: 50;
    width: min(28rem, calc(100vw - 2rem));
    max-height: 60vh;
    overflow-y: auto;
    padding: 0.5rem 1rem 1rem;
    border-radius: 0.6rem;
    background: var(--bg-card);
    box-shadow: 0 0.5rem 2rem rgba(26, 29, 38, 0.2);
    font-family: var(--font-sans);
    font-size: 0.8rem;
  }

  h3 {
    margin: 0.75rem 0 0.35rem;
    font-size: 0.75rem;
    font-weight: 600;
  }

  ul {
    list-style: none;
  }

  li button {
    width: 100%;
    padding: 0.4rem 0.5rem;
    border: none;
    border-radius: 0.3rem;
    background: none;
    color: var(--text-primary);
    font: inherit;
    line-height: 1.4;
    text-align: left;
    cursor: pointer;
  }

  li button:hover {
    background: var(--bg-secondary);
  }

  b {
    display: block;
    font-family: var(--font-mono);
    font-weight: 600;
  }

  .event { color: var(--text-event); }
  .state { color: var(--text-state); }
  .command { color: var(--text-command); }
  .actor { color: var(--text-secondary); }

  @media (max-width: 900px) {
    .panel {
      position: fixed;
      top: auto;
      right: 1rem;
    }
  }
</style>
