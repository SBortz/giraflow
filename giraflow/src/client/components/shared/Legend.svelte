<script lang="ts"></script>

<!-- What the symbols mean -->
<ul class="legend">
  <li><span class="actor">○</span> Actor</li>
  <li><span class="command">▶</span> Command</li>
  <li><span class="event">●</span> Event</li>
  <li><span class="state">◆</span> View</li>
</ul>

<style>
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    list-style: none;
    font-size: 0.8rem;
    line-height: 1.2;
    color: var(--text-secondary);
  }

  .actor { color: var(--text-secondary); }
  .command { color: var(--text-command); }
  .event { color: var(--text-event); }
  .state { color: var(--text-state); }
</style>
