import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WorkflowProvider, useWorkflow } from '../src/state/workflow';
import { Step3Review } from '../src/steps/Step3Review';

function ReviewHarness({
  initialEmpty = false,
  onSaveSpy = vi.fn().mockResolvedValue(undefined),
}: {
  initialEmpty?: boolean;
  onSaveSpy?: (learn: boolean) => Promise<void>;
}) {
  const { setSelectedStudent, setDraftWorkout, goToStep, currentStep, toasts } = useWorkflow();

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          setSelectedStudent({
            id: 'stu-1',
            studentCode: '14098',
            fullName: 'SUELI MENEZES PAIE',
            notes: null,
            sessionCount: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
          setDraftWorkout({
            workoutDate: '2026-12-07',
            splitLabel: 'Parcela C',
            cycleReference: 'Ciclo 5 (3x12)',
            fromAI: true,
            structureImageKey: null,
            executionImageKey: null,
            rawAiResponse: null,
            exercises: initialEmpty
              ? [
                  {
                    id: '1',
                    sequenceOrder: 1,
                    exerciseName: '   ',
                    equipment: '',
                    exerciseType: 'Principal',
                    muscleGroup: 'Dorsais',
                    includeInVolume: true,
                    sets: 3,
                    repsPerSet: 12,
                    loadKg: 25,
                  },
                ]
              : [
                  {
                    id: '1',
                    sequenceOrder: 1,
                    exerciseName: 'PUXADA',
                    equipment: 'LAT PULL DOWN',
                    exerciseType: 'Principal',
                    muscleGroup: 'Dorsais',
                    includeInVolume: true,
                    sets: 3,
                    repsPerSet: 12,
                    loadKg: 25,
                  },
                  {
                    id: '2',
                    sequenceOrder: 2,
                    exerciseName: 'AQUECIMENTO',
                    equipment: 'COLCHONETE',
                    exerciseType: 'Aquecimento',
                    muscleGroup: 'Cárdio / Mobilidade',
                    includeInVolume: false,
                    sets: 2,
                    repsPerSet: 10,
                    loadKg: null,
                  },
                ],
          });
        }}
      >
        Carregar Rascunho
      </button>
      <button type="button" onClick={() => goToStep(2)}>
        Ir Etapa 2
      </button>
      <button type="button" onClick={() => goToStep(4)}>
        Ir Etapa 4
      </button>
      <div data-testid="current-step">{currentStep}</div>
      <div data-testid="toast-messages">{toasts.map((t) => t.message).join('|')}</div>
      <Step3Review saving={false} onSaveSession={onSaveSpy} />
    </div>
  );
}

describe('Step3Review & Workflow Guards', () => {
  it('recalcula totais prévios em tempo real ao editar séries/carga e excluir linhas', () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <WorkflowProvider>
        <ReviewHarness onSaveSpy={onSave} />
      </WorkflowProvider>,
    );

    // Guarda: sem aluno selecionado, ir para etapa 2 é bloqueado
    fireEvent.click(screen.getByText('Ir Etapa 2'));
    expect(screen.getByTestId('current-step')).toHaveTextContent('1');

    fireEvent.click(screen.getByText('Carregar Rascunho'));

    expect(screen.getByTestId('review-preview-sets')).toHaveTextContent('3');
    expect(screen.getByTestId('review-preview-reps')).toHaveTextContent('36');
    expect(screen.getByTestId('review-preview-tonnage')).toHaveTextContent('900 kg');

    // Altera séries do exercício 1 de 3 para 4
    fireEvent.change(screen.getByLabelText('Séries exercício 1'), {
      target: { value: '4' },
    });
    expect(screen.getByTestId('review-preview-sets')).toHaveTextContent('4');
    expect(screen.getByTestId('review-preview-reps')).toHaveTextContent('48');
    expect(screen.getByTestId('review-preview-tonnage')).toHaveTextContent('1.200 kg');

    // Inclui exercício 2 (2x10 sem carga)
    fireEvent.click(screen.getByLabelText('Incluir exercício 2 no volume'));
    expect(screen.getByTestId('review-preview-sets')).toHaveTextContent('6');
    expect(screen.getByTestId('review-preview-reps')).toHaveTextContent('68');
    expect(screen.getByTestId('review-preview-tonnage')).toHaveTextContent('1.200 kg');

    // Salva com aprendizado habilitado por padrão
    fireEvent.click(screen.getByText('Salvar e Ver Dashboard de Volume'));
    expect(onSave).toHaveBeenCalledWith(true);
  });

  it('impede salvamento quando não há exercício com nome preenchido e bloqueia etapa 4 sem sessão ativa', () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <WorkflowProvider>
        <ReviewHarness initialEmpty onSaveSpy={onSave} />
      </WorkflowProvider>,
    );

    fireEvent.click(screen.getByText('Carregar Rascunho'));
    fireEvent.click(screen.getByText('Salvar e Ver Dashboard de Volume'));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByTestId('toast-messages')).toHaveTextContent(
      'Adicione pelo menos um exercício com nome antes de salvar.',
    );

    fireEvent.click(screen.getByText('Ir Etapa 4'));
    expect(screen.getByTestId('current-step')).toHaveTextContent('1');
  });

  it('recalcula volume acumulado multi-ciclo ao alternar inclusão e editar ciclo individual', () => {
    function MultiCycleHarness() {
      const { setDraftWorkout } = useWorkflow();
      return (
        <div>
          <button
            type="button"
            onClick={() =>
              setDraftWorkout({
                workoutDate: '2026-12-08',
                splitLabel: 'Parcela C',
                cycleReference: 'Ciclo 1 e Ciclo 2',
                fromAI: true,
                structureImageKey: null,
                executionImageKey: null,
                rawAiResponse: null,
                cycles: [
                  { cycleNumber: 1, label: 'Ciclo 1 (3x8)', includeInVolume: true },
                  { cycleNumber: 2, label: 'Ciclo 2 (3x10)', includeInVolume: true },
                ],
                exercises: [
                  {
                    id: 'mc-1',
                    sequenceOrder: 1,
                    exerciseName: 'PUXADA',
                    equipment: 'LAT PULL DOWN',
                    exerciseType: 'Principal',
                    muscleGroup: 'Dorsais',
                    includeInVolume: true,
                    sets: 3,
                    repsPerSet: 10,
                    loadKg: 25,
                    cycles: [
                      { cycleNumber: 1, cycleLabel: 'Ciclo 1 (3x8)', sets: 3, repsPerSet: 8, loadKg: 20 },
                      { cycleNumber: 2, cycleLabel: 'Ciclo 2 (3x10)', sets: 3, repsPerSet: 10, loadKg: 25 },
                    ],
                  },
                ],
              })
            }
          >
            Carregar Multi-Ciclo
          </button>
          <Step3Review saving={false} onSaveSession={vi.fn().mockResolvedValue(undefined)} />
        </div>
      );
    }

    render(
      <WorkflowProvider>
        <MultiCycleHarness />
      </WorkflowProvider>,
    );

    fireEvent.click(screen.getByText('Carregar Multi-Ciclo'));

    expect(screen.getByTestId('review-preview-cycles')).toHaveTextContent('2');
    expect(screen.getByTestId('review-preview-sets')).toHaveTextContent('6');
    expect(screen.getByTestId('review-preview-reps')).toHaveTextContent('54');
    expect(screen.getByTestId('review-preview-tonnage')).toHaveTextContent('1.230 kg');

    // Desmarca Ciclo 1 do cálculo
    fireEvent.click(screen.getByLabelText('Incluir Ciclo 1 (3x8) no volume'));
    expect(screen.getByTestId('review-preview-cycles')).toHaveTextContent('1');
    expect(screen.getByTestId('review-preview-sets')).toHaveTextContent('3');
    expect(screen.getByTestId('review-preview-reps')).toHaveTextContent('30');
    expect(screen.getByTestId('review-preview-tonnage')).toHaveTextContent('750 kg');

    // Reativa Ciclo 1 e edita séries do Ciclo 2
    fireEvent.click(screen.getByLabelText('Incluir Ciclo 1 (3x8) no volume'));
    fireEvent.click(screen.getByRole('button', { name: 'Ciclo 2 (3x10)' }));
    fireEvent.change(screen.getByLabelText('Séries exercício 1'), {
      target: { value: '4' },
    });
    expect(screen.getByTestId('review-preview-sets')).toHaveTextContent('7');
    expect(screen.getByTestId('review-preview-reps')).toHaveTextContent('64');
  });
});
