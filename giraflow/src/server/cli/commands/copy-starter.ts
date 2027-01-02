import { Command } from 'commander';
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { join, relative } from 'path';
import { colors } from '../colors.js';
import { fail } from '../read-file.js';
import { getStarterPath } from '../validation.js';
import { readModel } from '../../../shared/read-model.js';

export function copyStarterCommand(): Command {
  return new Command('copy-starter')
    .description('Begin an application from a model: a film of the software in use, which becomes the real one slice by slice')
    .argument('<model>', 'Path to the .giraflow.json file')
    .argument('[folder]', 'Where to put the application', 'app')
    .action((model: string, folder: string) => {
      if (!existsSync(model)) fail(`There is no ${model}`);
      const { error } = readModel(readFileSync(model, 'utf-8'));
      if (error) fail(`${model}: ${error}`);
      if (existsSync(folder) && readdirSync(folder).length > 0) fail(`${folder} is not empty. Name another folder, and the application goes there`);

      const starter = getStarterPath() ?? fail('The starter kit is missing in this installation');
      cpSync(starter, folder, { recursive: true, filter: source => !/[\\/](node_modules|dist|package-lock\.json)$/.test(source) });
      for (const example of ['model.giraflow.json', 'model.giraflow']) rmSync(join(folder, example), { recursive: true, force: true });
      cpSync(model, join(folder, 'model.giraflow.json'));
      const beside = model.replace(/\.json$/, '');
      if (beside !== model && existsSync(beside)) cpSync(beside, join(folder, 'model.giraflow'), { recursive: true });
      // npm does not pack a file with this name
      writeFileSync(join(folder, '.gitignore'), 'node_modules/\ndist/\n');

      const at = relative('', folder) || '.';
      console.log(`${colors.green('✔')} The application is in ${at}`);
      console.log(`\n  cd ${at}\n  npm install\n  npm run dev      ${colors.dim('# It runs already, with the wireframes and the examples of the model')}\n`);
      console.log(`${colors.dim('How to build it slice by slice is in')} ${join(at, 'README.md')}${colors.dim('. From now on, the model in there is the one that counts.')}`);
    });
}
