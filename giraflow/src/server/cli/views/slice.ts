import chalk from 'chalk';
import { buildSliceViewModel, type Slice } from '../../../shared/slice-builder.js';
import type { Actor, GiraflowModel } from '../../types.js';
import { colors, getElementStyle, box } from '../colors.js';
import { renderHeader } from './timeline.js';

const at = (ticks: number[]) => ticks.map(t => `@${t}`).join(', ');

/**
 * Render the slice view - detailed panels for each slice
 */
export function renderSlice(model: GiraflowModel): void {
  renderHeader(model, 'Slice View');
  console.log();

  const { slices, actors } = buildSliceViewModel(model);
  slices.forEach((slice, i) => renderSlicePanel(slice, actors, i === slices.length - 1));
}

/**
 * Render scenario names (simple list)
 */
function renderScenarioNames(scenarios: Array<{ name: string }>): string[] {
  const lines: string[] = [];
  if (scenarios.length === 0) return lines;

  lines.push('');
  lines.push(`${chalk.yellow.bold('Scenarios')} ${colors.dim(`(${scenarios.length})`)}`);
  for (const scenario of scenarios) {
    lines.push(`  • ${colors.yellow(scenario.name)}`);
  }
  return lines;
}

/**
 * Render the panel of a slice
 */
function renderSlicePanel(slice: Slice, actors: Actor[], isLast: boolean): void {
  const { symbol, color } = getElementStyle(slice.type);
  const content: string[] = [];
  let scenarioLines: string[] = [];

  // Add slice name as first line
  content.push(`${color.bold(slice.name)}`);
  content.push('');

  if (slice.type === 'state') {
    // Events this view sourced from
    if (slice.sourcedFrom.length > 0) {
      content.push(colors.dim('sourcedFrom:'));
      for (const { name, ticks } of slice.sourcedFrom) {
        content.push(`  ${colors.event('●')} ${colors.event(name)} ${colors.dim(at(ticks))}`);
      }
    }

    // Actors that read this view
    const readingActors = actors.filter(a => a.readsView.includes(slice.name));
    if (readingActors.length > 0) {
      if (content.length > 2) content.push('');
      content.push(colors.dim('readBy:'));
      for (const actor of readingActors) {
        content.push(
          `  ${colors.actor('○')} ${colors.actor(actor.name)} ${colors.dim(`@${actor.tick}`)}${actor.sendsCommand ? ` → ${colors.command(actor.sendsCommand)}` : ''}`
        );
      }
    }
  } else {
    // Actors that trigger this command
    const triggeringActors = actors.filter(a => a.sendsCommand === slice.name);
    if (triggeringActors.length > 0) {
      content.push(colors.dim('triggeredBy:'));
      for (const actor of triggeringActors) {
        content.push(
          `  ${colors.actor('○')} ${colors.actor(actor.name)} ${colors.dim(`@${actor.tick}`)}${actor.readsView.length > 0 ? ` ← ${colors.state(actor.readsView.join(', '))}` : ''}`
        );
      }
    }

    if (slice.produces.length > 0) {
      if (content.length > 2) content.push('');
      content.push(colors.dim('produces:'));
      for (const { name, ticks } of slice.produces) {
        content.push(`  ${colors.event('●')} ${colors.event(name)} ${colors.dim(at(ticks))}`);
      }
    }
  }

  // The specified ones come after the one from the timeline
  scenarioLines = renderScenarioNames(slice.scenarios.slice(slice.scenarios.length - slice.specScenarioCount));

  // Build panel content
  const panelLines: string[] = [];

  // 1. Name (bold)
  panelLines.push(color.bold(slice.name));

  // 2. Details (content without name)
  const details = content.slice(2).filter(line => line !== '');
  if (details.length > 0) {
    panelLines.push('');
    panelLines.push(...details);
  }

  // 3. Scenarios
  if (scenarioLines.length > 0) {
    panelLines.push('');
    panelLines.push(...scenarioLines);
  }

  const panelContent = panelLines.join('\n') || colors.dim('(no details)');

  // Timeline prefix - show all ticks
  const tickStr = at(slice.ticks);
  console.log(`${color(symbol)} ${colors.dim(`${tickStr.padStart(Math.max(5, tickStr.length))} │`)}`);

  // Panel
  console.log(box(panelContent, { borderColor: color }));

  // Timeline continuation
  if (!isLast) {
    console.log(`        ${colors.dim('│')}`);
  } else {
    console.log(`        ${colors.dim('↓')}`);
  }
}
