import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { createTestApiApp, dispatchRequest } from './test-helper';

describe('Mappings API integration', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const setup = await createTestApiApp();
    app = setup.app;
  });

  afterEach(async () => {
    await app.close();
  });

  it('lista regras semeadas, faz upsert, valida segmento inválido (400), atualiza, remove e sobrescreve demo', async () => {
    const initial = await dispatchRequest(app, 'GET', '/api/v1/mappings');
    expect(initial.status).toBe(200);
    expect(initial.body.length).toBeGreaterThanOrEqual(28);

    // Grupo muscular inválido -> 400
    const badPost = await dispatchRequest(app, 'POST', '/api/v1/mappings', {
      body: { exerciseKeyword: 'TESTE', muscleGroup: 'Grupo Invalido' },
    });
    expect(badPost.status).toBe(400);

    // Upsert sobrescrevendo regra de SWING para Glúteos
    const upserted = await dispatchRequest(app, 'POST', '/api/v1/mappings', {
      body: { exerciseKeyword: 'swing', muscleGroup: 'Glúteos' },
    });
    expect(upserted.status).toBe(201);
    expect(upserted.body.exerciseKeyword).toBe('SWING');
    expect(upserted.body.muscleGroup).toBe('Glúteos');

    // Demo reflete imediatamente a regra customizada
    const demo = await dispatchRequest(app, 'POST', '/api/v1/transcriptions/demo', {
      body: { cycleRule: 'header', ignoreWarmup: true },
    });
    expect(demo.status).toBe(200);
    const swingExercise = demo.body.exercises.find((e: { exerciseName: string }) =>
      e.exerciseName.includes('SWING'),
    );
    expect(swingExercise.muscleGroup).toBe('Glúteos');

    // PATCH inválido -> 400
    const badPatch = await dispatchRequest(
      app,
      'PATCH',
      `/api/v1/mappings/${upserted.body.id}`,
      { body: { muscleGroup: 'Invalido' } },
    );
    expect(badPatch.status).toBe(400);

    // PATCH válido -> 200
    const patched = await dispatchRequest(
      app,
      'PATCH',
      `/api/v1/mappings/${upserted.body.id}`,
      { body: { muscleGroup: 'Posteriores' } },
    );
    expect(patched.status).toBe(200);
    expect(patched.body.muscleGroup).toBe('Posteriores');

    // DELETE -> 204
    const del = await dispatchRequest(
      app,
      'DELETE',
      `/api/v1/mappings/${upserted.body.id}`,
    );
    expect(del.status).toBe(204);
  });
});
