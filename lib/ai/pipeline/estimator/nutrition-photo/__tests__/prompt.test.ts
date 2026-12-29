import { describe, expect, it } from 'vitest';
import { NUTRITION_PHOTO_SYSTEM_PROMPT } from '../prompt';

describe('nutrition photo prompt', () => {
  it('closes every section it opens, once', () => {
    const sections = [
      'context',
      'untrusted_content_policy',
      'instructions',
      'photo_kinds',
      'transcription_rules',
      'estimate_rules',
      'output_fields',
    ];
    for (const name of sections) {
      expect(NUTRITION_PHOTO_SYSTEM_PROMPT.split(`\n<${name}>\n`)).toHaveLength(
        2
      );
      expect(NUTRITION_PHOTO_SYSTEM_PROMPT.split(`\n</${name}>`)).toHaveLength(
        2
      );
    }
  });
});
