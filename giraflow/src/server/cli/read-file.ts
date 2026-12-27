import { readFileSync } from 'node:fs';
import { readModel } from '../../shared/read-model.js';
import type { GiraflowModel } from '../../shared/types.js';
import { colors } from './colors.js';

export function fail(message: string): never {
  console.error(`${colors.red('Error:')} ${message}`);
  process.exit(1);
}

function readText(file: string): string {
  try {
    return readFileSync(file, 'utf-8').replace(/^\uFEFF/, '');
  } catch (error: any) {
    if (error.code === 'ENOENT') fail(`File not found: ${file}`);
    fail(error.message);
  }
}

/** What is in the file, or the end with a message that helps */
export function readJsonFile(file: string): unknown {
  const text = readText(file);
  try {
    return JSON.parse(text);
  } catch (error) {
    fail(`${file} is not valid JSON: ${error instanceof Error ? error.message : error}`);
  }
}

export function readModelFile(file: string): GiraflowModel {
  const { model, error } = readModel(JSON.stringify(readJsonFile(file)));
  if (!model) fail(`${file}: ${error}`);
  return model;
}
