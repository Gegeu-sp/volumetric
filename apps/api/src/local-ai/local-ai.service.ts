import {
  BadGatewayException,
  GatewayTimeoutException,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import {
  EXERCISE_TYPES,
  MUSCLE_GROUPS,
  classifyLocalModel,
  mergeStructureAndCyclesPayload,
  sanitizeModelJsonText,
  validateSanitizedVisionPayload,
  type AiProviderType,
  type CycleRule,
  type ExtractionMode,
  type ModelSuitability,
  type UpdateAiProviderPreferenceInput,
  type VisionTranscriptionPayload,
} from '@volumetric/shared';
import { DatabaseService } from '../database/database.service';
import { aiProviderPreferences } from '../database/schema';
import type { StoredImageBytes } from '../storage/storage.service';
import { LocalOcrService } from './local-ocr.service';
import {
  OLLAMA_CONFIG_TOKEN,
  OllamaClient,
  OllamaOfflineError,
  OllamaTimeoutError,
  type OllamaClientConfig,
} from './ollama.client';

export interface LocalModelDescriptorDto {
  name: string;
  sizeBytes: number;
  parameterSize: string | null;
  quantization: string | null;
  family: string | null;
  capabilities: string[];
  hasVision: boolean;
  extractionMode: 'vision' | 'hybrid-ocr';
  suitability: ModelSuitability;
  suitabilityReason: string;
}

export interface AiProviderPreferenceDto {
  provider: AiProviderType;
  defaultLocalModel: string | null;
  timeoutMs: number;
  updatedAt: string;
}

export const OLLAMA_VISION_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  required: ['metadata', 'exercises'],
  properties: {
    metadata: {
      type: 'object',
      required: [
        'detected_student_name',
        'detected_student_code',
        'workout_split',
        'cycle_detected',
        'confidence_notes',
      ],
      properties: {
        detected_student_name: { type: ['string', 'null'] },
        detected_student_code: { type: ['string', 'null'] },
        workout_split: { type: 'string' },
        cycle_detected: { type: 'string' },
        confidence_notes: { type: 'string' },
        cycles_detected: {
          type: 'array',
          items: {
            type: 'object',
            required: ['cycle_number', 'label'],
            properties: {
              cycle_number: { type: 'integer' },
              label: { type: 'string' },
              default_sets: { type: ['integer', 'null'] },
              default_reps: { type: ['integer', 'null'] },
            },
          },
        },
      },
    },
    exercises: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'sequence',
          'name',
          'equipment',
          'type',
          'sets',
          'reps',
          'load_kg',
          'suggested_muscle_group',
          'include_in_volume',
          'notes',
        ],
        properties: {
          sequence: { type: 'integer' },
          name: { type: 'string' },
          equipment: { type: ['string', 'null'] },
          type: { type: 'string', enum: [...EXERCISE_TYPES] },
          sets: { type: 'integer' },
          reps: { type: 'integer' },
          load_kg: { type: ['number', 'null'] },
          suggested_muscle_group: { type: 'string', enum: [...MUSCLE_GROUPS] },
          include_in_volume: { type: 'boolean' },
          notes: { type: ['string', 'null'] },
          cycles: {
            type: 'array',
            items: {
              type: 'object',
              required: ['cycle_number', 'sets', 'reps', 'load_kg'],
              properties: {
                cycle_number: { type: 'integer' },
                cycle_label: { type: ['string', 'null'] },
                sets: { type: 'integer' },
                reps: { type: 'integer' },
                load_kg: { type: ['number', 'null'] },
              },
            },
          },
        },
      },
    },
  },
};

export const OLLAMA_STRUCTURE_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  required: ['metadata', 'exercises'],
  properties: {
    metadata: {
      type: 'object',
      required: ['detected_student_name', 'detected_student_code', 'workout_split'],
      properties: {
        detected_student_name: { type: ['string', 'null'] },
        detected_student_code: { type: ['string', 'null'] },
        workout_split: { type: 'string' },
      },
    },
    exercises: {
      type: 'array',
      items: {
        type: 'object',
        required: ['sequence', 'name', 'equipment', 'type', 'notes'],
        properties: {
          sequence: { type: 'integer' },
          name: { type: 'string' },
          equipment: { type: ['string', 'null'] },
          type: { type: 'string', enum: [...EXERCISE_TYPES] },
          notes: { type: ['string', 'null'] },
        },
      },
    },
  },
};

export const OLLAMA_CYCLES_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  required: ['header_prescription', 'cycles'],
  properties: {
    header_prescription: { type: ['string', 'null'] },
    cycles: {
      type: 'array',
      items: {
        type: 'object',
        required: ['cycle_number', 'sets', 'reps', 'weight_kg'],
        properties: {
          cycle_number: { type: 'integer' },
          sets: { type: 'integer' },
          reps: { type: 'integer' },
          weight_kg: { type: ['number', 'null'] },
        },
      },
    },
  },
};

@Injectable()
export class LocalAiService {
  constructor(
    @Inject(DatabaseService) private readonly dbService: DatabaseService,
    @Inject(OllamaClient) private readonly ollamaClient: OllamaClient,
    @Inject(LocalOcrService) private readonly localOcrService: LocalOcrService,
    @Inject(OLLAMA_CONFIG_TOKEN) private readonly ollamaConfig: OllamaClientConfig,
  ) {}

  async getStatus(): Promise<{
    available: boolean;
    baseUrl: string;
    modelCount: number;
    error: string | null;
  }> {
    const status = await this.ollamaClient.checkStatus();
    return {
      available: status.available,
      baseUrl: this.ollamaClient.getBaseUrl(),
      modelCount: status.models.length,
      error: status.error,
    };
  }

  async listModels(): Promise<{ baseUrl: string; models: LocalModelDescriptorDto[] }> {
    let tags;
    try {
      tags = await this.ollamaClient.listModels();
    } catch (err) {
      throw new ServiceUnavailableException({
        code: 'OLLAMA_UNAVAILABLE',
        message:
          err instanceof Error
            ? err.message
            : 'Serviço Ollama local inacessível.',
      });
    }

    const descriptors = await mapWithConcurrency(tags, 4, async (tag) => {
      let showData: Awaited<ReturnType<OllamaClient['showModel']>> | null = null;
      try {
        showData = await this.ollamaClient.showModel(tag.name);
      } catch {
        showData = null;
      }

      const classification = classifyLocalModel({
        name: tag.name,
        capabilities: showData?.capabilities ?? [],
        systemPrompt: showData?.system ?? '',
      });

      return {
        name: tag.name,
        sizeBytes: tag.size ?? 0,
        parameterSize:
          showData?.details?.parameter_size ?? tag.details?.parameter_size ?? null,
        quantization:
          showData?.details?.quantization_level ?? tag.details?.quantization_level ?? null,
        family: showData?.details?.family ?? tag.details?.family ?? null,
        capabilities: showData?.capabilities ?? [],
        hasVision: classification.hasVision,
        extractionMode: classification.extractionMode,
        suitability: classification.suitability,
        suitabilityReason: classification.suitabilityReason,
      } satisfies LocalModelDescriptorDto;
    });

    const suitabilityOrder: Record<ModelSuitability, number> = {
      recommended: 0,
      compatible: 1,
      not_recommended: 2,
    };

    const sortedDescriptors = [...descriptors].sort((a, b) => {
      if (a.hasVision !== b.hasVision) return a.hasVision ? -1 : 1;
      const suitDiff = suitabilityOrder[a.suitability] - suitabilityOrder[b.suitability];
      if (suitDiff !== 0) return suitDiff;
      return a.sizeBytes - b.sizeBytes;
    });

    return {
      baseUrl: this.ollamaClient.getBaseUrl(),
      models: sortedDescriptors,
    };
  }

  async getPreferences(): Promise<AiProviderPreferenceDto> {
    const [existing] = await this.dbService.db
      .select()
      .from(aiProviderPreferences)
      .where(eq(aiProviderPreferences.id, 1));

    if (existing) {
      return {
        provider: existing.provider as AiProviderType,
        defaultLocalModel: existing.defaultLocalModel ?? null,
        timeoutMs: existing.timeoutMs,
        updatedAt: existing.updatedAt.toISOString(),
      };
    }

    const [inserted] = await this.dbService.db
      .insert(aiProviderPreferences)
      .values({
        id: 1,
        provider: 'cloud',
        defaultLocalModel: null,
        timeoutMs: this.ollamaConfig.defaultTimeoutMs,
      })
      .onConflictDoNothing()
      .returning();

    if (inserted) {
      return {
        provider: inserted.provider as AiProviderType,
        defaultLocalModel: inserted.defaultLocalModel ?? null,
        timeoutMs: inserted.timeoutMs,
        updatedAt: inserted.updatedAt.toISOString(),
      };
    }

    return {
      provider: 'cloud',
      defaultLocalModel: null,
      timeoutMs: this.ollamaConfig.defaultTimeoutMs,
      updatedAt: new Date().toISOString(),
    };
  }

  async updatePreferences(
    input: UpdateAiProviderPreferenceInput,
  ): Promise<AiProviderPreferenceDto> {
    const current = await this.getPreferences();

    const [updated] = await this.dbService.db
      .update(aiProviderPreferences)
      .set({
        provider: input.provider ?? current.provider,
        defaultLocalModel:
          input.defaultLocalModel !== undefined
            ? input.defaultLocalModel
            : current.defaultLocalModel,
        timeoutMs: input.timeoutMs ?? current.timeoutMs,
        updatedAt: new Date(),
      })
      .where(eq(aiProviderPreferences.id, 1))
      .returning();

    return {
      provider: updated.provider as AiProviderType,
      defaultLocalModel: updated.defaultLocalModel ?? null,
      timeoutMs: updated.timeoutMs,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async transcribeWithLocalModel(params: {
    model: string;
    cycleRule: CycleRule;
    structureImage?: StoredImageBytes;
    executionImage?: StoredImageBytes;
    rawStructureText?: string | null;
    rawExecutionText?: string | null;
    timeoutMs?: number;
    keepAlive?: number | string;
    signal?: AbortSignal;
  }): Promise<{
    parsed: VisionTranscriptionPayload;
    raw: Record<string, unknown>;
    extractionMode: ExtractionMode;
    durationMs: number;
  }> {
    const startedAt = Date.now();

    let hasVision = false;
    try {
      const show = await this.ollamaClient.showModel(params.model, params.signal);
      hasVision = show.capabilities.some((c) => c.toLowerCase() === 'vision');
    } catch (err) {
      if (params.signal?.aborted) throw err;
      throw new ServiceUnavailableException({
        code: 'OLLAMA_UNAVAILABLE',
        message:
          err instanceof Error
            ? err.message
            : 'Serviço Ollama local inacessível.',
      });
    }

    const hasPastedText = Boolean(
      params.rawStructureText?.trim() || params.rawExecutionText?.trim(),
    );
    const images: StoredImageBytes[] = [];
    if (params.structureImage) images.push(params.structureImage);
    if (params.executionImage) images.push(params.executionImage);

    let extractionMode: ExtractionMode;
    let userPrompt: string;
    let imagesBase64: string[] | undefined;

    const invokeOllamaChat = async (req: {
      systemPrompt: string;
      userPrompt: string;
      imagesBase64?: string[];
      formatSchema: Record<string, unknown>;
      formatMode: 'schema' | 'json';
    }) => {
      try {
        return await this.ollamaClient.chatStructured({
          model: params.model,
          systemPrompt: req.systemPrompt,
          userPrompt: req.userPrompt,
          imagesBase64: req.imagesBase64,
          formatSchema: req.formatSchema,
          formatMode: req.formatMode,
          timeoutMs: params.timeoutMs,
          keepAlive: params.keepAlive,
          signal: params.signal,
        });
      } catch (err) {
        if (params.signal?.aborted) throw err;
        if (err instanceof OllamaOfflineError) {
          throw new ServiceUnavailableException({
            code: 'OLLAMA_UNAVAILABLE',
            message: err.message,
          });
        }
        if (err instanceof OllamaTimeoutError) {
          throw new GatewayTimeoutException({
            code: 'OLLAMA_TIMEOUT',
            message: err.message,
          });
        }
        throw new BadGatewayException({
          code: 'OLLAMA_UPSTREAM_ERROR',
          message: err instanceof Error ? err.message : 'Erro ao executar modelo local.',
        });
      }
    };

    // Fluxo em 2 etapas isoladas quando o modelo local tem visão e ambas as imagens foram enviadas:
    // Etapa A lê SOMENTE a Imagem 1 (exercícios/equipamentos/tipo); Etapa B lê SOMENTE a Imagem 2 (ciclos/séries/reps/Peso).
    if (hasVision && params.structureImage && params.executionImage) {
      const structureSys = `Você é um transcritor visual preciso de telas de sistema de academia.
Leia SOMENTE a tabela de exercícios da imagem e retorne JSON válido.
Regras obrigatórias:
1. Extraia TODAS as linhas da tabela em ordem sequencial ("sequence": 1, 2, 3...).
2. Combine "Exercício" + "Apelido" quando fizer sentido (ex.: "SUPINO" + "RETO" -> "SUPINO RETO"; "FLEXÃO PLANTAR" + "PANTURRILHA" -> "FLEXÃO PLANTAR (PANTURRILHA)").
3. Para "equipment", leia a coluna "Equipamento" (e "Acessório" se complementar).
4. Para "type", leia a coluna "Tipo" de CADA linha individualmente e mapeie apenas para (${EXERCISE_TYPES.join(', ')}): "Aquecimento Geral" => "Aquecimento"; "Principal" => "Principal"; "Desaquecimento, cárdio" ou "Desaquecimento" => "Desaquecimento"; "Cárdio" => "Cárdio".
5. NÃO invente séries, repetições ou carga a partir desta tela: IGNORE as colunas "Sub. Seq" (que mostra 1) e "Tempo cárdio ou (des)aquecimento (min)" (que mostra 10).
6. Leia cada linha de forma independente: JAMAIS repita o campo "type" ou "notes" da linha 1 nas linhas seguintes quando forem diferentes ou estiverem em branco.`;

      const structureUser =
        'Transcreva do cabeçalho o nome/código do aluno e a Parcela (A/B/C), e TODAS as linhas da tabela de exercícios (sequence, name, equipment, type, notes).';

      let structureRaw = await invokeOllamaChat({
        systemPrompt: structureSys,
        userPrompt: structureUser,
        imagesBase64: [params.structureImage.bytes.toString('base64')],
        formatSchema: OLLAMA_STRUCTURE_JSON_SCHEMA,
        formatMode: 'schema',
      });
      if (!isValidJsonObjectText(structureRaw)) {
        structureRaw = await invokeOllamaChat({
          systemPrompt: structureSys,
          userPrompt: structureUser,
          imagesBase64: [params.structureImage.bytes.toString('base64')],
          formatSchema: OLLAMA_STRUCTURE_JSON_SCHEMA,
          formatMode: 'json',
        });
      }

      const cyclesSys = `Você é um transcritor visual preciso da janela "Ciclos do Exercício".
Leia SOMENTE a grade de ciclos desta imagem e retorne JSON válido.
Regras obrigatórias:
1. Leia cada linha da grade em "cycles": "cycle_number" (coluna "Ciclo": 1, 2, 3...), "sets" (coluna "Séries"), "reps" (coluna "Reps/tempo(s)").
2. ATENÇÃO CRÍTICA PARA PESO: Leia "weight_kg" EXCLUSIVAMENTE da coluna "Peso" (à esquerda de "Carga orig."). Se a coluna "Peso" mostrar 0 ou estiver vazia, retorne null em "weight_kg".
3. JAMAIS use os valores das colunas "Carga orig." ou "Carga atual" (como 70, 80, 100, 111, 133...) como "weight_kg" — essas colunas são índices percentuais internos, NÃO são peso em kg.
4. Em "header_prescription", transcreva o padrão do título (ex.: "3x12") se visível.`;

      const cyclesUser =
        'Extraia todos os ciclos visíveis na tabela (Ciclo, Séries, Reps/tempo(s) e exclusivamente a coluna Peso para weight_kg; 0 => null).';

      let cyclesRaw = await invokeOllamaChat({
        systemPrompt: cyclesSys,
        userPrompt: cyclesUser,
        imagesBase64: [params.executionImage.bytes.toString('base64')],
        formatSchema: OLLAMA_CYCLES_JSON_SCHEMA,
        formatMode: 'schema',
      });
      if (!isValidJsonObjectText(cyclesRaw)) {
        cyclesRaw = await invokeOllamaChat({
          systemPrompt: cyclesSys,
          userPrompt: cyclesUser,
          imagesBase64: [params.executionImage.bytes.toString('base64')],
          formatSchema: OLLAMA_CYCLES_JSON_SCHEMA,
          formatMode: 'json',
        });
      }

      const merged = mergeStructureAndCyclesPayload(
        structureRaw,
        cyclesRaw,
        params.cycleRule,
      );
      const durationMs = Date.now() - startedAt;
      if (!merged.ok) {
        throw new UnprocessableEntityException({
          code: 'VISION_SCHEMA_MISMATCH',
          message: merged.error,
        });
      }

      return {
        parsed: merged.data,
        raw: merged.raw,
        extractionMode: 'vision',
        durationMs,
      };
    }

    const systemPrompt = buildLocalSystemPrompt(params.cycleRule);

    if (hasPastedText && (!hasVision || images.length === 0)) {
      extractionMode = 'text';
      userPrompt = buildTextUserPrompt(
        params.cycleRule,
        params.rawStructureText,
        params.rawExecutionText,
      );
    } else if (hasVision && images.length > 0) {
      extractionMode = 'vision';
      imagesBase64 = images.map((img) => img.bytes.toString('base64'));
      userPrompt =
        params.cycleRule === 'all'
          ? 'Analise a ficha e identifique TODOS os ciclos preenchidos em "metadata.cycles_detected" e "cycles". Ignore "Sub. Seq" e "Tempo (min)"; leia peso somente da coluna "Peso" (0 => null; jamais use "Carga orig."/"Carga atual").'
          : `Analise a imagem da ficha e retorne o JSON conforme o schema, aplicando a regra de ciclo "${params.cycleRule}". Ignore "Sub. Seq" e "Tempo (min)"; leia peso somente da coluna "Peso" (0 => null).`;
    } else {
      extractionMode = 'hybrid-ocr';
      const ocrText = await this.localOcrService.extractText(
        images.map((img) => img.bytes),
      );
      userPrompt = buildTextUserPrompt(params.cycleRule, ocrText, null);
    }

    const invokeChat = (formatMode: 'schema' | 'json') =>
      invokeOllamaChat({
        systemPrompt,
        userPrompt,
        imagesBase64,
        formatSchema: OLLAMA_VISION_JSON_SCHEMA,
        formatMode,
      });

    const rawText = await invokeChat('schema');
    let validated = validateSanitizedVisionPayload(rawText);

    // Se gramática estrita falhar ou vier truncada/incompleta em JSON ou visão direta, tenta uma vez com format:'json'
    if (!validated.ok && (Boolean(imagesBase64?.length) || rawText.includes('{'))) {
      const retryRawText = await invokeChat('json');
      const retryValidated = validateSanitizedVisionPayload(retryRawText);
      if (retryValidated.ok) {
        validated = retryValidated;
      }
    }

    const durationMs = Date.now() - startedAt;
    if (!validated.ok) {
      throw new UnprocessableEntityException({
        code: 'VISION_SCHEMA_MISMATCH',
        message: validated.error,
      });
    }

    return {
      parsed: validated.data,
      raw: validated.raw,
      extractionMode,
      durationMs,
    };
  }
}

export function buildLocalSystemPrompt(cycleRule: CycleRule): string {
  const cycleInstruction =
    cycleRule === 'all'
      ? 'Identifique TODOS os ciclos preenchidos na Imagem 2 em "metadata.cycles_detected" e preencha o array "cycles" de cada exercício com séries, repetições e cargas de cada ciclo. Em "sets", "reps" e "load_kg" da raiz do exercício, informe o último/principal ciclo.'
      : `Aplique a regra de ciclo "${cycleRule}". Quando carga/peso for 0 ou não informada, use null em "load_kg".`;

  return `Você é um especialista em Educação Física estruturando fichas de treino em JSON estrito.
Regras obrigatórias:
1. Retorne APENAS um objeto JSON válido com "metadata" e "exercises" (sem texto antes ou depois).
2. Cruze a Imagem 1 (estrutura/exercícios) com a Imagem 2 (execução/ciclos/séries/reps/cargas) e extraia TODOS os exercícios em ordem sequencial ("sequence": 1, 2, 3...).
3. IGNORE colunas auxiliares da Imagem 1 como "Sub. Seq" (1) e "Tempo cárdio ou (des)aquecimento (min)" (10) — elas NÃO são séries nem repetições.
4. Na Imagem 2, leia "load_kg" EXCLUSIVAMENTE da coluna "Peso" (quando 0 ou vazio, use null). JAMAIS use "Carga orig." ou "Carga atual" como peso em kg.
5. Para "type", use exclusivamente: ${EXERCISE_TYPES.join(', ')}.
6. Para "suggested_muscle_group", use exclusivamente uma destas opções: ${MUSCLE_GROUPS.join(', ')}.
7. ${cycleInstruction}
8. Para exercícios de Aquecimento, Cárdio ou Desaquecimento, defina "include_in_volume": false.
9. Mantenha "notes" curto (ou null quando não houver observação) e retorne JSON compacto sem comentários.`;
}

function isValidJsonObjectText(rawText: string): boolean {
  try {
    const parsed = JSON.parse(sanitizeModelJsonText(rawText));
    return Boolean(parsed && typeof parsed === 'object' && !Array.isArray(parsed));
  } catch {
    return false;
  }
}

export function buildTextUserPrompt(
  cycleRule: CycleRule,
  structureText?: string | null,
  executionText?: string | null,
): string {
  const parts = [
    `Estruture os dados da ficha abaixo aplicando a regra de ciclo "${cycleRule}":`,
  ];
  if (structureText?.trim()) {
    parts.push(`--- ESTRUTURA / TEXTO PRINCIPAL ---\n${structureText.trim()}`);
  }
  if (executionText?.trim()) {
    parts.push(`--- EXECUÇÃO / CICLOS / CARGAS ---\n${executionText.trim()}`);
  }
  return parts.join('\n\n');
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    async () => {
      while (cursor < items.length) {
        const index = cursor++;
        results[index] = await fn(items[index]);
      }
    },
  );

  await Promise.all(workers);
  return results;
}
