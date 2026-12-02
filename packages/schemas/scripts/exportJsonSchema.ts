/**
 * Writes examples/publishedConfig.schema.json from the zod schema, for the team building the
 * getPublishedConfig API. Run: `npm run export:json-schema -w @ezazi/schemas`.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { publishedConfigJsonSchema } from '../src/publishedConfig/jsonSchema';

const target = resolve(__dirname, '../examples/publishedConfig.schema.json');
writeFileSync(target, `${JSON.stringify(publishedConfigJsonSchema(), null, 2)}\n`);
console.log(`Wrote ${target}`);
