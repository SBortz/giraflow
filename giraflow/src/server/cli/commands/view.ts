import { Command, Option } from 'commander';
import { writeFile } from 'fs/promises';
import { existsSync } from 'fs';
import { select, confirm } from '@inquirer/prompts';
import { ViewMode, CliOptions } from '../../types.js';
import { renderTimeline } from '../views/timeline.js';
import { renderSlice } from '../views/slice.js';
import { renderTable } from '../views/table.js';
import { getBundledSchemaPath, validate } from '../validation.js';
import { colors } from '../colors.js';
import { readJsonFile, readModelFile } from '../read-file.js';

export function viewCommand(): Command {
  return new Command('view')
    .description('Visualize a .giraflow.json model in the terminal')
    .argument('<file>', 'Path to the .giraflow.json file to parse')
    .addOption(
      new Option('-v, --view <mode>', 'Display mode').choices(['timeline', 'slice', 'table'])
    )
    .option('-e, --example', 'Show example data in timeline view')
    .option('-o, --output <file>', 'Save output to a text file')
    .option('-s, --schema <path>', 'Path to JSON schema file for validation')
    .option('--validate', 'Validate against the bundled schema, and give hints about wrong references')
    .action(async (file: string, options: CliOptions & { validate?: boolean }) => {
      await runView(file, options);
    });
}

async function runView(filePath: string, options: CliOptions & { validate?: boolean }): Promise<void> {
  const json = readJsonFile(filePath);

  // Schema validation
  const schemaPath = options.validate ? getBundledSchemaPath() : options.schema;

  if (schemaPath) {
    if (!existsSync(schemaPath)) {
      console.error(colors.red('Error:') + ` Schema file not found: ${schemaPath}`);
      process.exit(1);
    }

    console.log(colors.dim('Validating against schema...'));
    if (!validate(json, schemaPath, filePath.replace(/\.json$/i, ''))) process.exit(1);
  }

  const model = readModelFile(filePath);

  // Interactive prompts if view mode not specified
  let viewMode: ViewMode = options.view ?? 'timeline';
  let showExamples = options.example ?? false;

  // Only if somebody can answer. A script that names the view gets no questions at all
  if (!options.view && process.stdin.isTTY) {
    const answer = await select({
      message: colors.cyan('Which view would you like?'),
      choices: [
        { value: 'timeline', name: 'timeline - Vertical timeline view' },
        { value: 'slice', name: 'slice    - Detailed slice view with JSON examples' },
        { value: 'table', name: 'table    - Tabular overview with data flow tree' },
      ],
    });
    viewMode = answer as ViewMode;

    if (viewMode === 'timeline' && options.example === undefined) {
      showExamples = await confirm({
        message: colors.cyan('Show example data in timeline?'),
        default: false,
      });
    }
  }

  // Capture output if output file is specified
  let output = '';
  const originalLog = console.log;

  if (options.output) {
    console.log = (...args: unknown[]) => {
      const line = args.map(arg => String(arg)).join(' ');
      output += line + '\n';
      originalLog(...args);
    };
  }

  // Render based on view mode
  switch (viewMode) {
    case 'slice':
      renderSlice(model);
      break;
    case 'table':
      renderTable(model);
      break;
    case 'timeline':
    default:
      renderTimeline(model, showExamples);
      break;
  }

  // Save to file if output was specified
  if (options.output) {
    console.log = originalLog;
    // Strip ANSI codes for file output
    const cleanOutput = output.replace(/\x1b\[[0-9;]*m/g, '');
    await writeFile(options.output, cleanOutput);
    console.log(`\n${colors.green.bold('✓ Output saved to:')} ${options.output}`);
  }
}
