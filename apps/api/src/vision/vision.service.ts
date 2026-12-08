import { GoogleGenAI, Type, type Schema } from '@google/genai';
import {
  BadGatewayException,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  EXERCISE_TYPES,
  MUSCLE_GROUPS,
  validateSanitizedVisionPayload,
  type CycleRule,
  type VisionTranscriptionPayload,
} from '@volumetric/shared';
import type { StoredImageBytes } from '../storage/storage.service';

export const VISION_CONFIG_TOKEN = Symbol('VISION_CONFIG_TOKEN');

export interface VisionClient {
  generateContent(params: {
    model: string;
    contents: unknown;
    config: Record<string, unknown>;
  }): Promise<{ text?: string }>;
}

export interface VisionConfig {
  apiKey?: string;
  baseDelayMs?: number;
  maxRetries?: number;
  client?: VisionClient;
}

const GEMINI_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: ['metadata', 'exercises'],
  properties: {
    metadata: {
      type: Type.OBJECT,
      required: [
        'detected_student_name',
        'detected_student_code',
        'workout_split',
        'cycle_detected',
        'confidence_notes',
      ],
      properties: {
        detected_student_name: { type: Type.STRING, nullable: true },
        detected_student_code: { type: Type.STRING, nullable: true },
        workout_split: { type: Type.STRING },
        cycle_detected: { type: Type.STRING },
        confidence_notes: { type: Type.STRING },
        cycles_detected: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['cycle_number', 'label'],
            properties: {
              cycle_number: { type: Type.INTEGER },
              label: { type: Type.STRING },
              default_sets: { type: Type.INTEGER, nullable: true },
              default_reps: { type: Type.INTEGER, nullable: true },
            },
          },
        },
      },
    },
    exercises: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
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
          sequence: { type: Type.INTEGER },
          name: { type: Type.STRING },
          equipment: { type: Type.STRING, nullable: true },
          type: { type: Type.STRING, enum: [...EXERCISE_TYPES] },
          sets: { type: Type.INTEGER },
          reps: { type: Type.INTEGER },
          load_kg: { type: Type.NUMBER, nullable: true },
          suggested_muscle_group: { type: Type.STRING, enum: [...MUSCLE_GROUPS] },
          include_in_volume: { type: Type.BOOLEAN },
          notes: { type: Type.STRING, nullable: true },
          cycles: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['cycle_number', 'sets', 'reps', 'load_kg'],
              properties: {
                cycle_number: { type: Type.INTEGER },
                cycle_label: { type: Type.STRING, nullable: true },
                sets: { type: Type.INTEGER },
                reps: { type: Type.INTEGER },
                load_kg: { type: Type.NUMBER, nullable: true },
              },
            },
          },
        },
      },
    },
  },
};

@Injectable()
export class VisionService {
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly client?: VisionClient;

  constructor(@Inject(VISION_CONFIG_TOKEN) private readonly config: VisionConfig) {
    this.maxRetries = config.maxRetries ?? 4;
    this.baseDelayMs = config.baseDelayMs ?? 1000;
    if (config.client) {
      this.client = config.client;
    } else if (config.apiKey?.trim()) {
      const genai = new GoogleGenAI({ apiKey: config.apiKey.trim() });
      this.client = {
        generateContent: (params) =>
          genai.models.generateContent(
            params as Parameters<typeof genai.models.generateContent>[0],
          ),
      };
    }
  }

  async transcribeImages(params: {
    structureImage?: StoredImageBytes;
    executionImage?: StoredImageBytes;
    cycleRule: CycleRule;
  }): Promise<{ parsed: VisionTranscriptionPayload; raw: Record<string, unknown> }> {
    if (!this.client) {
      throw new ServiceUnavailableException({
        code: 'VISION_NOT_CONFIGURED',
        message:
          'GEMINI_API_KEY não configurada no servidor. Utilize o modo de demonstração ou preenchimento manual.',
      });
    }

    const systemInstruction = `Você é um especialista em Educação Física e Visão Computacional focado em extrair fichas de treino de sistemas de academia.
Analise as imagens enviadas:
- A Imagem 1 geralmente contém a tabela de exercícios (colunas Exercício, Apelido, Equipamento, Parcela, Tipo: Aquecimento Geral, Principal, Desaquecimento, Cárdio).
- A Imagem 2 geralmente contém a prescrição/execução de séries, repetições e carga/peso (podendo ter Ciclos 1..6 ou cabeçalho como "MÚLTIPLAS SÉRIES 3 X 12 REPS").
Regras obrigatórias:
1. Extraia TODOS os exercícios visíveis em ordem sequencial (sequence = 1, 2, 3...).
2. Combine Exercício + Apelido quando fizer sentido (ex: "SUPINO" + "RETO" -> "SUPINO RETO"; "FLEXÃO PLANTAR" + "PANTURRILHA" -> "FLEXÃO PLANTAR (PANTURRILHA)").
3. IGNORE as colunas "Sub. Seq" e "Tempo cárdio ou (des)aquecimento (min)" da Imagem 1 — NÃO são séries nem repetições.
4. Na Imagem 2, leia "load_kg" EXCLUSIVAMENTE da coluna "Peso" (quando 0 ou vazio, retorne null). JAMAIS utilize "Carga orig." ou "Carga atual" como peso em kg.
5. ${
      params.cycleRule === 'all'
        ? 'Identifique TODOS os ciclos preenchidos na Imagem 2 em "metadata.cycles_detected" e preencha "cycles" em cada exercício com séries, repetições e carga por ciclo (ignorando colunas vazias). Em "sets"/"reps"/"load_kg" informe o ciclo principal/mais recente.'
        : `Cruze os dados da Imagem 2 para preencher sets, reps e load_kg usando a regra de ciclo: "${params.cycleRule}".`
    }
6. Classifique "type" exatamente como uma das opções: ${EXERCISE_TYPES.join(', ')}.
7. Sugira "suggested_muscle_group" usando APENAS uma destas opções exatas: ${MUSCLE_GROUPS.join(', ')}.`;

    const parts: Array<Record<string, unknown>> = [
      {
        text: 'Extraia os metadados e a lista completa de exercícios cruzando as imagens fornecidas, obedecendo estritamente ao schema JSON.',
      },
    ];

    if (params.structureImage) {
      parts.push({
        inlineData: {
          mimeType: params.structureImage.mimeType,
          data: params.structureImage.bytes.toString('base64'),
        },
      });
    }
    if (params.executionImage) {
      parts.push({
        inlineData: {
          mimeType: params.executionImage.mimeType,
          data: params.executionImage.bytes.toString('base64'),
        },
      });
    }

    const rawText = await this.callWithRetry({
      model: 'gemini-3-flash-preview',
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: GEMINI_RESPONSE_SCHEMA,
      },
    });

    const validated = validateSanitizedVisionPayload(rawText);
    if (!validated.ok) {
      throw new UnprocessableEntityException({
        code: 'VISION_SCHEMA_MISMATCH',
        message: validated.error,
      });
    }

    return {
      parsed: validated.data,
      raw: validated.raw,
    };
  }

  private async callWithRetry(params: {
    model: string;
    contents: unknown;
    config: Record<string, unknown>;
  }): Promise<string> {
    let delay = this.baseDelayMs;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const result = await this.client!.generateContent(params);
        if (!result.text) {
          throw new Error('Resposta vazia do Gemini 3 Flash.');
        }
        return result.text;
      } catch (err) {
        const status = extractHttpStatus(err);
        const isTransient = status === 429 || (status !== null && status >= 500);

        if (isTransient && attempt < this.maxRetries) {
          const jitter = Math.floor(Math.random() * Math.max(1, Math.floor(delay * 0.2)));
          await new Promise((r) => setTimeout(r, delay + jitter));
          delay *= 2;
          continue;
        }

        throw new BadGatewayException({
          code: 'VISION_UPSTREAM_ERROR',
          message:
            'Falha ao consultar o motor de visão após retentativas. Utilize o preenchimento manual ou o modo demonstrativo.',
        });
      }
    }

    throw new BadGatewayException({
      code: 'VISION_UPSTREAM_ERROR',
      message: 'Falha ao consultar o motor de visão.',
    });
  }
}

function extractHttpStatus(err: unknown): number | null {
  if (typeof err !== 'object' || err === null) return null;
  const e = err as Record<string, unknown>;
  if (typeof e.status === 'number') return e.status;
  if (typeof e.statusCode === 'number') return e.statusCode;
  if (typeof e.message === 'string') {
    const match = e.message.match(/\b(429|5\d{2})\b/);
    if (match) return Number(match[1]);
  }
  return null;
}
