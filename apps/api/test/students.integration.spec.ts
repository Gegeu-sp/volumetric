import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { createTestApiApp, dispatchRequest } from './test-helper';

describe('Students API integration', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const setup = await createTestApiApp();
    app = setup.app;
  });

  afterEach(async () => {
    await app.close();
  });

  it('cria, busca (?q=), atualiza, bloqueia duplicidade case-insensitive (409) e exclui em cascata', async () => {
    const health = await dispatchRequest(app, 'GET', '/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ status: 'ok', database: 'up', storage: 'local' });

    const created = await dispatchRequest(app, 'POST', '/api/v1/students', {
      body: {
        studentCode: ' AbC-14098 ',
        fullName: 'sueli menezes paie',
        notes: 'Condicionamento Físico',
      },
    });
    expect(created.status).toBe(201);
    expect(created.body.studentCode).toBe('AbC-14098');
    expect(created.body.fullName).toBe('SUELI MENEZES PAIE');
    expect(created.body.sessionCount).toBe(0);

    // Duplicidade case-insensitive deve retornar 409 Conflict
    const dup = await dispatchRequest(app, 'POST', '/api/v1/students', {
      body: {
        studentCode: 'abc-14098',
        fullName: 'OUTRO ALUNO',
      },
    });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('DUPLICATE_STUDENT_CODE');

    // Busca por nome ou código
    const byName = await dispatchRequest(app, 'GET', '/api/v1/students?q=sueli');
    expect(byName.status).toBe(200);
    expect(byName.body).toHaveLength(1);

    const byCode = await dispatchRequest(app, 'GET', '/api/v1/students?q=14098');
    expect(byCode.status).toBe(200);
    expect(byCode.body).toHaveLength(1);

    // Atualização
    const updated = await dispatchRequest(
      app,
      'PATCH',
      `/api/v1/students/${created.body.id}`,
      { body: { fullName: 'sueli m. paie' } },
    );
    expect(updated.status).toBe(200);
    expect(updated.body.fullName).toBe('SUELI M. PAIE');

    // Exclusão em cascata
    const del = await dispatchRequest(
      app,
      'DELETE',
      `/api/v1/students/${created.body.id}`,
    );
    expect(del.status).toBe(204);

    const afterDel = await dispatchRequest(
      app,
      'GET',
      `/api/v1/students/${created.body.id}`,
    );
    expect(afterDel.status).toBe(404);
  });
});
