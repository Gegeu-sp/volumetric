import { useCallback, useEffect, useState } from 'react';
import type { CycleRule, MuscleGroup } from '@volumetric/shared';
import {
  apiClient,
  ApiClientError,
  type AiProviderType,
  type BenchmarkInputMode,
  type LocalAiStatusResponse,
  type LocalModelDescriptor,
  type MuscleMappingRecord,
  type StudentSummary,
  type TranscriptionDraftResponse,
  type WorkoutSessionDetail,
  type WorkoutSessionSummary,
} from './api/client';
import { ConfirmModal } from './components/ConfirmModal';
import { LocalModelBenchmarkModal } from './components/LocalModelBenchmarkModal';
import { MappingModal } from './components/MappingModal';
import { StepperHeader } from './components/StepperHeader';
import { StudentModal } from './components/StudentModal';
import { WorkflowProvider, useWorkflow } from './state/workflow';
import { Step1Students } from './steps/Step1Students';
import { Step2Upload } from './steps/Step2Upload';
import { Step3Review } from './steps/Step3Review';
import { Step4Dashboard } from './steps/Step4Dashboard';

function VoluMetricAppShell() {
  const {
    currentStep,
    selectedStudent,
    setSelectedStudent,
    stagedImages,
    setDraftWorkout,
    draftWorkout,
    activeSessionId,
    setActiveSessionId,
    goToStep,
    toasts,
    showToast,
  } = useWorkflow();

  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sessions, setSessions] = useState<WorkoutSessionSummary[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  const [mappings, setMappings] = useState<MuscleMappingRecord[]>([]);
  const [mappingModalOpen, setMappingModalOpen] = useState(false);

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentSummary | null>(null);

  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<string | null>(null);

  const [workoutDate, setWorkoutDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [cycleRule, setCycleRule] = useState<CycleRule>('all');
  const [ignoreWarmup, setIgnoreWarmup] = useState(true);
  const [loadingAI, setLoadingAI] = useState(false);
  const [savingSession, setSavingSession] = useState(false);

  const [aiProvider, setAiProvider] = useState<AiProviderType>('cloud');
  const [localStatus, setLocalStatus] = useState<LocalAiStatusResponse | null>(null);
  const [localModels, setLocalModels] = useState<LocalModelDescriptor[]>([]);
  const [loadingLocalModels, setLoadingLocalModels] = useState(false);
  const [selectedLocalModel, setSelectedLocalModel] = useState('');
  const [rawStructureText, setRawStructureText] = useState('');
  const [rawExecutionText, setRawExecutionText] = useState('');
  const [benchmarkModalOpen, setBenchmarkModalOpen] = useState(false);

  const [dashboardSession, setDashboardSession] = useState<WorkoutSessionDetail | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);

  const loadStudents = useCallback(async (query = '') => {
    try {
      const list = await apiClient.listStudents(query);
      setStudents(list);
      setSelectedStudent((prev) => {
        if (!prev && list.length > 0) return list[0];
        if (!prev) return null;
        return list.find((s) => s.id === prev.id) ?? prev;
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao carregar alunos.',
        'error',
      );
    }
  }, [setSelectedStudent, showToast]);

  const loadMappings = useCallback(async () => {
    try {
      const list = await apiClient.listMappings();
      setMappings(list);
    } catch {
      // Silencioso no carregamento inicial caso API ainda esteja inicializando
    }
  }, []);

  const loadStudentSessions = useCallback(async (studentId: string) => {
    setLoadingSessions(true);
    try {
      const list = await apiClient.listStudentSessions(studentId);
      setSessions(list);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao carregar histórico do aluno.',
        'error',
      );
    } finally {
      setLoadingSessions(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadStudents(searchQuery);
  }, [loadStudents, searchQuery]);

  const loadLocalAiState = useCallback(async () => {
    setLoadingLocalModels(true);
    try {
      const [prefResult, statusResult] = await Promise.allSettled([
        apiClient.getAiPreferences(),
        apiClient.getLocalAiStatus(),
      ]);

      let preferredModel: string | null = null;
      if (prefResult.status === 'fulfilled') {
        setAiProvider(prefResult.value.provider);
        preferredModel = prefResult.value.defaultLocalModel;
      }

      if (statusResult.status === 'fulfilled') {
        setLocalStatus(statusResult.value);
        if (statusResult.value.available) {
          const listed = await apiClient.listLocalModels();
          setLocalModels(listed.models);
          setSelectedLocalModel((prev) => {
            if (prev && listed.models.some((m) => m.name === prev)) return prev;
            if (preferredModel && listed.models.some((m) => m.name === preferredModel)) {
              return preferredModel;
            }
            const firstVisionRecommended = listed.models.find(
              (m) => m.hasVision && m.suitability === 'recommended',
            );
            const firstRecommended = listed.models.find((m) => m.suitability === 'recommended');
            return (
              firstVisionRecommended?.name ??
              firstRecommended?.name ??
              listed.models[0]?.name ??
              ''
            );
          });
        } else {
          setLocalModels([]);
        }
      }
    } catch {
      // Silencioso caso endpoint de IA local esteja indisponível em ambiente simplificado
    } finally {
      setLoadingLocalModels(false);
    }
  }, []);

  useEffect(() => {
    void loadMappings();
    void loadLocalAiState();
  }, [loadMappings, loadLocalAiState]);

  useEffect(() => {
    if (selectedStudent?.id) {
      void loadStudentSessions(selectedStudent.id);
    } else {
      setSessions([]);
    }
  }, [selectedStudent?.id, loadStudentSessions]);

  const handleSaveStudent = async (payload: {
    studentCode: string;
    fullName: string;
    notes: string | null;
  }) => {
    try {
      if (editingStudent) {
        const updated = await apiClient.updateStudent(editingStudent.id, payload);
        setSelectedStudent(updated);
        showToast('Dados do aluno atualizados com sucesso!', 'success');
      } else {
        const created = await apiClient.createStudent(payload);
        setSelectedStudent(created);
        showToast('Aluno cadastrado com sucesso!', 'success');
      }
      setStudentModalOpen(false);
      await loadStudents(searchQuery);
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Erro ao salvar aluno.',
        'error',
      );
    }
  };

  const handleAiProviderChange = (provider: AiProviderType) => {
    setAiProvider(provider);
    void apiClient.updateAiPreferences({ provider }).catch(() => {
      // Mantém seleção na UI mesmo se persistência falhar
    });
  };

  const handleSelectedLocalModelChange = (modelName: string) => {
    setSelectedLocalModel(modelName);
    if (modelName) {
      void apiClient
        .updateAiPreferences({ defaultLocalModel: modelName })
        .catch(() => {
          // Silencioso
        });
    }
  };

  const handleSetDefaultLocalModel = async (modelName: string) => {
    setSelectedLocalModel(modelName);
    setAiProvider('local');
    await apiClient.updateAiPreferences({
      provider: 'local',
      defaultLocalModel: modelName,
    });
    showToast(`Modelo "${modelName}" definido como padrão local!`, 'success');
  };

  const handleApplyBenchmarkDraft = (draft: TranscriptionDraftResponse) => {
    setDraftWorkout({
      workoutDate,
      splitLabel: draft.splitLabel,
      cycleReference: draft.cycleReference,
      fromAI: draft.fromAI,
      provider: draft.provider,
      model: draft.model,
      extractionMode: draft.extractionMode,
      durationMs: draft.durationMs,
      structureImageKey: null,
      executionImageKey: null,
      rawAiResponse: draft.rawAiResponse,
      ...(draft.cycles ? { cycles: draft.cycles } : {}),
      exercises: draft.exercises.map((ex, i) => ({ ...ex, id: `bench-${Date.now()}-${i}` })),
    });
    setBenchmarkModalOpen(false);
    showToast(
      `Resultado de ${draft.model ?? 'modelo local'} enviado para Revisão!`,
      'success',
    );
    goToStep(3, { hasStudent: true, hasDraft: true });
  };

  const ensureStagedUploads = async (studentId: string) => {
    let key1 = stagedImages[1]?.objectKey ?? null;
    let key2 = stagedImages[2]?.objectKey ?? null;

    if (stagedImages[1] && !key1) {
      const p1 = await apiClient.presignUpload({
        studentId,
        slot: 1,
        mimeType: stagedImages[1].file.type as 'image/png' | 'image/jpeg' | 'image/webp',
        sizeBytes: stagedImages[1].file.size,
      });
      await apiClient.uploadFileToPresignedUrl(p1.uploadUrl, stagedImages[1].file);
      key1 = p1.objectKey;
    }

    if (stagedImages[2] && !key2) {
      const p2 = await apiClient.presignUpload({
        studentId,
        slot: 2,
        mimeType: stagedImages[2].file.type as 'image/png' | 'image/jpeg' | 'image/webp',
        sizeBytes: stagedImages[2].file.size,
      });
      await apiClient.uploadFileToPresignedUrl(p2.uploadUrl, stagedImages[2].file);
      key2 = p2.objectKey;
    }

    return { key1, key2 };
  };

  const handleStartBenchmark = async (params: {
    models: string[];
    inputMode: BenchmarkInputMode;
  }) => {
    let structureImageKey: string | null = null;
    let executionImageKey: string | null = null;
    if (params.inputMode === 'images' && selectedStudent) {
      const uploaded = await ensureStagedUploads(selectedStudent.id);
      structureImageKey = uploaded.key1;
      executionImageKey = uploaded.key2;
    }
    return apiClient.startBenchmark({
      models: params.models,
      inputMode: params.inputMode,
      structureImageKey,
      executionImageKey,
      rawStructureText:
        params.inputMode === 'text' ? rawStructureText.trim() || null : null,
      rawExecutionText:
        params.inputMode === 'text' ? rawExecutionText.trim() || null : null,
      cycleRule,
      ignoreWarmup,
    });
  };

  const handleAnalyzeImages = async () => {
    if (!selectedStudent) return;
    const hasImages = Boolean(stagedImages[1] || stagedImages[2]);
    const hasText = Boolean(rawStructureText.trim() || rawExecutionText.trim());

    if (aiProvider === 'cloud' && !hasImages) {
      showToast(
        'Envie pelo menos uma imagem do treino (ou use o botão de Exemplo).',
        'warning',
      );
      return;
    }

    if (aiProvider === 'local' && !hasImages && !hasText) {
      showToast(
        'Envie ao menos uma imagem ou cole o texto da ficha para transcrever com Ollama.',
        'warning',
      );
      return;
    }

    setLoadingAI(true);
    try {
      const { key1, key2 } = hasImages
        ? await ensureStagedUploads(selectedStudent.id)
        : { key1: null, key2: null };

      const draft = await apiClient.analyzeTranscription({
        studentId: selectedStudent.id,
        provider: aiProvider,
        localModel: aiProvider === 'local' ? selectedLocalModel || null : null,
        structureImageKey: key1,
        executionImageKey: key2,
        rawStructureText:
          aiProvider === 'local' ? rawStructureText.trim() || null : null,
        rawExecutionText:
          aiProvider === 'local' ? rawExecutionText.trim() || null : null,
        cycleRule,
        ignoreWarmup,
      });

      setDraftWorkout({
        workoutDate,
        splitLabel: draft.splitLabel,
        cycleReference: draft.cycleReference,
        fromAI: draft.fromAI,
        provider: draft.provider,
        model: draft.model,
        extractionMode: draft.extractionMode,
        durationMs: draft.durationMs,
        structureImageKey: key1,
        executionImageKey: key2,
        rawAiResponse: draft.rawAiResponse,
        ...(draft.cycles ? { cycles: draft.cycles } : {}),
        exercises: draft.exercises.map((ex, i) => ({ ...ex, id: `ai-${Date.now()}-${i}` })),
      });

      showToast(
        `Transcrição concluída! ${draft.exercises.length} exercícios detectados para revisão.`,
        'success',
      );
      goToStep(3, { hasStudent: true, hasDraft: true });
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Não foi possível conectar à IA agora. Use o modo Exemplo ou Preencher Manualmente.',
        'error',
      );
    } finally {
      setLoadingAI(false);
    }
  };

  const handleLoadDemo = async () => {
    setLoadingAI(true);
    try {
      const draft = await apiClient.demoTranscription({ cycleRule, ignoreWarmup });
      setDraftWorkout({
        workoutDate,
        splitLabel: draft.splitLabel,
        cycleReference: draft.cycleReference,
        fromAI: draft.fromAI,
        structureImageKey: null,
        executionImageKey: null,
        rawAiResponse: draft.rawAiResponse,
        ...(draft.cycles ? { cycles: draft.cycles } : {}),
        exercises: draft.exercises.map((ex, i) => ({ ...ex, id: `demo-${Date.now()}-${i}` })),
      });
      showToast('Dados de exemplo das capturas carregados na Revisão!', 'success');
      goToStep(3, { hasStudent: true, hasDraft: true });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao carregar exemplo.',
        'error',
      );
    } finally {
      setLoadingAI(false);
    }
  };

  const handleStartManual = () => {
    setDraftWorkout({
      workoutDate,
      splitLabel: 'Treino A',
      cycleReference: 'Registro Manual',
      fromAI: false,
      structureImageKey: null,
      executionImageKey: null,
      rawAiResponse: null,
      exercises: [
        {
          id: `man-${Date.now()}`,
          sequenceOrder: 1,
          exerciseName: 'SUPINO RETO',
          equipment: 'BARRA',
          exerciseType: 'Principal',
          muscleGroup: 'Peitoral',
          includeInVolume: true,
          sets: 3,
          repsPerSet: 12,
          loadKg: 40,
          notes: null,
        },
      ],
    });
    goToStep(3, { hasStudent: true, hasDraft: true });
  };

  const handleSaveSession = async (learnMappings: boolean) => {
    if (!selectedStudent) return;
    setSavingSession(true);
    try {
      const validExercises = draftWorkout.exercises
        .filter((ex) => ex.exerciseName.trim() !== '')
        .map((ex, idx) => ({
          sequenceOrder: idx + 1,
          exerciseName: ex.exerciseName.trim(),
          equipment: ex.equipment?.trim() || null,
          exerciseType: ex.exerciseType,
          muscleGroup: ex.muscleGroup,
          includeInVolume: ex.includeInVolume,
          sets: ex.sets,
          repsPerSet: ex.repsPerSet,
          loadKg: ex.loadKg ?? null,
          notes: ex.notes ?? null,
          ...(ex.cycles ? { cycles: ex.cycles } : {}),
        }));

      const saved = await apiClient.createSession(selectedStudent.id, {
        workoutDate: draftWorkout.workoutDate,
        splitLabel: draftWorkout.splitLabel.trim() || 'Treino',
        cycleReference: draftWorkout.cycleReference.trim() || null,
        structureImageKey: draftWorkout.structureImageKey,
        executionImageKey: draftWorkout.executionImageKey,
        rawAiResponse: draftWorkout.rawAiResponse,
        learnMappings,
        ...(draftWorkout.cycles && draftWorkout.cycles.length > 0
          ? { cycles: draftWorkout.cycles }
          : {}),
        exercises: validExercises,
      });

      setDashboardSession(saved);
      setActiveSessionId(saved.id);
      await Promise.all([
        loadStudentSessions(selectedStudent.id),
        loadStudents(searchQuery),
        learnMappings ? loadMappings() : Promise.resolve(),
      ]);

      showToast('Treino salvo e volume quantificado com sucesso!', 'success');
      goToStep(4, { hasStudent: true, hasSession: true });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao salvar sessão.',
        'error',
      );
    } finally {
      setSavingSession(false);
    }
  };

  const handleOpenDashboard = async (sessionId: string) => {
    setLoadingDashboard(true);
    setActiveSessionId(sessionId);
    goToStep(4, { hasStudent: true, hasSession: true });
    try {
      const detail = await apiClient.getSessionDetail(sessionId);
      setDashboardSession(detail);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao carregar sessão.',
        'error',
      );
    } finally {
      setLoadingDashboard(false);
    }
  };

  const handleConfirmDeleteSession = async () => {
    if (!confirmDeleteSessionId || !selectedStudent) return;
    const idToDelete = confirmDeleteSessionId;
    setConfirmDeleteSessionId(null);
    try {
      await apiClient.deleteSession(idToDelete);
      if (activeSessionId === idToDelete) {
        setActiveSessionId(null);
        setDashboardSession(null);
      }
      await Promise.all([
        loadStudentSessions(selectedStudent.id),
        loadStudents(searchQuery),
      ]);
      showToast('Treino removido do histórico.', 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao remover sessão.',
        'error',
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print">
        {toasts.map((t) => {
          const bg =
            t.type === 'success'
              ? 'bg-emerald-600'
              : t.type === 'error'
                ? 'bg-rose-600'
                : t.type === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-slate-800';
          return (
            <div
              key={t.id}
              className={`pointer-events-auto px-4 py-3 rounded-xl shadow-lg text-xs font-semibold text-white fade-in ${bg}`}
            >
              {t.message}
            </div>
          );
        })}
      </div>

      <StepperHeader onOpenMappings={() => setMappingModalOpen(true)} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {currentStep === 1 && (
          <Step1Students
            students={students}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedStudent={selectedStudent}
            onSelectStudent={setSelectedStudent}
            sessions={sessions}
            loadingSessions={loadingSessions}
            onOpenNewStudent={() => {
              setEditingStudent(null);
              setStudentModalOpen(true);
            }}
            onOpenEditStudent={(s) => {
              setEditingStudent(s);
              setStudentModalOpen(true);
            }}
            onStartNewWorkout={() => goToStep(2)}
            onOpenDashboard={(id) => void handleOpenDashboard(id)}
            onRequestDeleteSession={(id) => setConfirmDeleteSessionId(id)}
          />
        )}

        {currentStep === 2 && (
          <Step2Upload
            workoutDate={workoutDate}
            onWorkoutDateChange={setWorkoutDate}
            cycleRule={cycleRule}
            onCycleRuleChange={setCycleRule}
            ignoreWarmup={ignoreWarmup}
            onIgnoreWarmupChange={setIgnoreWarmup}
            loadingAI={loadingAI}
            aiProvider={aiProvider}
            onAiProviderChange={handleAiProviderChange}
            localStatus={localStatus}
            loadingLocalModels={loadingLocalModels}
            localModels={localModels}
            selectedLocalModel={selectedLocalModel}
            onSelectedLocalModelChange={handleSelectedLocalModelChange}
            onRefreshLocalModels={loadLocalAiState}
            onOpenBenchmark={() => setBenchmarkModalOpen(true)}
            rawStructureText={rawStructureText}
            onRawStructureTextChange={setRawStructureText}
            rawExecutionText={rawExecutionText}
            onRawExecutionTextChange={setRawExecutionText}
            onAnalyzeImages={handleAnalyzeImages}
            onLoadDemo={handleLoadDemo}
            onStartManual={handleStartManual}
          />
        )}

        {currentStep === 3 && (
          <Step3Review
            saving={savingSession}
            onSaveSession={handleSaveSession}
          />
        )}

        {currentStep === 4 && (
          <Step4Dashboard
            session={dashboardSession}
            loading={loadingDashboard}
            onStartNewWorkout={() => goToStep(2)}
            onNotify={showToast}
          />
        )}
      </main>

      <StudentModal
        open={studentModalOpen}
        editingStudent={editingStudent}
        onClose={() => setStudentModalOpen(false)}
        onSubmit={handleSaveStudent}
      />

      <MappingModal
        open={mappingModalOpen}
        mappings={mappings}
        onClose={() => setMappingModalOpen(false)}
        onAdd={async (exerciseKeyword, muscleGroup: MuscleGroup) => {
          await apiClient.upsertMapping({ exerciseKeyword, muscleGroup });
          await loadMappings();
          showToast(`Regra "${exerciseKeyword} → ${muscleGroup}" salva!`, 'success');
        }}
        onUpdate={async (mappingId, muscleGroup) => {
          await apiClient.updateMapping(mappingId, { muscleGroup });
          await loadMappings();
        }}
        onDelete={async (mappingId) => {
          await apiClient.deleteMapping(mappingId);
          await loadMappings();
        }}
      />

      <ConfirmModal
        open={Boolean(confirmDeleteSessionId)}
        title="Excluir Treino"
        message="Tem certeza que deseja remover este treino do histórico do aluno?"
        onCancel={() => setConfirmDeleteSessionId(null)}
        onConfirm={() => void handleConfirmDeleteSession()}
      />

      <LocalModelBenchmarkModal
        open={benchmarkModalOpen}
        models={localModels}
        cycleRule={cycleRule}
        ignoreWarmup={ignoreWarmup}
        hasStagedImages={Boolean(stagedImages[1] || stagedImages[2])}
        hasPastedText={Boolean(rawStructureText.trim() || rawExecutionText.trim())}
        onClose={() => setBenchmarkModalOpen(false)}
        onStartBenchmark={handleStartBenchmark}
        onPollBenchmark={(runId) => apiClient.getBenchmark(runId)}
        onCancelBenchmark={(runId) => apiClient.cancelBenchmark(runId)}
        onSetDefaultModel={handleSetDefaultLocalModel}
        onApplyDraftToReview={handleApplyBenchmarkDraft}
      />
    </div>
  );
}

export function App() {
  return (
    <WorkflowProvider>
      <VoluMetricAppShell />
    </WorkflowProvider>
  );
}

export default App;
