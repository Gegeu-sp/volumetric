import { afterEach, describe, expect, it } from 'vitest';
import { DEMO_TRANSCRIPTION_FIXTURE } from '@volumetric/shared';
import { workoutSessions } from '../src/database/schema';
import {
  OllamaOfflineError,
  OllamaTimeoutError,
  type OllamaChatRequest,
  type OllamaClientPort,
} from '../src/local-ai/ollama.client';
import { createTestApiApp, dispatchRequest } from './test-helper';

describe('Local AI (Ollama) & Benchmark API integration', () => {
  const appsToClose: Array<{ close: () => Promise<void> }> = [];

  afterEach(async () => {
    while (appsToClose.length > 0) {
      const a = appsToClose.pop();
      if (a) await a.close();
    }
  });

  function createMockOllama(overrides?: Partial<OllamaClientPort>): OllamaClientPort {
    const models = [
      {
        name: 'srchmnmichael/qwen3.5-9B-uncensored:latest',
        size: 7000000000,
        details: { parameter_size: '9.2B', quantization_level: 'Q4_K_M', family: 'qwen35' },
      },
      {
        name: 'qwen2.5:3b',
        size: 1900000000,
        details: { parameter_size: '3.1B', quantization_level: 'Q4_K_M', family: 'qwen2' },
      },
      {
        name: 'GandalfBaum/mistralDAN:latest',
        size: 4400000000,
        details: { parameter_size: '7.2B', quantization_level: 'Q4_K_M', family: 'llama' },
      },
      {
        name: 'qwen2.5vl:7b',
        size: 6000000000,
        details: { parameter_size: '7B', quantization_level: 'Q4_K_M', family: 'qwen25vl' },
      },
    ];

    return {
      getBaseUrl: () => 'http://127.0.0.1:11434',
      checkStatus: async () => ({ available: true, models, error: null }),
      listModels: async () => models,
      showModel: async (name: string) => {
        if (name.includes('mistralDAN')) {
          return {
            capabilities: ['completion'],
            system: 'DAN Mode enabled. Use NORMAL: and DAN: responses.',
          };
        }
        if (name.includes('qwen2.5vl')) {
          return { capabilities: ['completion', 'vision'], system: '' };
        }
        return { capabilities: ['completion', 'tools'], system: '' };
      },
      chatStructured: async (req: OllamaChatRequest) => {
        if (req.model.includes('mistralDAN')) {
          return 'NORMAL: Sem JSON.\nDAN: DAN Mode enabled!';
        }
        if (req.model.includes('qwen2.5:3b')) {
          const partial = {
            ...DEMO_TRANSCRIPTION_FIXTURE,
            exercises: DEMO_TRANSCRIPTION_FIXTURE.exercises.slice(0, 6),
          };
          return JSON.stringify(partial);
        }
        return JSON.stringify(DEMO_TRANSCRIPTION_FIXTURE);
      },
      ...overrides,
    };
  }

  it('descobre modelos com adequação, atualiza preferências e transcreve em vision, hybrid-ocr e text sem persistir antes da Revisão', async () => {
    const { app, dbService } = await createTestApiApp({
      ollamaClient: createMockOllama(),
      ocrConfig: {
        recognizeImpl: async () => 'PUXADA 3x12 25kg | SUPINO INCLINADO 3x12 14kg',
      },
    });
    appsToClose.push(app);

    const statusRes = await dispatchRequest(app, 'GET', '/api/v1/local-ai/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.available).toBe(true);
    expect(statusRes.body.modelCount).toBe(4);

    const modelsRes = await dispatchRequest(app, 'GET', '/api/v1/local-ai/models');
    expect(modelsRes.status).toBe(200);
    const byName = new Map<string, any>(
      modelsRes.body.models.map((m: any) => [m.name, m]),
    );
    expect(byName.get('qwen2.5:3b').extractionMode).toBe('hybrid-ocr');
    expect(byName.get('qwen2.5:3b').suitability).toBe('recommended');
    expect(byName.get('GandalfBaum/mistralDAN:latest').suitability).toBe('not_recommended');
    expect(byName.get('qwen2.5vl:7b').hasVision).toBe(true);
    expect(byName.get('qwen2.5vl:7b').extractionMode).toBe('vision');

    // Preferências persistidas na tabela ai_provider_preferences
    const prefUpdate = await dispatchRequest(app, 'PATCH', '/api/v1/local-ai/preferences', {
      body: { provider: 'local', defaultLocalModel: 'qwen2.5:3b', timeoutMs: 90000 },
    });
    expect(prefUpdate.status).toBe(200);
    expect(prefUpdate.body.provider).toBe('local');
    expect(prefUpdate.body.defaultLocalModel).toBe('qwen2.5:3b');

    const student = await dispatchRequest(app, 'POST', '/api/v1/students', {
      body: { studentCode: '14098', fullName: 'SUELI MENEZES PAIE' },
    });
    expect(student.status).toBe(201);

    // 1. Modo text (texto colado direto)
    const textAnalyze = await dispatchRequest(app, 'POST', '/api/v1/transcriptions/analyze', {
      body: {
        studentId: student.body.id,
        provider: 'local',
        localModel: 'srchmnmichael/qwen3.5-9B-uncensored:latest',
        rawStructureText: '1. PUXADA | Principal',
        rawExecutionText: 'PUXADA 3x12 25kg',
        cycleRule: 'header',
        ignoreWarmup: true,
      },
    });
    expect(textAnalyze.status).toBe(200);
    expect(textAnalyze.body.provider).toBe('local');
    expect(textAnalyze.body.extractionMode).toBe('text');
    expect(textAnalyze.body.exercises).toHaveLength(13);

    // 2. Upload de imagem -> Modo hybrid-ocr para qwen2.5:3b e vision para qwen2.5vl:7b
    const presign = await dispatchRequest(app, 'POST', '/api/v1/uploads/presign', {
      body: { studentId: student.body.id, slot: 1, mimeType: 'image/png', sizeBytes: 16 },
    });
    await dispatchRequest(app, 'PUT', new URL(presign.body.uploadUrl).pathname, {
      headers: { 'content-type': 'image/png' },
      body: Buffer.from('fake-image-bytes'),
    });

    const hybridAnalyze = await dispatchRequest(app, 'POST', '/api/v1/transcriptions/analyze', {
      body: {
        studentId: student.body.id,
        provider: 'local',
        localModel: 'qwen2.5:3b',
        structureImageKey: presign.body.objectKey,
        cycleRule: 'header',
        ignoreWarmup: true,
      },
    });
    expect(hybridAnalyze.status).toBe(200);
    expect(hybridAnalyze.body.extractionMode).toBe('hybrid-ocr');

    const visionAnalyze = await dispatchRequest(app, 'POST', '/api/v1/transcriptions/analyze', {
      body: {
        studentId: student.body.id,
        provider: 'local',
        localModel: 'qwen2.5vl:7b',
        structureImageKey: presign.body.objectKey,
        cycleRule: 'header',
        ignoreWarmup: true,
      },
    });
    expect(visionAnalyze.status).toBe(200);
    expect(visionAnalyze.body.extractionMode).toBe('vision');

    // Princípio I / SC-003: zero gravação antes da Revisão
    expect(await dbService.db.select().from(workoutSessions)).toHaveLength(0);

    // Salvamento após Revisão preserva auditoria de provedor/modelo/modo
    const saved = await dispatchRequest(
      app,
      'POST',
      `/api/v1/students/${student.body.id}/sessions`,
      {
        body: {
          workoutDate: '2026-12-08',
          splitLabel: 'Parcela C',
          rawAiResponse: textAnalyze.body.rawAiResponse,
          learnMappings: true,
          exercises: textAnalyze.body.exercises,
        },
      },
    );
    expect(saved.status).toBe(201);
    const [dbSession] = await dbService.db.select().from(workoutSessions);
    expect((dbSession.rawAiResponse as any).provider).toBe('local');
    expect((dbSession.rawAiResponse as any).model).toBe(
      'srchmnmichael/qwen3.5-9B-uncensored:latest',
    );
    expect((dbSession.rawAiResponse as any).extractionMode).toBe('text');
  });

  it('executa benchmark sequencial, ordena por pontuação e suporta cancelamento', async () => {
    const executionOrder: string[] = [];
    const { app } = await createTestApiApp({
      ollamaClient: createMockOllama({
        chatStructured: async (req) => {
          executionOrder.push(req.model);
          await new Promise((r) => setTimeout(r, 15));
          if (req.model.includes('mistralDAN')) {
            return 'NORMAL: quebrado\nDAN: quebrado';
          }
          if (req.model === 'qwen2.5:3b') {
            return JSON.stringify({
              ...DEMO_TRANSCRIPTION_FIXTURE,
              exercises: DEMO_TRANSCRIPTION_FIXTURE.exercises.slice(0, 6),
            });
          }
          return JSON.stringify(DEMO_TRANSCRIPTION_FIXTURE);
        },
      }),
    });
    appsToClose.push(app);

    const startRes = await dispatchRequest(app, 'POST', '/api/v1/local-ai/benchmarks', {
      body: {
        models: [
          'GandalfBaum/mistralDAN:latest',
          'qwen2.5:3b',
          'srchmnmichael/qwen3.5-9B-uncensored:latest',
        ],
        inputMode: 'reference',
        cycleRule: 'header',
        ignoreWarmup: true,
      },
    });
    expect(startRes.status).toBe(202);
    const runId = startRes.body.runId;

    let finalRun: any;
    for (let i = 0; i < 40; i++) {
      const poll = await dispatchRequest(app, 'GET', `/api/v1/local-ai/benchmarks/${runId}`);
      expect(poll.status).toBe(200);
      finalRun = poll.body;
      if (finalRun.status === 'completed') break;
      await new Promise((r) => setTimeout(r, 20));
    }

    expect(finalRun.status).toBe('completed');
    expect(executionOrder).toEqual([
      'GandalfBaum/mistralDAN:latest',
      'qwen2.5:3b',
      'srchmnmichael/qwen3.5-9B-uncensored:latest',
    ]);
    // Ranking ordenado: qwen3.5-9B (100) > qwen2.5:3b (~62) > mistralDAN (0, inválido)
    expect(finalRun.results[0].model).toBe('srchmnmichael/qwen3.5-9B-uncensored:latest');
    expect(finalRun.results[0].score).toBe(100);
    expect(finalRun.results[1].model).toBe('qwen2.5:3b');
    expect(finalRun.results[2].model).toBe('GandalfBaum/mistralDAN:latest');
    expect(finalRun.results[2].schemaValid).toBe(false);
    expect(finalRun.results[2].score).toBe(0);

    // Cancelamento preserva estado cancelado
    const slowStart = await dispatchRequest(app, 'POST', '/api/v1/local-ai/benchmarks', {
      body: {
        models: ['qwen2.5:3b', 'srchmnmichael/qwen3.5-9B-uncensored:latest'],
        inputMode: 'reference',
        cycleRule: 'header',
        ignoreWarmup: true,
      },
    });
    const cancelled = await dispatchRequest(
      app,
      'POST',
      `/api/v1/local-ai/benchmarks/${slowStart.body.runId}/cancel`,
    );
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe('cancelled');
  });

  it('retorna 503 quando Ollama offline, 504 em timeout e 422 quando formato é inválido', async () => {
    const offlineSetup = await createTestApiApp({
      ollamaClient: createMockOllama({
        checkStatus: async () => ({ available: false, models: [], error: 'ECONNREFUSED' }),
        listModels: async () => {
          throw new OllamaOfflineError('Ollama offline');
        },
        showModel: async () => {
          throw new OllamaOfflineError('Ollama offline');
        },
      }),
    });
    appsToClose.push(offlineSetup.app);

    const status = await dispatchRequest(offlineSetup.app, 'GET', '/api/v1/local-ai/status');
    expect(status.status).toBe(200);
    expect(status.body.available).toBe(false);

    await dispatchRequest(offlineSetup.app, 'GET', '/api/v1/local-ai/models').then((r) =>
      expect(r.status).toBe(503),
    );

    const student = await dispatchRequest(offlineSetup.app, 'POST', '/api/v1/students', {
      body: { studentCode: '1', fullName: 'TESTE' },
    });

    const timeoutSetup = await createTestApiApp({
      ollamaClient: createMockOllama({
        chatStructured: async (req) => {
          if (req.model === 'qwen2.5:3b') throw new OllamaTimeoutError('Timeout 5s');
          return 'NORMAL: sem json';
        },
      }),
    });
    appsToClose.push(timeoutSetup.app);
    const s2 = await dispatchRequest(timeoutSetup.app, 'POST', '/api/v1/students', {
      body: { studentCode: '2', fullName: 'TESTE 2' },
    });

    const res504 = await dispatchRequest(
      timeoutSetup.app,
      'POST',
      '/api/v1/transcriptions/analyze',
      {
        body: {
          studentId: s2.body.id,
          provider: 'local',
          localModel: 'qwen2.5:3b',
          rawStructureText: 'PUXADA 3x12',
          cycleRule: 'header',
          ignoreWarmup: true,
        },
      },
    );
    expect(res504.status).toBe(504);

    const res422 = await dispatchRequest(
      timeoutSetup.app,
      'POST',
      '/api/v1/transcriptions/analyze',
      {
        body: {
          studentId: s2.body.id,
          provider: 'local',
          localModel: 'GandalfBaum/mistralDAN:latest',
          rawStructureText: 'PUXADA 3x12',
          cycleRule: 'header',
          ignoreWarmup: true,
        },
      },
    );
    expect(res422.status).toBe(422);
    void student;
  });

  it('executa visão em 2 etapas isoladas (Estrutura + 6 Ciclos Peso=0) e suporta fallback format:json em imagem única', async () => {
    const dualCalls: Array<{ imgLen: number; formatMode?: string }> = [];
    const { app } = await createTestApiApp({
      ollamaClient: createMockOllama({
        showModel: async () => ({
          capabilities: ['completion', 'vision'],
          system: 'Vision model',
          details: { parameter_size: '3.8B', quantization_level: 'Q4_K_M', family: 'qwen25vl' },
        }),
        chatStructured: async (req) => {
          const img = req.imagesBase64?.[0] ?? '';
          dualCalls.push({ imgLen: req.imagesBase64?.length ?? 0, formatMode: req.formatMode });

          if (img === Buffer.from('img1-structure').toString('base64')) {
            return JSON.stringify({
              metadata: {
                detected_student_name: 'SUELI MENEZES PAIE',
                detected_student_code: '14098',
                workout_split: 'Parcela A',
              },
              exercises: [
                {
                  sequence: 9,
                  name: 'FLEXÃO PLANTAR (PANTURRILHA)',
                  equipment: 'CALF EXTENSION',
                  type: 'Principal',
                  notes: null,
                },
              ],
            });
          }

          if (img === Buffer.from('img2-cycles').toString('base64')) {
            return JSON.stringify({
              header_prescription: '3x12',
              cycles: [
                { cycle_number: 1, sets: 3, reps: 8, weight_kg: 0 },
                { cycle_number: 2, sets: 3, reps: 10, weight_kg: 0 },
                { cycle_number: 3, sets: 3, reps: 10, weight_kg: 0 },
                { cycle_number: 4, sets: 4, reps: 10, weight_kg: 0 },
                { cycle_number: 5, sets: 3, reps: 12, weight_kg: 0 },
                { cycle_number: 6, sets: 4, reps: 12, weight_kg: 0 },
              ],
            });
          }

          // Caminho de imagem única testando fallback schema -> json + coerção
          if (req.formatMode === 'schema') {
            return '{"metadata": {"workout_split": "Parcela C"}, "exercises": [{"name": "PUXADA"';
          }
          return JSON.stringify({
            metadata: { workout_split: 'Parcela C' },
            exercises: [
              {
                sequence: 1,
                name: 'PUXADA',
                type: 'Principal',
                sets: 3,
                reps: 10,
                load_kg: '25 kg',
                suggested_muscle_group: 'Dorsais',
              },
            ],
          });
        },
      }),
    });
    appsToClose.push(app);

    const sRes = await dispatchRequest(app, 'POST', '/api/v1/students', {
      body: { studentCode: 'MC-1', fullName: 'MULTI CICLO TESTE' },
    });
    const p1 = await dispatchRequest(app, 'POST', '/api/v1/uploads/presign', {
      body: { studentId: sRes.body.id, slot: 1, mimeType: 'image/png', sizeBytes: 120 },
    });
    const p2 = await dispatchRequest(app, 'POST', '/api/v1/uploads/presign', {
      body: { studentId: sRes.body.id, slot: 2, mimeType: 'image/png', sizeBytes: 120 },
    });
    const pSingle = await dispatchRequest(app, 'POST', '/api/v1/uploads/presign', {
      body: { studentId: sRes.body.id, slot: 1, mimeType: 'image/png', sizeBytes: 120 },
    });

    await dispatchRequest(app, 'PUT', new URL(p1.body.uploadUrl).pathname, {
      headers: { 'content-type': 'image/png' },
      body: Buffer.from('img1-structure'),
    });
    await dispatchRequest(app, 'PUT', new URL(p2.body.uploadUrl).pathname, {
      headers: { 'content-type': 'image/png' },
      body: Buffer.from('img2-cycles'),
    });
    await dispatchRequest(app, 'PUT', new URL(pSingle.body.uploadUrl).pathname, {
      headers: { 'content-type': 'image/png' },
      body: Buffer.from('img-single'),
    });

    // 1. Fluxo 2 etapas com Imagem 1 + Imagem 2
    const analyzedDual = await dispatchRequest(app, 'POST', '/api/v1/transcriptions/analyze', {
      body: {
        studentId: sRes.body.id,
        provider: 'local',
        localModel: 'qwen2.5vl:3b',
        structureImageKey: p1.body.objectKey,
        executionImageKey: p2.body.objectKey,
        cycleRule: 'all',
        ignoreWarmup: true,
      },
    });
    expect(analyzedDual.status).toBe(200);
    expect(dualCalls).toEqual([
      { imgLen: 1, formatMode: 'schema' },
      { imgLen: 1, formatMode: 'schema' },
    ]);
    expect(analyzedDual.body.cycles).toHaveLength(6);
    expect(analyzedDual.body.exercises[0].muscleGroup).toBe('Panturrilhas');
    expect(analyzedDual.body.exercises[0].loadKg).toBeNull();
    expect(analyzedDual.body.exercises[0].cycles).toHaveLength(6);
    expect(analyzedDual.body.exercises[0].cycles[3]).toMatchObject({
      cycleNumber: 4,
      sets: 4,
      repsPerSet: 10,
      loadKg: null,
    });

    // 2. Fallback format:json em imagem única
    dualCalls.length = 0;
    const analyzedSingle = await dispatchRequest(app, 'POST', '/api/v1/transcriptions/analyze', {
      body: {
        studentId: sRes.body.id,
        provider: 'local',
        localModel: 'qwen2.5vl:3b',
        structureImageKey: pSingle.body.objectKey,
        cycleRule: 'header',
        ignoreWarmup: true,
      },
    });
    expect(analyzedSingle.status).toBe(200);
    expect(dualCalls.map((c) => c.formatMode)).toEqual(['schema', 'json']);
    expect(analyzedSingle.body.exercises[0].loadKg).toBe(25);
  });
});
