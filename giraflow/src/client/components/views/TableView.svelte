<script lang="ts">
  import { modelStore } from "../../stores/model.svelte";
  import { buildTableViewModel } from "../../lib/models";

  // Build view model from raw data
  let viewModel = $derived(buildTableViewModel(modelStore.model));
</script>

<div class="table-view">
  {#if modelStore.model}
    <div class="model-info">
      <div class="model-info-header">
        <h2>{modelStore.model.name}</h2>
        {#if modelStore.model.version}
          <span class="model-version">v{modelStore.model.version}</span>
        {/if}
      </div>
      {#if modelStore.model.description}
        <p class="model-description">{modelStore.model.description}</p>
      {/if}
    </div>
  {/if}

  {#if modelStore.model?.chapters?.length}
    <div class="table-section">
      <h2 class="chapters">Chapters ({modelStore.model.chapters.length})</h2>
      <table>
        <thead>
          <tr>
            <th class="col-name">Name</th>
            <th>Begins</th>
            <th>About</th>
          </tr>
        </thead>
        <tbody>
          {#each modelStore.model.chapters as { name, tick, note }}
            <tr>
              <td class="col-name"><span class="chapter">{name}</span></td>
              <td><button class="tick-chip" onclick={() => modelStore.navigateToTick(modelStore.model!.timeline.find(e => e.tick >= tick)?.tick ?? tick)}>@{tick}</button></td>
              <td>{note ?? ''}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}

  {#if viewModel.events.length > 0}
    <div class="table-section">
      <h2 class="events">
        <span class="symbol">●</span> Events ({viewModel.totalEvents} total, {viewModel.events.length}
        unique)
      </h2>
      <table>
        <thead>
          <tr>
            <th class="col-name">Name</th>
            <th>Occurrences</th>
          </tr>
        </thead>
        <tbody>
          {#each viewModel.events as event}
            <tr>
              <td class="col-name"><span class="event">{event.name}</span></td>
              <td>
                <div class="tick-chips">
                  {#each event.ticks as tick}
                    <button
                      class="tick-chip"
                      onclick={() => modelStore.navigateToTick(tick)}
                      >@{tick}</button
                    >
                  {/each}
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}

  {#if viewModel.states.length > 0}
    <div class="table-section">
      <h2 class="states">
        <span class="symbol">◆</span> Views ({viewModel.totalStates} total,
        {viewModel.states.length} unique)
      </h2>
      <table>
        <thead>
          <tr>
            <th class="col-name">Name</th>
            <th class="col-occurrences">Occurrences</th>
            <th>Sourced From</th>
          </tr>
        </thead>
        <tbody>
          {#each viewModel.states as state}
            <tr>
              <td class="col-name"><span class="state">{state.name}</span></td>
              <td class="col-occurrences">
                <div class="tick-chips">
                  {#each state.ticks as tick}
                    <button
                      class="tick-chip"
                      onclick={() => modelStore.navigateToTick(tick)}
                      >@{tick}</button
                    >
                  {/each}
                </div>
              </td>
              <td>
                {#each state.sourcedFrom as eventName, i}
                  <span class="event">{eventName}</span>{i <
                  state.sourcedFrom.length - 1
                    ? ", "
                    : ""}
                {/each}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}

  {#if viewModel.commands.length > 0}
    <div class="table-section">
      <h2 class="commands">
        <span class="symbol">▶</span> Commands ({viewModel.totalCommands} total,
        {viewModel.commands.length} unique)
      </h2>
      <table>
        <thead>
          <tr>
            <th class="col-name">Name</th>
            <th>Occurrences</th>
          </tr>
        </thead>
        <tbody>
          {#each viewModel.commands as command}
            <tr>
              <td class="col-name"
                ><span class="command">{command.name}</span></td
              >
              <td>
                <div class="tick-chips">
                  {#each command.ticks as tick}
                    <button
                      class="tick-chip"
                      onclick={() => modelStore.navigateToTick(tick)}
                      >@{tick}</button
                    >
                  {/each}
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}

  {#if viewModel.actors.length > 0}
    <div class="table-section">
      <h2 class="actors">
        <span class="symbol">○</span> Actors ({viewModel.totalActors} total, {viewModel.actors.length}
        unique)
      </h2>
      <table>
        <thead>
          <tr>
            <th class="col-name">Name</th>
            <th>Occurrences</th>
          </tr>
        </thead>
        <tbody>
          {#each viewModel.actors as actor}
            <tr>
              <td class="col-name"><span class="actor">{actor.name}</span></td>
              <td>
                <div class="tick-chips">
                  {#each actor.ticks as tick}
                    <button
                      class="tick-chip"
                      onclick={() => modelStore.navigateToTick(tick)}
                      >@{tick}</button
                    >
                  {/each}
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>

<style>
  .chapters,
  .chapter {
    color: var(--text-chapter);
  }

  .table-view {
    padding: 2rem;
  }

  .model-info {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 1.25rem 1.5rem;
    margin-bottom: 2rem;
    box-shadow: var(--shadow-card);
  }

  .model-info-header {
    display: flex;
    align-items: baseline;
    gap: 0.75rem;
  }

  .model-info-header h2 {
    font-size: 1.25rem;
    font-weight: 600;
    color: var(--text-primary);
  }

  .model-version {
    font-size: 0.75rem;
    font-family: var(--font-mono);
    color: var(--text-secondary);
  }

  .model-description {
    margin-top: 0.5rem;
    font-size: 0.875rem;
    color: var(--text-secondary);
    line-height: 1.5;
  }

  .table-section {
    margin-bottom: 2rem;
  }

  .table-section h2 {
    font-size: 1rem;
    margin-bottom: 1rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .table-section h2 .symbol {
    font-size: 1.25rem;
  }

  .table-section h2.events .symbol {
    color: var(--text-event);
  }
  .table-section h2.states .symbol {
    color: var(--text-state);
  }
  .table-section h2.commands .symbol {
    color: var(--text-command);
  }
  .table-section h2.actors .symbol {
    color: var(--text-secondary);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    background: var(--bg-card);
    border-radius: 0.5rem;
    overflow: hidden;
    box-shadow: var(--shadow-card);
    table-layout: fixed;
  }

  th,
  td {
    padding: 0.75rem 1rem;
    text-align: left;
    border-bottom: 1px solid var(--border);
    vertical-align: middle;
  }

  th {
    background: var(--bg-secondary);
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-secondary);
  }

  tr:last-child td {
    border-bottom: none;
  }

  tr:hover td {
    background: var(--bg-secondary);
  }

  .col-name {
    width: 30%;
  }

  .col-occurrences {
    width: 40%;
  }

  .event {
    color: var(--text-event);
  }
  .state {
    color: var(--text-state);
  }
  .command {
    color: var(--text-command);
  }
  .actor {
    color: var(--text-secondary);
  }

  .tick-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
    align-items: center;
  }

  .tick-chip {
    background: var(--bg-secondary);
    color: var(--text-secondary);
    padding: 0.25rem 0.5rem;
    border-radius: 1rem;
    font-size: 0.75rem;
    line-height: 1;
    border: 1px solid var(--border);
    cursor: pointer;
    font-family: var(--font-mono);
    transition: all 0.15s;
  }

  .tick-chip:hover {
    background: var(--text-command);
    color: white;
    border-color: var(--text-command);
  }

  @media (max-width: 900px) {
    .table-view {
      padding: 1rem;
    }

    table {
      table-layout: auto;
    }

    th,
    td {
      padding: 0.5rem 0.6rem;
      font-size: 0.8rem;
      overflow-wrap: anywhere;
    }

    .col-name,
    .col-occurrences {
      width: auto;
      min-width: 7rem;
    }
  }
</style>
