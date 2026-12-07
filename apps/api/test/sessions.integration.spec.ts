import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { calculateWorkoutMetrics } from '@volumetric/shared';
import type { DatabaseService } from '../src/database/database.service';
import { workoutExercises, workoutSessions } from '../src/database/schema';
import { createTestApiApp, dispatchRequest } from './test-helper';

describe('Sessions API integration', () => {
  let app: INestApplication;
  let dbService: DatabaseService;

  beforeEach(async () => {
    const setup = await createTestApiApp();
    app = setup.app;
    dbService = setup.dbService;
  });

  afterEach(async () => {
    await app.close();
  });

  it('persiste sessão revisada, audita JSONB, valida colunas geradas PostgreSQL, aprende mapeamentos e remove em cascata', async () => {
    const student = await dispatchRequest(app, 'POST', '/api/v1/students', {
      body: { studentCode: '14098', fullName: 'SUELI MENEZES PAIE' },
    });
    expect(student.status).toBe(201);

    // Rejeita lista vazia de exercícios
    const emptyErr = await dispatchRequest(
      app,
      'POST',
      `/api/v1/students/${student.body.id}/sessions`,
      {
        body: {
          workoutDate: '2026-12-07',
          splitLabel: 'Parcela C',
          learnMappings: true,
          exercises: [],
        },
      },
    );
    expect(emptyErr.status).toBe(400);

    const payloadExercises = [
      {
        sequenceOrder: 1,
        exerciseName: 'AQUECIMENTO GERAL',
        equipment: 'COLCHONETE',
        exerciseType: 'Aquecimento' as const,
        muscleGroup: 'Cárdio / Mobilidade' as const,
        includeInVolume: false,
        sets: 2,
        repsPerSet: 10,
        loadKg: 0,
      },
      {
        sequenceOrder: 2,
        exerciseName: 'PUXADA FRONTAL CUSTOM',
        equipment: 'LAT PULL DOWN',
        exerciseType: 'Principal' as const,
        muscleGroup: 'Dorsais' as const,
        includeInVolume: true,
        sets: 3,
        repsPerSet: 12,
        loadKg: 25,
      },
      {
        sequenceOrder: 3,
        exerciseName: 'PRANCHA ISOMÉTRICA',
        equipment: null,
        exerciseType: 'Principal' as const,
        muscleGroup: 'Core / Abdômen' as const,
        includeInVolume: true,
        sets: 3,
        repsPerSet: 15,
        loadKg: null,
      },
    ];

    const expectedMetrics = calculateWorkoutMetrics(payloadExercises);
    const rawAiResponse = { metadata: { workout_split: 'Parcela C' }, raw: true };

    const created = await dispatchRequest(
      app,
      'POST',
      `/api/v1/students/${student.body.id}/sessions`,
      {
        body: {
          workoutDate: '2026-12-07',
          splitLabel: 'Parcela C',
          cycleReference: 'Ciclo 5 (3x12)',
          rawAiResponse,
          learnMappings: true,
          exercises: payloadExercises,
        },
      },
    );
    expect(created.status).toBe(201);

    expect(created.body.totalSets).toBe(expectedMetrics.totalSets);
    expect(created.body.totalReps).toBe(expectedMetrics.totalReps);
    expect(created.body.totalTonnage).toBe(expectedMetrics.totalTonnage);
    expect(created.body.metrics).toEqual(expectedMetrics);

    // Verifica colunas GENERATED ALWAYS AS ... STORED diretamente no PostgreSQL
    expect(created.body.exercises[0].loadKg).toBeNull();
    expect(created.body.exercises[0].totalReps).toBe(20);
    expect(created.body.exercises[0].tonnageKg).toBe(0);
    expect(created.body.exercises[1].totalReps).toBe(36);
    expect(created.body.exercises[1].tonnageKg).toBe(900);
    expect(created.body.exercises[2].tonnageKg).toBe(0);

    // Verifica auditoria JSONB em raw_ai_response
    const [dbSession] = await dbService.db
      .select()
      .from(workoutSessions)
      .where(eq(workoutSessions.id, created.body.id));
    expect(dbSession.rawAiResponse).toEqual(rawAiResponse);

    // Verifica aprendizado no dicionário de mapeamentos
    const mappings = await dispatchRequest(app, 'GET', '/api/v1/mappings');
    expect(mappings.status).toBe(200);
    expect(
      mappings.body.some(
        (m: { exerciseKeyword: string; muscleGroup: string }) =>
          m.exerciseKeyword === 'PUXADA FRONTAL CUSTOM' && m.muscleGroup === 'Dorsais',
      ),
    ).toBe(true);

    // Histórico do aluno
    const history = await dispatchRequest(
      app,
      'GET',
      `/api/v1/students/${student.body.id}/sessions`,
    );
    expect(history.status).toBe(200);
    expect(history.body).toHaveLength(1);
    expect(history.body[0].muscleGroupCount).toBe(2);

    // Exclusão em cascata remove exercícios
    const del = await dispatchRequest(app, 'DELETE', `/api/v1/sessions/${created.body.id}`);
    expect(del.status).toBe(204);

    const remainingExercises = await dbService.db
      .select()
      .from(workoutExercises)
      .where(eq(workoutExercises.sessionId, created.body.id));
    expect(remainingExercises).toHaveLength(0);
  });
});
