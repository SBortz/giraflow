#!/usr/bin/env node

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { program } from 'commander';
import { createServer } from './server.js';
import { Workspace } from './workspace.js';
import { findGiraflowFiles, promptFileSelection } from './file-selector.js';
import { viewCommand } from './cli/commands/view.js';
import { createCommand } from './cli/commands/create.js';
import { copySchemaCommand } from './cli/commands/copy-schema.js';
import { copyAiInstructionsCommand } from './cli/commands/copy-ai-instructions.js';
import { copyExampleCommand } from './cli/commands/copy-example.js';
import { generateSlicesCommand } from './cli/commands/generate-slices.js';
import { colors } from './cli/colors.js';
import { checkModel } from '../shared/check-model.js';
import { fail } from './cli/read-file.js';

/** The version from our own package.json. It is further up from dist than from src. */
function ownVersion(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  while (dir !== path.dirname(dir)) {
    const file = path.join(dir, 'package.json');
    if (fs.existsSync(file)) {
      const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (pkg.name === 'giraflow') return pkg.version;
    }
    dir = path.dirname(dir);
  }
  return 'unknown';
}

interface StartOptions {
  port: string;
  host: string;
  open: boolean;
}

program
  .name('giraflow')
  .description('Giraflow - Live preview server and terminal visualization for .giraflow.json models')
  .version(ownVersion());

// Default command: Server (start server when no subcommand is given)
program
  .argument('[file]', 'Path to .giraflow.json file')
  .option('-p, --port <port>', 'Port to run server on', '4321')
  .option('--host <address>', 'Let other computers reach it too, for example 0.0.0.0', 'localhost')
  .option('--no-open', 'Do not open browser automatically')
  .action(async (file: string | undefined, options: StartOptions) => {
    await startServer(file, options);
  });

// Add subcommands
program.addCommand(viewCommand());
program.addCommand(createCommand());
program.addCommand(copySchemaCommand());
program.addCommand(copyAiInstructionsCommand());
program.addCommand(copyExampleCommand());
program.addCommand(generateSlicesCommand());

program.addHelpText('after', `
${colors.dim('Commands:')}
  ${colors.cyan('[file]')}                  Start live preview server (default)
  ${colors.cyan('view')}                    Visualize model in terminal
  ${colors.cyan('create')}                  Create new model interactively
  ${colors.cyan('copy-schema')}             Copy schema to current directory
  ${colors.cyan('copy-ai-instructions')}    Copy AI design guide to current directory
  ${colors.cyan('copy-example')}            Copy an example project to current directory
  ${colors.cyan('generate-slices')}         Generate slices.json from model

${colors.dim('Examples:')}
  ${colors.white('giraflow')} ${colors.cyan('model.giraflow.json')}           ${colors.dim('# Start live preview server')}
  ${colors.white('giraflow')} ${colors.cyan('view model.giraflow.json -v table')}   ${colors.dim('# Show table view')}
  ${colors.white('giraflow')} ${colors.cyan('create')}                        ${colors.dim('# Interactive model wizard')}
  ${colors.white('giraflow')} ${colors.cyan('copy-example')}                  ${colors.dim('# Copy an example project')}

${colors.dim('Symbol Legend:')}
  ${colors.event('● Event')}   ${colors.state('◆ State View')}   ${colors.command('▶ Command')}   ${colors.actor('○ Actor')}
`);

async function startServer(file: string | undefined, options: StartOptions): Promise<void> {
  const port = Number(options.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    fail(`${options.port} is not a port. It has to be a number from 1 to 65535`);
  }

  // If no file specified, search for giraflow files in current directory
  let filePath: string | null = null;
  if (file) {
    filePath = path.resolve(file);
    if (!fs.existsSync(filePath)) fail(`File not found: ${filePath}`);
    if (!fs.statSync(filePath).isFile()) fail(`Not a file: ${filePath}`);
  } else {
    const files = findGiraflowFiles();
    if (files.length === 1) filePath = path.resolve(files[0]);
    else if (files.length > 1) filePath = await promptFileSelection(files);
  }

  const workspace = new Workspace(filePath ? path.dirname(filePath) : process.cwd());
  if (filePath) workspace.open(filePath);
  workspace.onChange(change => {
    if (change === 'wireframe') return console.log('  ⟳ Wireframe changed');
    const { error, raw } = workspace.file!;
    if (error) return console.log(`  ${colors.red('✗')} ${error}`);
    const hints = checkModel(JSON.parse(raw)).length;
    console.log(`  ⟳ Model changed${hints > 0 ? `. The editor has ${hints} hint(s)` : ''}`);
  });

  const server = createServer(workspace, { port, host: options.host });
  try {
    await server.start();
  } catch (error: any) {
    if (error.code === 'EADDRINUSE') {
      fail(`Port ${port} is in use. Choose another one: giraflow --port ${port + 1}`);
    }
    if (error.code === 'EACCES') fail(`Port ${port} is not allowed. Choose one above 1023`);
    fail(error.message);
  }

  const url = `http://localhost:${port}`;
  console.log(`\n  🦒 Giraflow`);
  console.log(`  ────────────────────────────────`);
  console.log(filePath ? `  Watching: ${path.basename(filePath)}` : `  No model here yet. Create one in the browser`);
  console.log(`  Server:   ${url}`);
  if (options.host !== 'localhost') {
    console.log(`  Others can reach it too (${options.host}), and change the models in this folder`);
  }
  console.log(`\n  Press Ctrl+C to stop\n`);
  if (workspace.file?.error) console.log(`  ${colors.red('✗')} ${workspace.file.error}`);

  // Handle graceful shutdown
  const shutdown = () => {
    console.log('\n  Shutting down...\n');
    server.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  if (options.open) {
    try {
      const open = (await import('open')).default;
      await open(url);
    } catch {
      // Ignore if open fails
    }
  }
}

program.parseAsync().catch(error => {
  // Ctrl+C at a question
  if (error?.name === 'ExitPromptError') process.exit(130);
  fail(error instanceof Error ? error.message : String(error));
});
