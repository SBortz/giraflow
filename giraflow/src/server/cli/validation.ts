import { existsSync, readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { checkCompleteness } from '../../shared/check-completeness.js';
import { checkModel, type Problem } from '../../shared/check-model.js';
import { checkWireframes } from '../../shared/check-wireframes.js';
import { createSchemaCheck } from '../../shared/check-schema.js';
import { readWireframes } from '../read-wireframes.js';
import { colors } from './colors.js';
import { fail } from './read-file.js';

/**
 * Get the path to the bundled schema (copied during build)
 */
export function getBundledSchemaPath(): string | null {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = dirname(__filename);

  // Check multiple locations: dist/server/server/ (production) and monorepo root (development with tsx)
  const candidates = [
    join(__dirname, '..', 'giraflow.schema.json'),           // dist/server/server/giraflow.schema.json
    join(__dirname, '..', '..', '..', '..', 'giraflow.schema.json'),  // monorepo root (dev mode from src/server/cli/)
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

/**
 * Get the path to the bundled AI instructions (copied during build)
 */
export function getBundledAiInstructionsPath(): string | null {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = dirname(__filename);

  // Check multiple locations: dist/server/server/ (production) and monorepo docs/ (development with tsx)
  const candidates = [
    join(__dirname, '..', 'giraflow-ai-instructions.md'),           // dist/server/server/giraflow-ai-instructions.md
    join(__dirname, '..', '..', '..', '..', 'docs', 'giraflow-ai-instructions.md'),  // monorepo root/docs (dev mode from src/server/cli/)
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

/**
 * Get the path to the bundled examples directory (copied during build)
 */
export function getBundledExamplesPath(): string | null {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = dirname(__filename);

  // Check multiple locations: dist/server/server/examples/ (production) and monorepo example-giraflows/ (development with tsx)
  const candidates = [
    join(__dirname, '..', 'examples'),           // dist/server/server/examples/
    join(__dirname, '..', '..', '..', '..', 'example-giraflows'),  // monorepo root/example-giraflows (dev mode from src/server/cli/)
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

/** The starter kit for applications, in the package or in the repository */
export function getStarterPath(): string | null {
  const here = dirname(fileURLToPath(import.meta.url));
  return [join(here, '..', 'starter'), join(here, '..', '..', '..', '..', 'starter')].find(existsSync) ?? null;
}

/**
 * Prints what does not fit the schema, and hints about the rest
 *
 * @param folder With the wireframes of the model
 * @returns Whether it fits
 */
export function validate(json: unknown, schemaPath: string, folder: string): boolean {
  let errors: Problem[];
  try {
    errors = createSchemaCheck(JSON.parse(readFileSync(schemaPath, 'utf-8')))(json);
  } catch (error) {
    fail(`${schemaPath} cannot be used: ${error instanceof Error ? error.message : error}`);
  }
  const print = ({ label, message }: Problem, bullet: string) =>
    console.log(`  ${bullet} ${label && `${label}: `}${message}`);

  if (errors.length > 0) {
    console.log(colors.red(`Schema validation failed with ${errors.length} error(s):`));
    errors.forEach(error => print(error, colors.red('•')));
  } else {
    console.log(colors.green.bold('✓ Schema validation passed!'));
  }
  const wireframes = readWireframes(folder, json);
  const hints = [...checkModel(json), ...checkWireframes(json, wireframes)];
  if (hints.length > 0) {
    console.log(colors.yellow(`${hints.length} hint(s):`));
    hints.forEach(hint => print(hint, colors.yellow('•')));
  }
  const questions = checkCompleteness(json, wireframes);
  if (questions.length > 0) {
    console.log(`Information Completeness Check, ${questions.length} question(s):`);
    questions.forEach(question => print(question, '?'));
  }
  console.log();
  return errors.length === 0;
}
