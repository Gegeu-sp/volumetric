import { Inject, Injectable } from '@nestjs/common';

export const OLLAMA_CONFIG_TOKEN = Symbol('OLLAMA_CONFIG_TOKEN');

export interface OllamaClientConfig {
  baseUrl: string;
  defaultTimeoutMs: number;
}

export interface OllamaTagModel {
  name: string;
  size: number;
  details?: {
    parameter_size?: string;
    quantization_level?: string;
    family?: string;
  };
}

export interface OllamaShowResult {
  capabilities: string[];
  system: string;
  details?: {
    parameter_size?: string;
    quantization_level?: string;
    family?: string;
  };
}

export interface OllamaChatRequest {
  model: string;
  systemPrompt: string;
  userPrompt: string;
  imagesBase64?: string[];
  formatSchema: Record<string, unknown>;
  formatMode?: 'schema' | 'json';
  timeoutMs?: number;
  keepAlive?: number | string;
  signal?: AbortSignal;
}

export interface OllamaClientPort {
  getBaseUrl(): string;
  checkStatus(): Promise<{ available: boolean; models: OllamaTagModel[]; error: string | null }>;
  listModels(signal?: AbortSignal): Promise<OllamaTagModel[]>;
  showModel(modelName: string, signal?: AbortSignal): Promise<OllamaShowResult>;
  chatStructured(req: OllamaChatRequest): Promise<string>;
}

export class OllamaOfflineError extends Error {
  constructor(message = 'Serviço Ollama local inacessível.') {
    super(message);
    this.name = 'OllamaOfflineError';
  }
}

export class OllamaTimeoutError extends Error {
  constructor(message = 'Tempo limite excedido ao aguardar resposta do modelo local.') {
    super(message);
    this.name = 'OllamaTimeoutError';
  }
}

@Injectable()
export class OllamaClient implements OllamaClientPort {
  private readonly baseUrl: string;
  private readonly defaultTimeoutMs: number;

  constructor(
    @Inject(OLLAMA_CONFIG_TOKEN) config: OllamaClientConfig,
  ) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.defaultTimeoutMs = config.defaultTimeoutMs;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  async checkStatus(): Promise<{
    available: boolean;
    models: OllamaTagModel[];
    error: string | null;
  }> {
    try {
      const models = await this.listModels(AbortSignal.timeout(2500));
      return { available: true, models, error: null };
    } catch (err) {
      return {
        available: false,
        models: [],
        error: err instanceof Error ? err.message : 'Ollama offline.',
      };
    }
  }

  async listModels(signal?: AbortSignal): Promise<OllamaTagModel[]> {
    const combinedSignal = combineSignals(signal, AbortSignal.timeout(3000));
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/api/tags`, {
        method: 'GET',
        signal: combinedSignal,
      });
    } catch (err) {
      if (isTimeoutOrAbort(err, signal)) {
        throw new OllamaOfflineError(
          `Não foi possível conectar ao Ollama em ${this.baseUrl}. Verifique se o serviço está em execução.`,
        );
      }
      throw new OllamaOfflineError(
        `Ollama inacessível em ${this.baseUrl}: ${(err as Error).message}`,
      );
    }

    if (!response.ok) {
      throw new OllamaOfflineError(`Ollama respondeu HTTP ${response.status} em /api/tags.`);
    }

    const data = (await response.json()) as { models?: OllamaTagModel[] };
    return data.models ?? [];
  }

  async showModel(modelName: string, signal?: AbortSignal): Promise<OllamaShowResult> {
    const combinedSignal = combineSignals(signal, AbortSignal.timeout(3000));
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/api/show`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: modelName }),
        signal: combinedSignal,
      });
    } catch (err) {
      throw new OllamaOfflineError(
        `Falha ao inspecionar modelo ${modelName}: ${(err as Error).message}`,
      );
    }

    if (!response.ok) {
      throw new OllamaOfflineError(
        `Ollama respondeu HTTP ${response.status} ao inspecionar ${modelName}.`,
      );
    }

    const data = (await response.json()) as {
      capabilities?: string[];
      system?: string;
      details?: OllamaShowResult['details'];
    };

    return {
      capabilities: data.capabilities ?? [],
      system: data.system ?? '',
      details: data.details,
    };
  }

  async chatStructured(req: OllamaChatRequest): Promise<string> {
    const timeoutMs = req.timeoutMs ?? this.defaultTimeoutMs;
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const combinedSignal = combineSignals(req.signal, timeoutSignal);

    const userMessage: Record<string, unknown> = {
      role: 'user',
      content: req.userPrompt,
    };
    if (req.imagesBase64 && req.imagesBase64.length > 0) {
      userMessage.images = req.imagesBase64;
    }

    const imageCount = req.imagesBase64?.length ?? 0;
    const dynamicNumCtx = imageCount > 1 ? 12288 : imageCount === 1 ? 8192 : 4096;

    const sendChat = async (formatValue: Record<string, unknown> | 'json') => {
      const body: Record<string, unknown> = {
        model: req.model,
        stream: false,
        think: false,
        format: formatValue,
        options: {
          temperature: 0.1,
          num_ctx: dynamicNumCtx,
          num_predict: 4096,
        },
        messages: [
          { role: 'system', content: req.systemPrompt },
          userMessage,
        ],
      };

      if (req.keepAlive !== undefined) {
        body.keep_alive = req.keepAlive;
      }

      try {
        return await fetch(`${this.baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: combinedSignal,
        });
      } catch (err) {
        if (req.signal?.aborted) {
          throw err;
        }
        if (timeoutSignal.aborted || isAbortName(err)) {
          throw new OllamaTimeoutError(
            `Modelo ${req.model} excedeu o tempo limite de ${Math.round(timeoutMs / 1000)}s.`,
          );
        }
        throw new OllamaOfflineError(
          `Não foi possível conectar ao Ollama em ${this.baseUrl}: ${(err as Error).message}`,
        );
      }
    };

    const initialFormat =
      req.formatMode === 'json' ? 'json' : req.formatSchema;
    let response = await sendChat(initialFormat);

    if (!response.ok) {
      let errText = await response.text().catch(() => '');
      if (
        response.status === 400 &&
        initialFormat !== 'json' &&
        errText.toLowerCase().includes('failed to initialize samplers')
      ) {
        response = await sendChat('json');
        if (!response.ok) {
          errText = await response.text().catch(() => '');
          throw new Error(
            `Ollama retornou HTTP ${response.status} para ${req.model}${errText ? `: ${errText.slice(0, 200)}` : ''}`,
          );
        }
      } else {
        throw new Error(
          `Ollama retornou HTTP ${response.status} para ${req.model}${errText ? `: ${errText.slice(0, 200)}` : ''}`,
        );
      }
    }

    const json = (await response.json()) as {
      message?: { content?: string };
      response?: string;
    };
    const content = json.message?.content ?? json.response ?? '';
    if (!content.trim()) {
      throw new Error(`Modelo ${req.model} retornou conteúdo vazio.`);
    }
    return content;
  }
}

function combineSignals(
  a?: AbortSignal,
  b?: AbortSignal,
): AbortSignal | undefined {
  if (a && b) return AbortSignal.any([a, b]);
  return a ?? b;
}

function isAbortName(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === 'TimeoutError' || err.name === 'AbortError')
  );
}

function isTimeoutOrAbort(err: unknown, userSignal?: AbortSignal): boolean {
  if (userSignal?.aborted) return false;
  return isAbortName(err);
}
