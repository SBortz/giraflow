/**
 * What the editor says about the text
 */

import schema from '../../../../giraflow.schema.json';
import { checkModel, type Problem } from '../../shared/check-model.js';
import { createSchemaCheck } from '../../shared/check-schema.js';

export interface Finding extends Problem {
  /** An error does not fit the format. A hint does, but is probably not what was meant */
  severity: 'error' | 'hint';
}

let checkSchema: ReturnType<typeof createSchemaCheck> | undefined;

export function findProblems(json: unknown): Finding[] {
  checkSchema ??= createSchemaCheck(schema);
  return [
    ...checkSchema(json).map(problem => ({ ...problem, severity: 'error' as const })),
    ...checkModel(json).map(problem => ({ ...problem, severity: 'hint' as const })),
  ];
}
