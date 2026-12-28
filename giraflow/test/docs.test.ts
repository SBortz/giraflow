import * as fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkModel } from '../src/shared/check-model.js';
import { createSchemaCheck } from '../src/shared/check-schema.js';

const read = (file: string) => fs.readFileSync(file, 'utf-8');
const checkSchema = createSchemaCheck(JSON.parse(read('../giraflow.schema.json')));
const jsonBlocks = (file: string) => [...read(file).matchAll(/```json\n([\s\S]*?)```/g)].map(match => match[1].trim());

const pages = fs.readdirSync('../docs').filter(name => name.endsWith('.md')).map(name => `../docs/${name}`);

describe.each(['../readme.md', 'README.md', ...pages].filter(file => jsonBlocks(file).length > 0))('%s', file => {
  // Those with "..." are to be filled in
  it.each(jsonBlocks(file).filter(block => !block.includes('"..."')))('has examples that fit the schema: %#', block => {
    const parts = block.startsWith('"specifications"') ? `{${block}}` : block;
    const parsed = JSON.parse(parts);
    const model = parsed.timeline
      ? parsed
      : { name: 'M', timeline: parsed.type ? [parsed] : [], ...(parsed.specifications && parsed) };
    expect(checkSchema(model)).toEqual([]);
    if (parsed.timeline) {
      const wrong = checkModel(model).filter(hint => !hint.message.startsWith('Where does this event come from'));
      expect(wrong).toEqual([]);
    }
  });
});

it('explains scenarios with the same example everywhere', () => {
  const [example] = jsonBlocks('../docs/scenarios.md').filter(block => block.startsWith('"specifications"'));
  expect(read('../docs/giraflow-ai-instructions.md')).toContain(example);
  expect(read('src/client/components/views/HowtoView.svelte')).toContain(example);
});
