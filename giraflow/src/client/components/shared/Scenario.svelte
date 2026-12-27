<script lang="ts">
  import type {
    CommandScenario,
    EventReference,
    StateViewScenario,
    TimelineScenario,
  } from "../../lib/types";
  import { givenEvents } from "../../lib/types";
  import JsonDisplay from "./JsonDisplay.svelte";

  interface Props {
    scenario: CommandScenario | StateViewScenario | TimelineScenario;
    type: "command" | "state";
    /** The command that is meant by "when" in specified scenarios */
    sliceName: string;
  }

  let { scenario, type, sliceName }: Props = $props();

  interface CommandRow {
    /** What happened before. Without it, the row is a command */
    before?: EventReference[];
    name?: string;
    data?: unknown;
    produces?: EventReference[];
    fails?: string;
  }

  /** So many events before a command are shown at once. More of them are one line that can be opened */
  const FEW = 3;

  let stateScenario = $derived(type === "state" ? (scenario as StateViewScenario) : null);

  /** The scenario from the timeline has rows, those from the specifications have steps */
  let commandRows = $derived.by((): CommandRow[] => {
    if (type === "state") return [];
    const rows: CommandRow[] =
      "rows" in scenario
        ? scenario.rows.map((row) =>
            row.type === "events-only"
              ? { before: row.events ?? [] }
              : { name: row.command?.name, data: row.command?.data, produces: row.producedEvents },
          )
        : (scenario as CommandScenario).steps.map((step) =>
            step.type === "events-only"
              ? { before: step.events ?? [] }
              : { name: sliceName, data: step.when, produces: step.produces, fails: step.fails },
          );
    const joined: CommandRow[] = [];
    for (const row of rows) {
      const last = joined.at(-1);
      if (row.before && last?.before) last.before = [...last.before, ...row.before];
      else joined.push({ ...row });
    }
    return joined;
  });

  let isEmpty = $derived(
    stateScenario
      ? stateScenario.steps.length === 0 && stateScenario.initialState === undefined
      : commandRows.length === 0,
  );

  let opened = $state(new Set<number>());

  function summary(events: EventReference[]): string {
    const counts = new Map<string, number>();
    for (const { event } of events) counts.set(event, (counts.get(event) ?? 0) + 1);
    return [...counts].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name)).join(", ");
  }

  function toggle(index: number) {
    if (!opened.delete(index)) opened.add(index);
    opened = new Set(opened);
  }
</script>

{#snippet rail(isFirst: boolean, isLast: boolean, isInitial = false)}
  <div class="step-timeline">
    {#if !isFirst}<span class="timeline-line-top"></span>{/if}
    <span class="timeline-dot" class:initial={isInitial}></span>
    {#if !isLast}<span class="timeline-line-bottom"></span>{/if}
  </div>
{/snippet}

{#snippet eventBox({ event, data }: EventReference)}
  <div class="scenario-box scenario-box-event">
    <span class="box-title event">● {event}</span>
    {#if data !== undefined}<JsonDisplay {data} class="scenario-json" />{/if}
  </div>
{/snippet}

{#snippet stateBox(data: unknown)}
  <div class="arrow">→</div>
  <div class="state-column">
    <div class="scenario-box scenario-box-state">
      <span class="box-title state">◆ State</span>
      {#if data === undefined}
        <span class="muted">(no example)</span>
      {:else}
        <JsonDisplay {data} class="scenario-json" />
      {/if}
    </div>
  </div>
{/snippet}

<div class="scenario">
  <div class="scenario-header">
    <span class="name">{scenario.name}</span>
  </div>
  <div class="scenario-body">
    {#if isEmpty}
      <span class="muted">Nothing in it yet</span>
    {:else if stateScenario}
      {@const hasInitial = stateScenario.initialState !== undefined}
      {@const last = stateScenario.steps.length - 1}
      <div class="steps-grid">
        {#if hasInitial}
          <div class="step-row">
            {@render rail(true, last < 0, true)}
            <div class="event-column">
              <div class="scenario-box scenario-box-initial">
                <span class="box-title initial">Initial State</span>
              </div>
            </div>
            {@render stateBox(stateScenario.initialState)}
          </div>
        {/if}
        {#each stateScenario.steps as step, index}
          {@const events = givenEvents(step)}
          <div class="step-row">
            {@render rail(index === 0 && !hasInitial, index === last)}
            <div class="event-column">
              {#each events as event}
                {@render eventBox(event)}
              {:else}
                <span class="muted">(changed without an event)</span>
              {/each}
            </div>
            {@render stateBox(step.then)}
          </div>
        {/each}
      </div>
    {:else}
      <div class="timeline-scenario">
        {#each commandRows as row, index}
          <div class="timeline-row-wrapper">
            {@render rail(index === 0, index === commandRows.length - 1)}
            {#if row.before}
              <div class="timeline-row">
                <div class="command-column"></div>
                <div class="events-column">
                  {#if row.before.length > FEW}
                    <button
                      class="scenario-box scenario-box-event before"
                      aria-expanded={opened.has(index)}
                      onclick={() => toggle(index)}
                    >
                      <span class="box-title event">● {row.before.length} events before</span>
                      <span class="before-names">
                        {summary(row.before)} · <u>{opened.has(index) ? "show less" : "show all"}</u>
                      </span>
                    </button>
                  {/if}
                  {#if row.before.length <= FEW || opened.has(index)}
                    {#each row.before as event}
                      {@render eventBox(event)}
                    {/each}
                  {/if}
                </div>
              </div>
            {:else}
              <div class="timeline-row command-execution" class:command-failure={row.fails}>
                <div class="command-column">
                  <div class="scenario-box scenario-box-command">
                    <span class="box-title command">▶ {row.name}</span>
                    {#if row.data !== undefined}<JsonDisplay data={row.data} class="scenario-json" />{/if}
                  </div>
                </div>
                <div class="events-column">
                  {#if row.fails}
                    <span class="error">✗ {row.fails}</span>
                  {:else}
                    {#each row.produces ?? [] as event}
                      {@render eventBox(event)}
                    {:else}
                      <span class="muted">(no events)</span>
                    {/each}
                  {/if}
                </div>
              </div>
            {/if}
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .scenario {
    background: var(--bg-primary);
    border-radius: 0.5rem;
    margin-bottom: 0.75rem;
    border: 1px solid var(--border);
  }

  .scenario-header {
    padding: 0.75rem 1rem;
  }

  .scenario-header .name {
    font-weight: 500;
  }

  .scenario-body {
    padding: 0.75rem 1rem 1.25rem 1rem;
    border-top: 1px solid var(--border);
    font-size: 0.85rem;
  }

  .before {
    border: none;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .before-names {
    color: var(--text-secondary);
    font-size: 0.75rem;
  }

  .steps-grid {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .timeline-scenario {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .timeline-row-wrapper {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.5rem;
    padding: 0.5rem 0;
  }

  .timeline-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
  }

  .command-column {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
  }

  .command-column .command {
    color: var(--color-command);
    font-weight: 500;
  }

  .events-column {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
  }

  .events-column .event {
    color: var(--color-event);
    font-weight: 500;
  }

  /* Command execution group - wraps command and produced events */
  .timeline-row.command-execution {
    border: 2px dashed var(--border);
    border-radius: 0.5rem;
    padding: 0.75rem;
    background: var(--bg-primary);
  }

  .timeline-row.command-execution.command-failure {
    border-color: var(--color-error);
  }

  .error {
    color: var(--color-error);
    font-weight: 500;
  }

  /* Scenario boxes with title and JSON */
  .scenario-box {
    background: var(--bg-secondary);
    border-radius: 0.375rem;
    padding: 0.5rem 0.75rem;
    overflow: hidden;
  }

  .scenario-box-event {
    background: color-mix(in srgb, var(--color-event) 12%, var(--bg-card));
  }

  .scenario-box-command {
    background: color-mix(in srgb, var(--color-command) 12%, var(--bg-card));
  }

  .scenario-box-state {
    background: color-mix(in srgb, var(--color-state) 14%, var(--bg-card));
  }

  .scenario-box-initial {
    background: var(--bg-primary);
  }

  .box-title {
    font-weight: 500;
    display: block;
    margin-bottom: 0.25rem;
  }

  .box-title.event {
    color: var(--color-event);
  }

  .box-title.command {
    color: var(--color-command);
  }

  .box-title.state {
    color: var(--color-state);
  }

  .box-title.initial {
    color: var(--text-secondary);
  }

  .timeline-dot.initial {
    background: var(--text-secondary);
  }

  .step-row {
    display: grid;
    grid-template-columns: auto 1fr auto 1fr;
    gap: 1rem;
    align-items: stretch;
  }

  .step-timeline {
    position: relative;
    min-width: 1.5rem;
  }

  .timeline-dot {
    position: absolute;
    top: 0.85rem;
    left: 50%;
    transform: translateX(-50%);
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--border);
    z-index: 1;
  }

  .timeline-line-top {
    position: absolute;
    top: -1.5rem;
    height: calc(0.85rem + 1.5rem + 5px);
    left: 50%;
    width: 2px;
    background: var(--border);
    transform: translateX(-50%);
  }

  .timeline-line-bottom {
    position: absolute;
    top: calc(0.85rem + 5px);
    bottom: -1.5rem;
    left: 50%;
    width: 2px;
    background: var(--border);
    transform: translateX(-50%);
  }

  .event-column,
  .state-column {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
  }

  .muted {
    color: var(--text-secondary);
    font-style: italic;
  }

  .arrow {
    color: var(--text-secondary);
    font-size: 1.25rem;
    padding-top: 0.1rem;
  }

  :global(.scenario-box .scenario-json) {
    background: transparent !important;
    padding: 0 !important;
    font-size: 0.75rem !important;
    margin-top: 0;
    border-left: none !important;
  }
</style>
