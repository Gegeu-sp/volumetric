import { useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Play,
  Square,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import type { CycleRule } from '@volumetric/shared';
import type {
  BenchmarkInputMode,
  BenchmarkRun,
  LocalModelDescriptor,
  ModelBenchmarkResult,
  ModelSuitability,
  TranscriptionDraftResponse,
} from '../api/client';

interface LocalModelBenchmarkModalProps {
  open: boolean;
  models: LocalModelDescriptor[];
  cycleRule: CycleRule;
  ignoreWarmup: boolean;
  hasStagedImages: boolean;
  hasPastedText: boolean;
  onClose: () => void;
  onStartBenchmark: (params: {
    models: string[];
    inputMode: BenchmarkInputMode;
  }) => Promise<BenchmarkRun>;
  onPollBenchmark: (runId: string) => Promise<BenchmarkRun>;
  onCancelBenchmark: (runId: string) => Promise<BenchmarkRun>;
  onSetDefaultModel: (modelName: string) => Promise<void>;
  onApplyDraftToReview: (draft: TranscriptionDraftResponse) => void;
}

const SUITABILITY_BADGE: Record<ModelSuitability, { label: string; cls: string }> = {
  recommended: {
    label: 'Recomendado',
    cls: 'bg-emerald-100 text-emerald-800',
  },
  compatible: {
    label: 'Compatível',
    cls: 'bg-amber-100 text-amber-800',
  },
  not_recommended: {
    label: 'Não Recomendado',
    cls: 'bg-rose-100 text-rose-800',
  },
};

export function LocalModelBenchmarkModal({
  open,
  models,
  hasStagedImages,
  hasPastedText,
  onClose,
  onStartBenchmark,
  onPollBenchmark,
  onCancelBenchmark,
  onSetDefaultModel,
  onApplyDraftToReview,
}: LocalModelBenchmarkModalProps) {
  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  const [inputMode, setInputMode] = useState<BenchmarkInputMode>('reference');
  const [run, setRun] = useState<BenchmarkRun | null>(null);
  const [starting, setStarting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedModels((prev) => {
      if (prev.length > 0) return prev;
      return models.map((m) => m.name);
    });
  }, [open, models]);

  useEffect(() => {
    if (!open || !run || run.status !== 'running') return;
    const timer = window.setInterval(() => {
      void onPollBenchmark(run.runId)
        .then((updated) => {
          setRun(updated);
        })
        .catch(() => {
          // Erro transitório de polling; mantém estado atual
        });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, run, onPollBenchmark]);

  if (!open) return null;

  const isRunning = run?.status === 'running';

  const toggleModel = (name: string) => {
    setSelectedModels((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name],
    );
  };

  const handleStart = async () => {
    if (selectedModels.length === 0) {
      setError('Selecione pelo menos um modelo local para comparar.');
      return;
    }
    setError(null);
    setStarting(true);
    try {
      const started = await onStartBenchmark({
        models: selectedModels,
        inputMode,
      });
      setRun(started);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Falha ao iniciar benchmark dos modelos locais.',
      );
    } finally {
      setStarting(false);
    }
  };

  const handleCancel = async () => {
    if (!run) return;
    setCancelling(true);
    try {
      const updated = await onCancelBenchmark(run.runId);
      setRun(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cancelar benchmark.');
    } finally {
      setCancelling(false);
    }
  };

  const renderStatusPill = (result: ModelBenchmarkResult) => {
    if (result.status === 'passed') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-emerald-100 text-emerald-800 rounded-md">
          <CheckCircle2 className="w-3 h-3" /> Válido
        </span>
      );
    }
    if (result.status === 'failed') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-rose-100 text-rose-800 rounded-md">
          <XCircle className="w-3 h-3" /> Falhou
        </span>
      );
    }
    if (result.status === 'running') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-indigo-100 text-indigo-800 rounded-md">
          <Clock className="w-3 h-3 animate-spin" /> Executando
        </span>
      );
    }
    if (result.status === 'cancelled') {
      return (
        <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-600 rounded-md">
          Cancelado
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-600 rounded-md">
        Aguardando
      </span>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Benchmark de Modelos Locais (Ollama)"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Benchmark Comparativo de Modelos Locais (Ollama)
              </h3>
              <p className="text-xs text-slate-500">
                Execução sequencial (um modelo por vez) avaliando conformidade JSON, precisão e latência.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar benchmark"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Configuração do benchmark */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-4">
            <div>
              <p className="text-xs font-bold text-slate-700 mb-2">
                Modelos Instalados ({selectedModels.length}/{models.length} selecionados)
              </p>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {models.map((model) => {
                  const badge = SUITABILITY_BADGE[model.suitability];
                  return (
                    <label
                      key={model.name}
                      className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 cursor-pointer text-xs"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedModels.includes(model.name)}
                          disabled={isRunning}
                          onChange={() => toggleModel(model.name)}
                          className="w-4 h-4 text-indigo-600 rounded border-slate-300"
                        />
                        <span className="font-semibold text-slate-800 truncate">{model.name}</span>
                      </span>
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded ${badge.cls} shrink-0`}>
                        {badge.label}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3">
              <div>
                <label
                  htmlFor="benchmark-input-mode"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Fonte de Entrada do Benchmark
                </label>
                <select
                  id="benchmark-input-mode"
                  value={inputMode}
                  disabled={isRunning}
                  onChange={(e) => setInputMode(e.target.value as BenchmarkInputMode)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="reference">
                    Caso de Referência VoluMetric (13 exercícios gabaritados)
                  </option>
                  {hasStagedImages && (
                    <option value="images">Usar Imagens Enviadas na Etapa 2</option>
                  )}
                  {hasPastedText && (
                    <option value="text">Usar Texto Colado na Etapa 2</option>
                  )}
                </select>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  O modo de referência compara a saída contra os 13 exercícios oficiais (0–100 pontos).
                </p>
              </div>

              <div className="flex items-center gap-2">
                {!isRunning ? (
                  <button
                    type="button"
                    onClick={() => void handleStart()}
                    disabled={starting || selectedModels.length === 0}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm transition disabled:opacity-50"
                  >
                    <Play className="w-4 h-4" />
                    {starting ? 'Iniciando...' : 'Iniciar Benchmark Sequencial'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleCancel()}
                    disabled={cancelling}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-sm transition disabled:opacity-50"
                  >
                    <Square className="w-3.5 h-3.5" />
                    {cancelling ? 'Cancelando...' : 'Cancelar Execução'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl px-4 py-2.5">
              {error}
            </div>
          )}

          {run && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700">
                  Progresso: {run.completedModels}/{run.totalModels} modelos avaliados
                  {run.currentModel ? ` · Testando agora: ${run.currentModel}` : ''}
                </span>
                <span className="text-slate-500">
                  Status:{' '}
                  <strong className="text-slate-800">
                    {run.status === 'running'
                      ? 'Em andamento'
                      : run.status === 'completed'
                        ? 'Concluído'
                        : 'Cancelado'}
                  </strong>
                </span>
              </div>

              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-300"
                  style={{
                    width: `${
                      run.totalModels > 0
                        ? Math.round((run.completedModels / run.totalModels) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3 font-semibold">#</th>
                      <th className="py-2.5 px-3 font-semibold">Modelo</th>
                      <th className="py-2.5 px-3 font-semibold">Status</th>
                      <th className="py-2.5 px-3 font-semibold">Pontuação</th>
                      <th className="py-2.5 px-3 font-semibold">Exercícios</th>
                      <th className="py-2.5 px-3 font-semibold">Tempo</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {run.results.map((item, idx) => (
                      <tr key={item.model} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-bold text-slate-500">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{item.model}</div>
                          <div className="text-[11px] text-slate-500">{item.extractionMode}</div>
                          {item.error && (
                            <div className="text-[11px] text-rose-600 mt-0.5 max-w-xs">
                              {item.error}
                            </div>
                          )}
                          {item.breakdown && (
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              Schema {item.breakdown.schema} · Cobertura {item.breakdown.coverage} ·
                              Séries/Reps {item.breakdown.setsReps} · Carga {item.breakdown.load} ·
                              Tipo {item.breakdown.exerciseType}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">{renderStatusPill(item)}</td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">
                          {item.score !== null ? `${item.score}/100` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{item.extractedCount}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {item.durationMs !== null ? `${(item.durationMs / 1000).toFixed(1)}s` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {item.schemaValid && (
                              <button
                                type="button"
                                onClick={() => void onSetDefaultModel(item.model)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg transition"
                              >
                                <Star className="w-3 h-3" />
                                Usar como Padrão
                              </button>
                            )}
                            {item.draft && (
                              <button
                                type="button"
                                onClick={() => onApplyDraftToReview(item.draft!)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg transition"
                              >
                                Abrir na Revisão
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
