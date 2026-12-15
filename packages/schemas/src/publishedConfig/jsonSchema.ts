import { z } from 'zod';
import { publishedConfigResponseSchema } from './schema';

/**
 * The published-config contract as JSON Schema (draft 2020-12, what OpenAPI 3.1 uses), describing
 * what the server may send. `examples/publishedConfig.schema.json` is this value, written by
 * `npm run export:json-schema`; a test fails when the two differ.
 */
export function publishedConfigJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(publishedConfigResponseSchema, { target: 'draft-2020-12', io: 'input' }) as Record<string, unknown>;
}
