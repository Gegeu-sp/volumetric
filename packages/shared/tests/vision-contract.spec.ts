import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import Ajv2020 from 'ajv/dist/2020';
import { describe, expect, it } from 'vitest';
import { DEMO_TRANSCRIPTION_FIXTURE } from '../src/constants';
import { VisionTranscriptionSchema } from '../src/schemas';

describe('Vision Transcription JSON Schema contract', () => {
  const schemaPath = resolve(
    __dirname,
    '../../../specs/001-workout-volume-tracking/contracts/vision-transcription.schema.json',
  );
  const rawSchema = JSON.parse(readFileSync(schemaPath, 'utf-8'));
  const ajv = new Ajv2020({ allErrors: true });
  const validate = ajv.compile(rawSchema);

  it('valida o payload demo contra o JSON Schema oficial e Zod', () => {
    const ajvValid = validate(DEMO_TRANSCRIPTION_FIXTURE);
    expect(validate.errors).toBeNull();
    expect(ajvValid).toBe(true);

    const zodParsed = VisionTranscriptionSchema.safeParse(DEMO_TRANSCRIPTION_FIXTURE);
    expect(zodParsed.success).toBe(true);
  });

  it('rejeita segmento muscular fora da taxonomia canônica', () => {
    const invalidPayload = {
      ...DEMO_TRANSCRIPTION_FIXTURE,
      exercises: [
        {
          ...DEMO_TRANSCRIPTION_FIXTURE.exercises[0],
          suggested_muscle_group: 'Grupo Inexistente',
        },
      ],
    };

    expect(validate(invalidPayload)).toBe(false);
    expect(VisionTranscriptionSchema.safeParse(invalidPayload).success).toBe(false);
  });
});
