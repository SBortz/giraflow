import { Command } from 'commander';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { buildSliceViewModel, exportSlicesToJson } from '../../../shared/slice-builder.js';
import { readModelFile } from '../read-file.js';

export function generateSlicesCommand(): Command {
  return new Command('generate-slices')
    .description('Generate slices.json from a .giraflow.json model')
    .argument('<file>', 'Path to .giraflow.json file')
    .action((file: string) => {
      const filePath = path.resolve(file);

      const slices = buildSliceViewModel(readModelFile(filePath));

      // Write to asset folder: hotel.giraflow.json → hotel.giraflow/slices.json
      const giraflowDir = filePath.replace(/\.json$/i, '');
      if (!fs.existsSync(giraflowDir)) {
        fs.mkdirSync(giraflowDir, { recursive: true });
      }
      const slicesPath = path.join(giraflowDir, 'slices.json');
      fs.writeFileSync(slicesPath, exportSlicesToJson(slices.slices));

      console.log(`Slices written to ${slicesPath}`);
    });
}
