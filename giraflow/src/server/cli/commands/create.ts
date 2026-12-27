import { Command } from 'commander';
import { input, select, confirm } from '@inquirer/prompts';
import { existsSync } from 'fs';
import { writeFile } from 'fs/promises';
import { colors } from '../colors.js';
import { fail } from '../read-file.js';

/** As it is written to the file */
type FileElement = { type: string; name: string; tick: number } & Record<string, unknown>;

export function createCommand(): Command {
  return new Command('create')
    .description('Create a new .giraflow.json model interactively')
    .argument('[output]', 'Output file path')
    .option('--force', 'Replace the file if it exists')
    .action(async (output: string | undefined, { force }: { force?: boolean }) => {
      // Before all the questions, not after them
      if (output && !force && existsSync(output)) {
        fail(`${output} exists already. To replace it, use --force`);
      }
      await runCreateWizard(output, force);
    });
}

async function runCreateWizard(outputArg?: string, force = false): Promise<void> {
  console.log(colors.bold('\nGiraflow Model Creator\n'));

  // 1. Model metadata
  const name = await input({
    message: 'Model name:',
    validate: (v) => v.trim().length > 0 || 'Name is required',
  });

  const description = await input({
    message: 'Description (optional):',
  });

  // 2. Element loop
  const timeline: FileElement[] = [];
  let tick = 10;
  let addMore = true;

  while (addMore) {
    const element = await promptElement(tick, timeline);
    timeline.push(element);
    tick += 10;

    addMore = await confirm({
      message: 'Add another element?',
      default: true,
    });
  }

  // 3. Build model
  const model = {
    $schema: 'https://www.giraflow.dev/giraflow.schema.json',
    name: name.trim(),
    ...(description.trim() && { description: description.trim() }),
    timeline,
  };

  // 4. Determine output path
  let outputPath = outputArg;
  if (!outputPath) {
    const defaultName = `${name.trim().replace(/\s+/g, '-').toLowerCase()}.giraflow.json`;
    outputPath = await input({
      message: 'Output file:',
      default: defaultName,
      validate: (file) => force || !existsSync(file) || `${file} exists already`,
    });
  }

  // 5. Write file
  const json = JSON.stringify(model, null, 2);
  await writeFile(outputPath, json + '\n', 'utf-8');
  console.log(`\n${colors.green.bold('✓ Saved:')} ${outputPath}`);
}

async function promptElement(tick: number, timeline: FileElement[]): Promise<FileElement> {
  const type = await select({
    message: 'Element type:',
    choices: [
      { value: 'event', name: `${colors.symbols.event} Event` },
      { value: 'state', name: `${colors.symbols.state} State View` },
      { value: 'actor', name: `${colors.symbols.actor} Actor` },
      { value: 'command', name: `${colors.symbols.command} Command` },
    ],
  });

  const name = await input({
    message: 'Element name:',
    validate: (v) => v.trim().length > 0 || 'Name is required',
  });

  const trimmedName = name.trim();

  switch (type) {
    case 'event': {
      // A command can happen several times, so the event refers to one of them by its tick
      const commands = timeline.filter((el) => el.type === 'command').reverse();
      const producedBy =
        commands.length > 0 &&
        (await select({
          message: 'producedBy:',
          choices: [
            ...commands.map((c) => ({ value: `${c.name}-${c.tick}`, name: `${c.name} @${c.tick}` })),
            { value: '', name: 'None of them' },
          ],
        }));
      const example = await promptExample();
      const el: FileElement = {
        type: 'event',
        name: trimmedName,
        tick,
        ...(producedBy && { producedBy }),
        ...(example !== undefined && { example }),
      };
      return el;
    }
    case 'state': {
      const sourcedFromRaw = await input({
        message: 'sourcedFrom (comma-separated event names, optional):',
      });
      const sourcedFrom = sourcedFromRaw
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      const example = await promptExample();
      const el: FileElement = {
        type: 'state',
        name: trimmedName,
        tick,
        sourcedFrom,
        ...(example !== undefined && { example }),
      };
      return el;
    }
    case 'actor': {
      const lastState = [...timeline].reverse().find((el) => el.type === 'state');
      const readsView = await input({
        message: 'readsView (state view name, optional):',
        ...(lastState && { default: lastState.name }),
      });
      const sendsCommand = await input({ message: 'sendsCommand (command name, optional):' });
      const el: FileElement = {
        type: 'actor',
        name: trimmedName,
        tick,
        readsView: readsView.trim() || '',
        ...(sendsCommand.trim() && { sendsCommand: sendsCommand.trim() }),
      };
      return el;
    }
    case 'command': {
      const example = await promptExample();
      const el: FileElement = {
        type: 'command',
        name: trimmedName,
        tick,
        ...(example !== undefined && { example }),
      };
      return el;
    }
    default:
      return { type: 'command', name: trimmedName, tick };
  }
}

async function promptExample(): Promise<unknown | undefined> {
  const mode = await select({
    message: 'Example data:',
    choices: [
      { value: 'none', name: 'None' },
      { value: 'text', name: 'Free text' },
      { value: 'kv', name: 'Key-Value pairs' },
    ],
  });

  switch (mode) {
    case 'text': {
      const text = await input({ message: 'Example text:' });
      return text.trim() || undefined;
    }
    case 'kv': {
      const obj: Record<string, string> = {};
      let addField = true;
      while (addField) {
        const key = await input({
          message: 'Key (empty to finish):',
        });
        if (!key.trim()) break;
        const value = await input({ message: `Value for "${key.trim()}":` });
        obj[key.trim()] = value;
        addField = await confirm({ message: 'Add another field?', default: true });
      }
      return Object.keys(obj).length > 0 ? obj : undefined;
    }
    default:
      return undefined;
  }
}
