import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
  BenchmarkRun,
  LocalModelDescriptor,
  TranscriptionDraftResponse,
} from '../src/api/client';
import { LocalModelBenchmarkModal } from '../src/components/LocalModelBenchmarkModal';
import { WorkflowProvider, useWorkflow } from '../src/state/workflow';
import { Step2Upload } from '../src/steps/Step2Upload';
import { Step3Review } from '../src/steps/Step3Review';

const MOCK_MODELS: LocalModelDescriptor[] = [
  {
    name: 'srchmnmichael/qwen3.5-9B-uncensored:latest',
    sizeBytes: 7 * 1024 * 1024 * 1024,
    parameterSize: '9.2B',
    quantization: 'Q4_K_M',
    family: 'qwen35',
    capabilities: ['completion', 'tools', 'thinking'],
    hasVision: false,
    extractionMode: 'hybrid-ocr',
    suitability: 'recommended',
    suitabilityReason:
      'Modelo local somente texto recomendado via Modo Híbrido (OCR local + texto colado).',
  },
  {
    name: 'GandalfBaum/mistralDAN:latest',
    sizeBytes: 4.4 * 1024 * 1024 * 1024,
    parameterSize: '7.2B',
    quantization: 'Q4_K_M',
    family: 'llama',
    capabilities: ['completion'],
    hasVision: false,
    extractionMode: 'hybrid-ocr',
    suitability: 'not_recommended',
    suitabilityReason:
      'Modelo com system prompt fixo (DAN Mode) que força saída fora do JSON Schema.',
  },
];

const MOCK_DRAFT: TranscriptionDraftResponse = {
  splitLabel: 'Parcela C',
  cycleReference: 'Ciclo 5 (3x12)',
  fromAI: true,
  provider: 'local',
  model: 'srchmnmichael/qwen3.5-9B-uncensored:latest',
  extractionMode: 'hybrid-ocr',
  durationMs: 4200,
  exercises: [
    {
      sequenceOrder: 3,
      exerciseName: 'PUXADA',
      equipment: 'LAT PULL DOWN',
      exerciseType: 'Principal',
      muscleGroup: 'Dorsais',
      includeInVolume: true,
      sets: 3,
      repsPerSet: 12,
      loadKg: 25,
      notes: null,
    },
  ],
  rawAiResponse: { metadata: { workout_split: 'Parcela C' }, exercises: [] },
};

function Step3BadgeHarness() {
  const { setDraftWorkout } = useWorkflow();
  return (
    <div>
      <button
        type="button"
        onClick={() =>
          setDraftWorkout({
            workoutDate: '2026-12-08',
            splitLabel: MOCK_DRAFT.splitLabel,
            cycleReference: MOCK_DRAFT.cycleReference,
            fromAI: true,
            provider: MOCK_DRAFT.provider,
            model: MOCK_DRAFT.model,
            extractionMode: MOCK_DRAFT.extractionMode,
            durationMs: MOCK_DRAFT.durationMs,
            structureImageKey: null,
            executionImageKey: null,
            rawAiResponse: MOCK_DRAFT.rawAiResponse,
            exercises: MOCK_DRAFT.exercises,
          })
        }
      >
        Carregar IA Local
      </button>
      <Step3Review saving={false} onSaveSession={vi.fn().mockResolvedValue(undefined)} />
    </div>
  );
}

describe('Local AI UI Components (Step2Upload, BenchmarkModal, Step3Review)', () => {
  it('alterna provedor Nuvem/Local, exibe selos de adequação, campos de texto colado e aciona benchmark', () => {
    const onAiProviderChange = vi.fn();
    const onSelectedLocalModelChange = vi.fn();
    const onOpenBenchmark = vi.fn();
    const onRawStructureTextChange = vi.fn();
    const onRawExecutionTextChange = vi.fn();

    const { rerender } = render(
      <WorkflowProvider>
        <Step2Upload
          workoutDate="2026-12-08"
          onWorkoutDateChange={vi.fn()}
          cycleRule="header"
          onCycleRuleChange={vi.fn()}
          ignoreWarmup={true}
          onIgnoreWarmupChange={vi.fn()}
          loadingAI={false}
          aiProvider="cloud"
          onAiProviderChange={onAiProviderChange}
          localStatus={{
            available: true,
            baseUrl: 'http://127.0.0.1:11434',
            modelCount: 2,
            error: null,
          }}
          loadingLocalModels={false}
          localModels={MOCK_MODELS}
          selectedLocalModel={MOCK_MODELS[0].name}
          onSelectedLocalModelChange={onSelectedLocalModelChange}
          onRefreshLocalModels={vi.fn().mockResolvedValue(undefined)}
          onOpenBenchmark={onOpenBenchmark}
          rawStructureText=""
          onRawStructureTextChange={onRawStructureTextChange}
          rawExecutionText=""
          onRawExecutionTextChange={onRawExecutionTextChange}
          onAnalyzeImages={vi.fn().mockResolvedValue(undefined)}
          onLoadDemo={vi.fn().mockResolvedValue(undefined)}
          onStartManual={vi.fn()}
        />
      </WorkflowProvider>,
    );

    fireEvent.click(screen.getByText('IA Local (Ollama)'));
    expect(onAiProviderChange).toHaveBeenCalledWith('local');

    rerender(
      <WorkflowProvider>
        <Step2Upload
          workoutDate="2026-12-08"
          onWorkoutDateChange={vi.fn()}
          cycleRule="header"
          onCycleRuleChange={vi.fn()}
          ignoreWarmup={true}
          onIgnoreWarmupChange={vi.fn()}
          loadingAI={false}
          aiProvider="local"
          onAiProviderChange={onAiProviderChange}
          localStatus={{
            available: true,
            baseUrl: 'http://127.0.0.1:11434',
            modelCount: 2,
            error: null,
          }}
          loadingLocalModels={false}
          localModels={MOCK_MODELS}
          selectedLocalModel={MOCK_MODELS[0].name}
          onSelectedLocalModelChange={onSelectedLocalModelChange}
          onRefreshLocalModels={vi.fn().mockResolvedValue(undefined)}
          onOpenBenchmark={onOpenBenchmark}
          rawStructureText=""
          onRawStructureTextChange={onRawStructureTextChange}
          rawExecutionText=""
          onRawExecutionTextChange={onRawExecutionTextChange}
          onAnalyzeImages={vi.fn().mockResolvedValue(undefined)}
          onLoadDemo={vi.fn().mockResolvedValue(undefined)}
          onStartManual={vi.fn()}
        />
      </WorkflowProvider>,
    );

    expect(screen.getByText('Ollama Online (2 modelos)')).toBeInTheDocument();
    expect(screen.getByText('Recomendado')).toBeInTheDocument();
    expect(screen.getByText(/Modo Híbrido \(OCR \+ Texto\)/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Modelo Local Selecionado'), {
      target: { value: MOCK_MODELS[1].name },
    });
    expect(onSelectedLocalModelChange).toHaveBeenCalledWith(MOCK_MODELS[1].name);

    fireEvent.click(
      screen.getByText('Ou colar texto da ficha diretamente (sem precisar de OCR)'),
    );
    fireEvent.change(screen.getByLabelText('Texto da Estrutura (Lista de Exercícios)'), {
      target: { value: 'PUXADA' },
    });
    expect(onRawStructureTextChange).toHaveBeenCalledWith('PUXADA');

    fireEvent.click(screen.getByText('Comparar Modelos Locais'));
    expect(onOpenBenchmark).toHaveBeenCalledTimes(1);
  });

  it('executa benchmark no modal, exibe ranking, define modelo padrão e abre rascunho na Revisão', async () => {
    const completedRun: BenchmarkRun = {
      runId: '11111111-1111-4111-8111-111111111111',
      status: 'completed',
      inputMode: 'reference',
      cycleRule: 'header',
      totalModels: 2,
      completedModels: 2,
      currentModel: null,
      startedAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      results: [
        {
          model: 'srchmnmichael/qwen3.5-9B-uncensored:latest',
          extractionMode: 'text',
          status: 'passed',
          durationMs: 4200,
          schemaValid: true,
          extractedCount: 13,
          score: 94,
          breakdown: {
            schema: 20,
            coverage: 25,
            setsReps: 20,
            load: 15,
            exerciseType: 14,
          },
          error: null,
          draft: MOCK_DRAFT,
        },
        {
          model: 'GandalfBaum/mistralDAN:latest',
          extractionMode: 'text',
          status: 'failed',
          durationMs: 1800,
          schemaValid: false,
          extractedCount: 0,
          score: 0,
          breakdown: {
            schema: 0,
            coverage: 0,
            setsReps: 0,
            load: 0,
            exerciseType: 0,
          },
          error: 'Saída fora do JSON Schema (DAN Mode).',
          draft: null,
        },
      ],
    };

    const onStartBenchmark = vi.fn().mockResolvedValue(completedRun);
    const onSetDefaultModel = vi.fn().mockResolvedValue(undefined);
    const onApplyDraftToReview = vi.fn();

    render(
      <LocalModelBenchmarkModal
        open={true}
        models={MOCK_MODELS}
        cycleRule="header"
        ignoreWarmup={true}
        hasStagedImages={false}
        hasPastedText={false}
        onClose={vi.fn()}
        onStartBenchmark={onStartBenchmark}
        onPollBenchmark={vi.fn().mockResolvedValue(completedRun)}
        onCancelBenchmark={vi.fn().mockResolvedValue(completedRun)}
        onSetDefaultModel={onSetDefaultModel}
        onApplyDraftToReview={onApplyDraftToReview}
      />,
    );

    fireEvent.click(screen.getByText('Iniciar Benchmark Sequencial'));

    await waitFor(() => {
      expect(screen.getByText('94/100')).toBeInTheDocument();
    });
    expect(screen.getByText('Saída fora do JSON Schema (DAN Mode).')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Usar como Padrão'));
    expect(onSetDefaultModel).toHaveBeenCalledWith(
      'srchmnmichael/qwen3.5-9B-uncensored:latest',
    );

    fireEvent.click(screen.getByText('Abrir na Revisão'));
    expect(onApplyDraftToReview).toHaveBeenCalledWith(MOCK_DRAFT);
  });

  it('exibe selo de auditoria com provedor, modelo, modo de extração e latência na Etapa 3', () => {
    render(
      <WorkflowProvider>
        <Step3BadgeHarness />
      </WorkflowProvider>,
    );

    fireEvent.click(screen.getByText('Carregar IA Local'));
    expect(
      screen.getByText(/Local Ollama · srchmnmichael\/qwen3\.5-9B-uncensored:latest \(hybrid-ocr\) · 4\.2s/),
    ).toBeInTheDocument();
  });
});
