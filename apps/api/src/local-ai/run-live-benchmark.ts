import {
  BENCHMARK_REFERENCE_CASE,
  classifyLocalModel,
  scoreBenchmarkResult,
  sortBenchmarkResults,
  validateSanitizedVisionPayload,
} from '@volumetric/shared';
import {
  OLLAMA_VISION_JSON_SCHEMA,
  buildLocalSystemPrompt,
  buildTextUserPrompt,
} from './local-ai.service';
import { OllamaClient } from './ollama.client';

interface LiveResult {
  model: string;
  suitability: string;
  extractionMode: string;
  capabilitiesMode: string;
  durationMs: number;
  schemaValid: boolean;
  extractedCount: number;
  score: number;
  breakdown: {
    schema: number;
    coverage: number;
    setsReps: number;
    load: number;
    exerciseType: number;
  };
  error: string | null;
}

async function main() {
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
  const timeoutMs = Number(process.env.OLLAMA_TIMEOUT_MS || '300000');

  const client = new OllamaClient({
    baseUrl,
    defaultTimeoutMs: timeoutMs,
  });

  const status = await client.checkStatus();
  if (!status.available) {
    console.error(`Ollama indisponível em ${baseUrl}: ${status.error ?? 'sem resposta'}`);
    process.exit(1);
  }

  console.log(`Ollama Online em ${baseUrl} (${status.models.length} modelos encontrados)\n`);

  const cycleRule = 'header' as const;
  const systemPrompt = buildLocalSystemPrompt(cycleRule);
  const userPrompt = buildTextUserPrompt(
    cycleRule,
    BENCHMARK_REFERENCE_CASE.rawStructureText,
    BENCHMARK_REFERENCE_CASE.rawExecutionText,
  );

  const results: LiveResult[] = [];

  for (let i = 0; i < status.models.length; i++) {
    const tag = status.models[i];
    let capabilities: string[] = [];
    let sysPrompt = '';
    try {
      const show = await client.showModel(tag.name);
      capabilities = show.capabilities;
      sysPrompt = show.system;
    } catch {
      // ignora erro ao inspecionar metadados
    }

    const classification = classifyLocalModel({
      name: tag.name,
      capabilities,
      systemPrompt: sysPrompt,
    });

    console.log(
      `[${i + 1}/${status.models.length}] Testando ${tag.name} (${classification.suitability}, modo=${classification.extractionMode})...`,
    );

    const startedAt = Date.now();
    try {
      const rawText = await client.chatStructured({
        model: tag.name,
        systemPrompt,
        userPrompt,
        formatSchema: OLLAMA_VISION_JSON_SCHEMA,
        timeoutMs,
        keepAlive: 0,
      });
      const durationMs = Date.now() - startedAt;

      const validated = validateSanitizedVisionPayload(rawText);
      const summary = scoreBenchmarkResult(
        validated.ok ? validated.data : null,
        cycleRule,
        validated.ok ? null : validated.error,
      );

      results.push({
        model: tag.name,
        suitability: classification.suitability,
        extractionMode: 'text',
        capabilitiesMode: classification.extractionMode,
        durationMs,
        schemaValid: summary.schemaValid,
        extractedCount: summary.extractedCount,
        score: summary.score,
        breakdown: summary.breakdown,
        error: summary.error,
      });

      console.log(
        `  -> schemaValid=${summary.schemaValid} | score=${summary.score}/100 | exercises=${summary.extractedCount} | duration=${(durationMs / 1000).toFixed(1)}s${summary.error ? ` | error=${summary.error}` : ''}`,
      );
    } catch (err) {
      const durationMs = Date.now() - startedAt;
      const errMsg = err instanceof Error ? err.message : String(err);
      results.push({
        model: tag.name,
        suitability: classification.suitability,
        extractionMode: 'text',
        capabilitiesMode: classification.extractionMode,
        durationMs,
        schemaValid: false,
        extractedCount: 0,
        score: 0,
        breakdown: { schema: 0, coverage: 0, setsReps: 0, load: 0, exerciseType: 0 },
        error: errMsg,
      });
      console.log(`  -> FALHA (${(durationMs / 1000).toFixed(1)}s): ${errMsg}`);
    }
  }

  const ranked = sortBenchmarkResults(results);

  console.log('\n=== RANKING FINAL (BENCHMARK SEQUENCIAL OLLAMA) ===');
  console.log(
    JSON.stringify(
      ranked.map((r, idx) => ({
        rank: idx + 1,
        ...r,
      })),
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error('Erro fatal ao executar benchmark ao vivo:', err);
  process.exit(1);
});
