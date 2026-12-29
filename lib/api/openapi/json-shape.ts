import type { JsonSchema } from '@/lib/api/openapi/components';

export const nullableNumber: JsonSchema = { type: ['number', 'null'] };
export const nullableString: JsonSchema = { type: ['string', 'null'] };
export const uuid: JsonSchema = { type: 'string', format: 'uuid' };

export function object(
  properties: Record<string, JsonSchema>,
  required: string[] = Object.keys(properties)
): JsonSchema {
  return { type: 'object', additionalProperties: false, required, properties };
}

export const array = (items: JsonSchema): JsonSchema => ({
  type: 'array',
  items,
});
