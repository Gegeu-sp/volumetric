import { afterEach, describe, expect, it } from 'vitest';
import { DEMO_TRANSCRIPTION_FIXTURE } from '@volumetric/shared';
import { workoutSessions } from '../src/database/schema';
import { createTestApiApp, dispatchRequest } from './test-helper';

describe('Transcriptions & Uploads API integration', () => {
  const appsToClose: Array<{ close: () => Promise<void> }> = [];

  afterEach(async () => {
    while (appsToClose.length > 0) {
      const a = appsToClose.pop();
      if (a) await a.close();
    }
  });

  it('valida presign (MIME e limite 10 MB), gera demo offline e executa analyze com retry sem persistir sessão', async () => {
    let calls = 0;
    const mockVisionClient = {
      generateContent: async () => {
        calls += 1;
        if (calls < 3) {
          const err = new Error('429 Too Many Requests') as Error & { status?: number };
          err.status = 429;
          throw err;
        }
        return { text: JSON.stringify(DEMO_TRANSCRIPTION_FIXTURE) };
      },
    };

    const { app, dbService } = await createTestApiApp({ visionClient: mockVisionClient });
    appsToClose.push(app);

    const student = await dispatchRequest(app, 'POST', '/api/v1/students', {
      body: { studentCode: '14098', fullName: 'SUELI MENEZES PAIE' },
    });
    expect(student.status).toBe(201);

    // MIME inválido e tamanho > 10 MB rejeitados com 400
    const badMime = await dispatchRequest(app, 'POST', '/api/v1/uploads/presign', {
      body: {
        studentId: student.body.id,
        slot: 1,
        mimeType: 'application/pdf',
        sizeBytes: 1024,
      },
    });
    expect(badMime.status).toBe(400);

    const badSize = await dispatchRequest(app, 'POST', '/api/v1/uploads/presign', {
      body: {
        studentId: student.body.id,
        slot: 1,
        mimeType: 'image/png',
        sizeBytes: 11 * 1024 * 1024,
      },
    });
    expect(badSize.status).toBe(400);

    // Presign válido + upload local
    const presign1 = await dispatchRequest(app, 'POST', '/api/v1/uploads/presign', {
      body: {
        studentId: student.body.id,
        slot: 1,
        mimeType: 'image/png',
        sizeBytes: 64,
      },
    });
    expect(presign1.status).toBe(200);
    expect(presign1.body.method).toBe('PUT');
    expect(presign1.body.objectKey).toContain(student.body.id);

    const localPutPath = new URL(presign1.body.uploadUrl).pathname;
    const putRes = await dispatchRequest(app, 'PUT', localPutPath, {
      headers: { 'content-type': 'image/png' },
      body: Buffer.from('fake-png-bytes'),
    });
    expect(putRes.status).toBe(200);

    // Demo determinística respeitando ciclo e ignoreWarmup
    const demo = await dispatchRequest(app, 'POST', '/api/v1/transcriptions/demo', {
      body: { cycleRule: 'ciclo5', ignoreWarmup: true },
    });
    expect(demo.status).toBe(200);
    expect(demo.body.cycleReference).toBe('Ciclo 5 (3x12)');
    expect(demo.body.exercises.length).toBe(13);
    expect(demo.body.exercises[0].includeInVolume).toBe(false);
    expect(demo.body.exercises[2].includeInVolume).toBe(true);

    // Analyze com retry 429 -> sucesso na 3a tentativa
    const analyzed = await dispatchRequest(app, 'POST', '/api/v1/transcriptions/analyze', {
      body: {
        studentId: student.body.id,
        structureImageKey: presign1.body.objectKey,
        executionImageKey: null,
        cycleRule: 'header',
        ignoreWarmup: true,
      },
    });
    expect(analyzed.status).toBe(200);
    expect(calls).toBe(3);
    expect(analyzed.body.fromAI).toBe(true);
    expect(analyzed.body.exercises[2].muscleGroup).toBe('Dorsais');

    // Princípio I / SC-003: ZERO sessões persistidas antes da Revisão Obrigatória
    const savedRows = await dbService.db.select().from(workoutSessions);
    expect(savedRows).toHaveLength(0);
  });

  it('retorna 503 quando GEMINI_API_KEY está ausente e 502 quando upstream falha após retries', async () => {
    const noKeySetup = await createTestApiApp();
    appsToClose.push(noKeySetup.app);

    const s1 = await dispatchRequest(noKeySetup.app, 'POST', '/api/v1/students', {
      body: { studentCode: '100', fullName: 'ALUNO A' },
    });
    expect(s1.status).toBe(201);

    const p1 = await dispatchRequest(noKeySetup.app, 'POST', '/api/v1/uploads/presign', {
      body: { studentId: s1.body.id, slot: 1, mimeType: 'image/png', sizeBytes: 12 },
    });
    await dispatchRequest(noKeySetup.app, 'PUT', new URL(p1.body.uploadUrl).pathname, {
      headers: { 'content-type': 'image/png' },
      body: Buffer.from('abc'),
    });

    const res503 = await dispatchRequest(noKeySetup.app, 'POST', '/api/v1/transcriptions/analyze', {
      body: {
        studentId: s1.body.id,
        structureImageKey: p1.body.objectKey,
        cycleRule: 'header',
        ignoreWarmup: true,
      },
    });
    expect(res503.status).toBe(503);

    const failSetup = await createTestApiApp({
      visionClient: {
        generateContent: async () => {
          const err = new Error('500 Internal') as Error & { status?: number };
          err.status = 500;
          throw err;
        },
      },
    });
    appsToClose.push(failSetup.app);

    const s2 = await dispatchRequest(failSetup.app, 'POST', '/api/v1/students', {
      body: { studentCode: '200', fullName: 'ALUNO B' },
    });
    const p2 = await dispatchRequest(failSetup.app, 'POST', '/api/v1/uploads/presign', {
      body: { studentId: s2.body.id, slot: 1, mimeType: 'image/png', sizeBytes: 12 },
    });
    await dispatchRequest(failSetup.app, 'PUT', new URL(p2.body.uploadUrl).pathname, {
      headers: { 'content-type': 'image/png' },
      body: Buffer.from('abc'),
    });

    const res502 = await dispatchRequest(failSetup.app, 'POST', '/api/v1/transcriptions/analyze', {
      body: {
        studentId: s2.body.id,
        structureImageKey: p2.body.objectKey,
        cycleRule: 'header',
        ignoreWarmup: true,
      },
    });
    expect(res502.status).toBe(502);
  });
});
