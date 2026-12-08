import React, { useState } from 'react';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  CYCLE_RULES,
  MAX_IMAGE_SIZE_BYTES,
  type CycleRule,
} from '@volumetric/shared';
import {
  BarChart3,
  Cpu,
  FileText,
  ImagePlus,
  RefreshCw,
  Server,
  Sparkles,
  Table2,
  Zap,
} from 'lucide-react';
import type {
  AiProviderType,
  LocalAiStatusResponse,
  LocalModelDescriptor,
  ModelSuitability,
} from '../api/client';
import { useWorkflow } from '../state/workflow';

interface Step2UploadProps {
  workoutDate: string;
  onWorkoutDateChange: (value: string) => void;
  cycleRule: CycleRule;
  onCycleRuleChange: (value: CycleRule) => void;
  ignoreWarmup: boolean;
  onIgnoreWarmupChange: (value: boolean) => void;
  loadingAI: boolean;
  aiProvider: AiProviderType;
  onAiProviderChange: (provider: AiProviderType) => void;
  localStatus: LocalAiStatusResponse | null;
  loadingLocalModels: boolean;
  localModels: LocalModelDescriptor[];
  selectedLocalModel: string;
  onSelectedLocalModelChange: (modelName: string) => void;
  onRefreshLocalModels: () => Promise<void>;
  onOpenBenchmark: () => void;
  rawStructureText: string;
  onRawStructureTextChange: (value: string) => void;
  rawExecutionText: string;
  onRawExecutionTextChange: (value: string) => void;
  onAnalyzeImages: () => Promise<void>;
  onLoadDemo: () => Promise<void>;
  onStartManual: () => void;
}

const SUITABILITY_META: Record<
  ModelSuitability,
  { label: string; badgeClass: string }
> = {
  recommended: {
    label: 'Recomendado',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  compatible: {
    label: 'Compatível',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  not_recommended: {
    label: 'Não Recomendado',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
  },
};

function formatModelSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  const gb = bytes / (1024 * 1024 * 1024);
  return `${gb.toFixed(1)} GB`;
}

const CYCLE_LABELS: Record<CycleRule, string> = {
  all: 'Contabilizar todos os ciclos preenchidos na Imagem 2 (Multi-Ciclo)',
  header: 'Usar padrão do cabeçalho (ex: 3x12) ou ciclo mais recente',
  ciclo1: 'Considerar Ciclo 1',
  ciclo2: 'Considerar Ciclo 2',
  ciclo3: 'Considerar Ciclo 3',
  ciclo4: 'Considerar Ciclo 4',
  ciclo5: 'Considerar Ciclo 5',
  ciclo6: 'Considerar Ciclo 6',
};

export function Step2Upload({
  workoutDate,
  onWorkoutDateChange,
  cycleRule,
  onCycleRuleChange,
  ignoreWarmup,
  onIgnoreWarmupChange,
  loadingAI,
  aiProvider,
  onAiProviderChange,
  localStatus,
  loadingLocalModels,
  localModels,
  selectedLocalModel,
  onSelectedLocalModelChange,
  onRefreshLocalModels,
  onOpenBenchmark,
  rawStructureText,
  onRawStructureTextChange,
  rawExecutionText,
  onRawExecutionTextChange,
  onAnalyzeImages,
  onLoadDemo,
  onStartManual,
}: Step2UploadProps) {
  const { stagedImages, setStagedImage, goToStep, showToast } = useWorkflow();
  const [dragSlot, setDragSlot] = useState<1 | 2 | null>(null);
  const [showTextInputs, setShowTextInputs] = useState(false);

  const selectedModelInfo = localModels.find((m) => m.name === selectedLocalModel) ?? null;

  const handleFile = (slot: 1 | 2, file?: File | null) => {
    if (!file) return;
    if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
      showToast('Selecione uma imagem válida (PNG, JPG ou WebP).', 'error');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      showToast('A imagem excede o limite máximo de 10 MB.', 'error');
      return;
    }
    const existing = stagedImages[slot];
    if (existing?.previewUrl) {
      URL.revokeObjectURL(existing.previewUrl);
    }
    setStagedImage(slot, {
      file,
      previewUrl: URL.createObjectURL(file),
      objectKey: null,
    });
  };

  const clearSlot = (e: React.MouseEvent, slot: 1 | 2) => {
    e.stopPropagation();
    const existing = stagedImages[slot];
    if (existing?.previewUrl) {
      URL.revokeObjectURL(existing.previewUrl);
    }
    setStagedImage(slot, null);
  };

  return (
    <section className="fade-in">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-100">
          <div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg mb-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Leitura Automática por Visão Computacional
            </span>
            <h2 className="text-lg font-bold text-slate-900">Enviar Imagens do Treino</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Envie a captura da estrutura de exercícios e a captura com as séries, repetições e cargas.
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadDemo}
            disabled={loadingAI}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold rounded-xl transition shrink-0 disabled:opacity-50"
          >
            <Zap className="w-4 h-4" />
            Testar com Exemplo das Imagens Enviadas
          </button>
        </div>

        {/* Seletor de Provedor de IA (Nuvem vs Local Ollama) */}
        <div className="mb-6 bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Motor de Leitura / Extração por IA
              </p>
              <p className="text-xs text-slate-500">
                Escolha entre Gemini Vision na nuvem ou seus modelos locais no Ollama (100% offline).
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-sm self-start lg:self-auto">
              <button
                type="button"
                onClick={() => onAiProviderChange('cloud')}
                disabled={loadingAI}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition ${
                  aiProvider === 'cloud'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                Nuvem (Gemini Vision)
              </button>
              <button
                type="button"
                onClick={() => onAiProviderChange('local')}
                disabled={loadingAI}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition ${
                  aiProvider === 'local'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Server className="w-3.5 h-3.5" />
                IA Local (Ollama)
              </button>
            </div>
          </div>

          {aiProvider === 'local' && (
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                      localStatus?.available
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        localStatus?.available ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                    />
                    {localStatus?.available
                      ? `Ollama Online (${localStatus.modelCount} modelo${
                          localStatus.modelCount === 1 ? '' : 's'
                        })`
                      : 'Ollama Offline'}
                  </span>
                  {localStatus?.baseUrl && (
                    <span className="text-[11px] font-mono text-slate-500">
                      {localStatus.baseUrl}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onRefreshLocalModels()}
                    disabled={loadingLocalModels || loadingAI}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 rounded-xl transition disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${loadingLocalModels ? 'animate-spin' : ''}`}
                    />
                    Atualizar Modelos
                  </button>
                  <button
                    type="button"
                    onClick={onOpenBenchmark}
                    disabled={loadingAI || !localStatus?.available || localModels.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 rounded-xl transition disabled:opacity-50"
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    Comparar Modelos Locais
                  </button>
                </div>
              </div>

              {!localStatus?.available && localStatus?.error && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {localStatus.error} — Inicie o serviço Ollama local e clique em &quot;Atualizar Modelos&quot;.
                </p>
              )}

              {localModels.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="local-model-select"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Modelo Local Selecionado
                    </label>
                    <select
                      id="local-model-select"
                      value={selectedLocalModel}
                      onChange={(e) => onSelectedLocalModelChange(e.target.value)}
                      disabled={loadingAI}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {localModels.map((model) => {
                        const suitLabel = SUITABILITY_META[model.suitability].label;
                        const sizeLabel = formatModelSize(model.sizeBytes);
                        const modeLabel =
                          model.extractionMode === 'vision' ? 'Visão Nativa' : 'OCR + Texto';
                        return (
                          <option key={model.name} value={model.name}>
                            {model.name} — {suitLabel} ({modeLabel}
                            {sizeLabel ? `, ${sizeLabel}` : ''})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {selectedModelInfo && (
                    <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 flex flex-col justify-center">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className={`px-2 py-0.5 text-[11px] font-bold border rounded-md ${
                            SUITABILITY_META[selectedModelInfo.suitability].badgeClass
                          }`}
                        >
                          {SUITABILITY_META[selectedModelInfo.suitability].label}
                        </span>
                        <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-700 rounded-md">
                          {selectedModelInfo.extractionMode === 'vision'
                            ? 'Modo Visão Direta'
                            : 'Modo Híbrido (OCR + Texto)'}
                        </span>
                        {selectedModelInfo.parameterSize && (
                          <span className="text-[11px] text-slate-500 font-mono">
                            {selectedModelInfo.parameterSize}
                            {selectedModelInfo.quantization
                              ? ` · ${selectedModelInfo.quantization}`
                              : ''}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">{selectedModelInfo.suitabilityReason}</p>
                    </div>
                  )}
                </div>
              )}

              <div>
                <button
                  type="button"
                  onClick={() => setShowTextInputs((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:underline"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {showTextInputs
                    ? 'Ocultar campos de texto colado'
                    : 'Ou colar texto da ficha diretamente (sem precisar de OCR)'}
                </button>

                {showTextInputs && (
                  <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="raw-structure-text"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Texto da Estrutura (Lista de Exercícios)
                      </label>
                      <textarea
                        id="raw-structure-text"
                        rows={4}
                        value={rawStructureText}
                        onChange={(e) => onRawStructureTextChange(e.target.value)}
                        placeholder="Cole aqui o texto copiado da tela de exercícios..."
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="raw-execution-text"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Texto de Execução (Ciclos / Séries / Cargas)
                      </label>
                      <textarea
                        id="raw-execution-text"
                        rows={4}
                        value={rawExecutionText}
                        onChange={(e) => onRawExecutionTextChange(e.target.value)}
                        placeholder="Cole aqui o texto copiado dos ciclos, séries, reps e cargas..."
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {([1, 2] as const).map((slot) => {
            const staged = stagedImages[slot];
            const isSlot1 = slot === 1;
            const inputId = `file-input-${slot}`;

            return (
              <div key={slot} className="flex flex-col">
                <label className="text-sm font-semibold text-slate-800 mb-1.5 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center">
                    {slot}
                  </span>
                  {isSlot1
                    ? 'Imagem 1: Estrutura do Treino (Lista de Exercícios)'
                    : 'Imagem 2: Registro de Execução (Séries, Reps e Cargas)'}
                </label>

                <div
                  onClick={() => document.getElementById(inputId)?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragSlot(slot);
                  }}
                  onDragLeave={() => setDragSlot(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragSlot(null);
                    handleFile(slot, e.dataTransfer.files?.[0]);
                  }}
                  className={`relative group border-2 border-dashed rounded-2xl p-5 flex flex-col items-center justify-center text-center cursor-pointer transition min-h-[220px] ${
                    dragSlot === slot
                      ? 'border-indigo-500 bg-indigo-50/50'
                      : 'border-slate-300 hover:border-indigo-400 bg-slate-50 hover:bg-indigo-50/30'
                  }`}
                >
                  <input
                    id={inputId}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handleFile(slot, e.target.files?.[0])}
                  />

                  {!staged ? (
                    <div className="flex flex-col items-center">
                      <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 group-hover:text-indigo-600 mb-3 shadow-sm transition">
                        {isSlot1 ? (
                          <ImagePlus className="w-6 h-6" />
                        ) : (
                          <Table2 className="w-6 h-6" />
                        )}
                      </div>
                      <p className="text-sm font-medium text-slate-700">
                        Clique para selecionar ou arraste a Imagem {slot}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {isSlot1
                          ? 'PNG, JPG ou WebP (até 10 MB) — Tela com a lista de exercícios'
                          : 'PNG, JPG ou WebP (até 10 MB) — Tela de Ciclos / Séries / Cargas'}
                      </p>
                    </div>
                  ) : (
                    <div className="w-full">
                      <img
                        src={staged.previewUrl}
                        alt={isSlot1 ? 'Preview Estrutura' : 'Preview Execução'}
                        className="max-h-52 mx-auto rounded-xl object-contain border border-slate-200 bg-white"
                      />
                      <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                        <span className="truncate max-w-[200px] font-medium">
                          {staged.file.name}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => clearSlot(e, slot)}
                          className="text-rose-600 hover:underline font-semibold"
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-6">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Data do Treino
            </label>
            <input
              type="date"
              value={workoutDate}
              onChange={(e) => onWorkoutDateChange(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Regra de Ciclo (se houver múltiplos ciclos)
            </label>
            <select
              value={cycleRule}
              onChange={(e) => onCycleRuleChange(e.target.value as CycleRule)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {CYCLE_RULES.map((r) => (
                <option key={r} value={r}>
                  {CYCLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={ignoreWarmup}
                onChange={(e) => onIgnoreWarmupChange(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
              />
              <span className="text-xs font-medium text-slate-700">
                Desmarcar aquecimentos/alongamentos do cálculo de volume automaticamente
              </span>
            </label>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => goToStep(1)}
            className="w-full sm:w-auto px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition"
          >
            ← Voltar para Alunos
          </button>
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={onStartManual}
              className="w-full sm:w-auto px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition"
            >
              Preencher Manualmente
            </button>
            <button
              type="button"
              disabled={loadingAI}
              onClick={onAnalyzeImages}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-sm transition disabled:opacity-50"
            >
              <Cpu className="w-4 h-4" />
              <span>Transcrever Imagens com IA</span>
            </button>
          </div>
        </div>

        {loadingAI && (
          <div className="mt-6 bg-indigo-50 border border-indigo-200 rounded-2xl p-5 flex items-center gap-4">
            <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin shrink-0" />
            <div>
              <p className="text-sm font-bold text-indigo-900">
                {aiProvider === 'local'
                  ? `Analisando com Ollama local (${selectedLocalModel || 'modelo padrão'})...`
                  : 'Analisando imagens e cruzando exercícios, séries e cargas...'}
              </p>
              <p className="text-xs text-indigo-700 mt-0.5">
                {aiProvider === 'local'
                  ? 'Extraindo texto/visão localmente e aplicando o contrato JSON com seu dicionário de grupamentos.'
                  : 'O Gemini Vision está estruturando a tabela e aplicando seu dicionário de grupamentos musculares.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
