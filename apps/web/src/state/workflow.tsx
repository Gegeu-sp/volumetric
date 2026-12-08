import React, { createContext, useCallback, useContext, useState } from 'react';
import type {
  AiProviderType,
  DraftExercise,
  ExtractionMode,
  StudentSummary,
  WorkoutCycleDefinition,
} from '../api/client';

export type WorkflowStep = 1 | 2 | 3 | 4;

export interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

export interface StagedImageSlot {
  file: File;
  previewUrl: string;
  objectKey: string | null;
}

export interface DraftWorkoutState {
  workoutDate: string;
  splitLabel: string;
  cycleReference: string;
  fromAI: boolean;
  provider?: AiProviderType;
  model?: string;
  extractionMode?: ExtractionMode;
  durationMs?: number;
  structureImageKey: string | null;
  executionImageKey: string | null;
  rawAiResponse: Record<string, unknown> | null;
  cycles?: WorkoutCycleDefinition[];
  exercises: DraftExercise[];
}

interface WorkflowContextValue {
  currentStep: WorkflowStep;
  selectedStudent: StudentSummary | null;
  setSelectedStudent: React.Dispatch<React.SetStateAction<StudentSummary | null>>;
  stagedImages: { 1: StagedImageSlot | null; 2: StagedImageSlot | null };
  setStagedImage: (slot: 1 | 2, value: StagedImageSlot | null) => void;
  draftWorkout: DraftWorkoutState;
  setDraftWorkout: React.Dispatch<React.SetStateAction<DraftWorkoutState>>;
  activeSessionId: string | null;
  setActiveSessionId: (sessionId: string | null) => void;
  goToStep: (step: WorkflowStep, overrideChecks?: { hasStudent?: boolean; hasDraft?: boolean; hasSession?: boolean }) => boolean;
  toasts: ToastItem[];
  showToast: (message: string, type?: ToastItem['type']) => void;
}

const WorkflowContext = createContext<WorkflowContextValue | null>(null);

const todayIso = () => new Date().toISOString().split('T')[0];

export function WorkflowProvider({ children }: { children: React.ReactNode }) {
  const [currentStep, setCurrentStep] = useState<WorkflowStep>(1);
  const [selectedStudent, setSelectedStudent] = useState<StudentSummary | null>(null);
  const [stagedImages, setStagedImages] = useState<{
    1: StagedImageSlot | null;
    2: StagedImageSlot | null;
  }>({ 1: null, 2: null });
  const [draftWorkout, setDraftWorkout] = useState<DraftWorkoutState>({
    workoutDate: todayIso(),
    splitLabel: 'Parcela C',
    cycleReference: '',
    fromAI: false,
    structureImageKey: null,
    executionImageKey: null,
    rawAiResponse: null,
    exercises: [],
  });
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback(
    (message: string, type: ToastItem['type'] = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [],
  );

  const setStagedImage = useCallback((slot: 1 | 2, value: StagedImageSlot | null) => {
    setStagedImages((prev) => ({ ...prev, [slot]: value }));
  }, []);

  const goToStep = useCallback(
    (
      step: WorkflowStep,
      overrideChecks?: { hasStudent?: boolean; hasDraft?: boolean; hasSession?: boolean },
    ): boolean => {
      const hasStudent = overrideChecks?.hasStudent ?? Boolean(selectedStudent);
      const hasDraft = overrideChecks?.hasDraft ?? draftWorkout.exercises.length > 0;
      const hasSession = overrideChecks?.hasSession ?? Boolean(activeSessionId);

      if (step > 1 && !hasStudent) {
        showToast('Selecione ou cadastre um aluno antes de prosseguir.', 'warning');
        return false;
      }
      if (step === 3 && !hasDraft) {
        showToast(
          'Envie as imagens ou clique em "Testar com Exemplo" / "Preencher Manualmente".',
          'warning',
        );
        return false;
      }
      if (step === 4 && !hasSession) {
        showToast(
          'Salve um treino revisado ou selecione um treino no histórico do aluno.',
          'warning',
        );
        return false;
      }

      setCurrentStep(step);
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return true;
    },
    [selectedStudent, draftWorkout.exercises.length, activeSessionId, showToast],
  );

  return (
    <WorkflowContext.Provider
      value={{
        currentStep,
        selectedStudent,
        setSelectedStudent,
        stagedImages,
        setStagedImage,
        draftWorkout,
        setDraftWorkout,
        activeSessionId,
        setActiveSessionId,
        goToStep,
        toasts,
        showToast,
      }}
    >
      {children}
    </WorkflowContext.Provider>
  );
}

export function useWorkflow(): WorkflowContextValue {
  const ctx = useContext(WorkflowContext);
  if (!ctx) {
    throw new Error('useWorkflow deve ser usado dentro de WorkflowProvider.');
  }
  return ctx;
}
