/** What does not fit the schema, in words that help. Used by the editor and by giraflow view --validate */

import type { ErrorObject } from 'ajv';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { labelOf, type Problem } from './check-model.js';

type Schema = Record<string, any>;

/** @returns What to do with a parsed file. Throws if the schema itself makes no sense */
export function createSchemaCheck(schema: Schema): (json: unknown) => Problem[] {
  // Both packages are CommonJS, which Node and Vite see differently
  const AjvClass = (Ajv as any).default ?? Ajv;
  const ajv = new AjvClass({ allErrors: true, strict: false });
  ((addFormats as any).default ?? addFormats)(ajv);
  const validate = ajv.compile(byType(schema, schema));
  return json => (validate(json) ? [] : explain(validate.errors ?? [], json));
}

/**
 * An element is an event, a state, an actor or a command. If it is none of them, a validator says what is wrong with it
 * as each of the four. So "one of these" becomes "if the type is event, then this", which accepts the same, but only
 * says what is wrong with it as the one it claims to be.
 */
function byType(schema: unknown, root: Schema): any {
  if (Array.isArray(schema)) return schema.map(item => byType(item, root));
  if (typeof schema !== 'object' || schema === null) return schema;
  const result: Schema = Object.fromEntries(
    Object.entries(schema).map(([key, value]) => [key, byType(value, root)])
  );
  if (!Array.isArray(result.oneOf)) return result;

  const resolved = result.oneOf.map((alternative: Schema) =>
    typeof alternative.$ref === 'string'
      ? alternative.$ref.split('/').slice(1).reduce((place: any, key: string) => place?.[key], root)
      : alternative
  );
  const types = resolved.map((alternative: Schema) => alternative?.properties?.type?.const);
  if (types.includes(undefined)) return result;

  const { oneOf, ...rest } = result;
  return {
    ...rest,
    type: 'object',
    required: ['type'],
    properties: { type: { enum: [...new Set(types)] } },
    allOf: [...new Set(types)].map(type => {
      const alternatives = oneOf.filter((_: Schema, i: number) => types[i] === type);
      const required = resolved
        .filter((_: Schema, i: number) => types[i] === type)
        .map((alternative: Schema) => alternative.required ?? []);
      return {
        if: { required: ['type'], properties: { type: { const: type } } },
        // The same type twice, like a command that succeeds or fails: what only the later one needs decides
        then: alternatives.reduce((first: Schema, second: Schema, i: number) => ({
          if: { required: required[i].filter((key: string) => !required[0].includes(key)) },
          then: second,
          else: first,
        })),
      };
    }),
  };
}

function explain(errors: ErrorObject[], json: unknown): Problem[] {
  const problems = new Map<string, Problem>();
  const add = (instancePath: string, message: string) => {
    const path = instancePath
      .split('/')
      .slice(1)
      .map(key => key.replace(/~1/g, '/').replace(/~0/g, '~'))
      .map(key => (/^\d+$/.test(key) ? Number(key) : key));
    problems.set(`${instancePath} ${message}`, { path, label: labelOf(json, path), message });
  };
  const nameOf = (instancePath: string) => {
    const key = instancePath.split('/').at(-1);
    return !key ? 'The model' : /^\d+$/.test(key) ? 'This' : `"${key}"`;
  };

  for (const { keyword, instancePath, params, message } of errors) {
    // Where several kinds of values are allowed, each of them complains
    const hasAlternatives = errors.some(e => e.keyword === 'oneOf' && e.instancePath === instancePath);
    if (keyword === 'if' || (keyword === 'type' && hasAlternatives)) continue;
    if (keyword === 'oneOf') {
      const kinds = errors
        .filter(e => e.keyword === 'type' && e.instancePath === instancePath)
        .map(e => (e.params.type === 'array' ? 'a list' : `a ${e.params.type}`));
      const isExplained = errors.some(
        e => !['type', 'oneOf'].includes(e.keyword) && e.instancePath.startsWith(instancePath)
      );
      if (!isExplained) add(instancePath, `${nameOf(instancePath)} has to be ${kinds.join(' or ')}`);
    } else if (keyword === 'required') add(instancePath, `"${params.missingProperty}" is missing`);
    else if (keyword === 'additionalProperties') {
      add(`${instancePath}/${params.additionalProperty}`, `"${params.additionalProperty}" is not known here`);
    } else if (keyword === 'enum') {
      add(instancePath, `${nameOf(instancePath)} has to be one of: ${params.allowedValues.join(', ')}`);
    } else if (keyword === 'pattern' && instancePath === '/version') {
      add(instancePath, '"version" has to be like 1.0.0');
    } else add(instancePath, `${nameOf(instancePath)} ${message}`);
  }
  return [...problems.values()];
}
