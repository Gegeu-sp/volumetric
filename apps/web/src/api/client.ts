import type {
  AiProviderType,
  AnalyzeTranscriptionInput,
  BenchmarkBreakdown,
  BenchmarkInputMode,
  CreateStudentInput,
  CreateWorkoutSessionInput,
  CycleRule,
  DraftExerciseInput,
  ExerciseCycleEntry,
  ExerciseType,
  ExtractionMode,
  ModelSuitability,
  MuscleGroup,
  PresignUploadInput,
  StartBenchmarkInput,
  UpdateAiProviderPreferenceInput,
  UpdateMappingInput,
  UpdateStudentInput,
  UpsertMappingInput,
  WorkoutCycleDefinition,
  WorkoutMetrics,
} from '@volumetric/shared';

export interface StudentSummary {
  id: string;
  studentCode: string;
  fullName: string;
  notes: string | null;
  sessionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface MuscleMappingRecord {
  id: string;
  exerciseKeyword: string;
  muscleGroup: MuscleGroup;
  defaultIncludeInVolume: boolean;
  createdAt: string;
}

export interface PresignUploadResponse {
  uploadUrl: string;
  objectKey: string;
  method: 'PUT';
  expiresInSeconds: number;
}

export interface DraftExercise extends DraftExerciseInput {
  id?: string;
}

export interface TranscriptionDraftResponse {
  splitLabel: string;
  cycleReference: string;
  fromAI: boolean;
  provider?: AiProviderType;
  model?: string;
  extractionMode?: ExtractionMode;
  durationMs?: number;
  cycles?: WorkoutCycleDefinition[];
  exercises: DraftExercise[];
  rawAiResponse: Record<string, unknown>;
}

export interface LocalAiStatusResponse {
  available: boolean;
  baseUrl: string;
  modelCount: number;
  error: string | null;
}

export interface LocalModelDescriptor {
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

export interface LocalModelsListResponse {
  baseUrl: string;
  models: LocalModelDescriptor[];
}

export interface AiProviderPreference {
  provider: AiProviderType;
  defaultLocalModel: string | null;
  timeoutMs: number;
  updatedAt: string;
}

export interface ModelBenchmarkResult {
  model: string;
  extractionMode: ExtractionMode;
  status: 'pending' | 'running' | 'passed' | 'failed' | 'cancelled';
  durationMs: number | null;
  schemaValid: boolean;
  extractedCount: number;
  score: number | null;
  breakdown: BenchmarkBreakdown | null;
  error: string | null;
  draft: TranscriptionDraftResponse | null;
}

export interface BenchmarkRun {
  runId: string;
  status: 'running' | 'completed' | 'cancelled';
  inputMode: BenchmarkInputMode;
  cycleRule: CycleRule;
  totalModels: number;
  completedModels: number;
  currentModel: string | null;
  startedAt: string;
  finishedAt: string | null;
  results: ModelBenchmarkResult[];
}

export interface WorkoutExerciseRecord extends DraftExerciseInput {
  id: string;
  totalReps: number;
  tonnageKg: number;
}

export interface WorkoutSessionSummary {
  id: string;
  studentId: string;
  workoutDate: string;
  splitLabel: string;
  cycleReference: string | null;
  totalSets: number;
  totalReps: number;
  totalTonnage: number;
  muscleGroupCount: number;
  cycleCount?: number;
  createdAt: string;
}

export interface WorkoutSessionDetail extends WorkoutSessionSummary {
  student: StudentSummary;
  structureImageUrl: string | null;
  executionImageUrl: string | null;
  cycles?: WorkoutCycleDefinition[];
  exercises: WorkoutExerciseRecord[];
  metrics: WorkoutMetrics;
}

export interface ApiErrorPayload {
  statusCode: number;
  code: string;
  message: string;
  details?: string[];
}

export class ApiClientError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: string[],
  ) {
    super(message);
  }
}

const API_BASE = (import.meta.env?.VITE_API_BASE_URL as string | undefined) || '/api/v1';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const err = data as ApiErrorPayload | null;
    throw new ApiClientError(
      err?.statusCode ?? response.status,
      err?.code ?? `HTTP_${response.status}`,
      err?.message ?? 'Erro ao comunicar com o servidor.',
      err?.details,
    );
  }

  return data as T;
}

export const apiClient = {
  listStudents(q = ''): Promise<StudentSummary[]> {
    const query = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return request<StudentSummary[]>(`/students${query}`);
  },
  createStudent(input: CreateStudentInput): Promise<StudentSummary> {
    return request<StudentSummary>('/students', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  updateStudent(studentId: string, input: UpdateStudentInput): Promise<StudentSummary> {
    return request<StudentSummary>(`/students/${studentId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  deleteStudent(studentId: string): Promise<void> {
    return request<void>(`/students/${studentId}`, { method: 'DELETE' });
  },
  listMappings(): Promise<MuscleMappingRecord[]> {
    return request<MuscleMappingRecord[]>('/mappings');
  },
  upsertMapping(
    input: Omit<UpsertMappingInput, 'defaultIncludeInVolume'> & {
      defaultIncludeInVolume?: boolean;
    },
  ): Promise<MuscleMappingRecord> {
    return request<MuscleMappingRecord>('/mappings', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  updateMapping(mappingId: string, input: UpdateMappingInput): Promise<MuscleMappingRecord> {
    return request<MuscleMappingRecord>(`/mappings/${mappingId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  deleteMapping(mappingId: string): Promise<void> {
    return request<void>(`/mappings/${mappingId}`, { method: 'DELETE' });
  },
  presignUpload(input: PresignUploadInput): Promise<PresignUploadResponse> {
    return request<PresignUploadResponse>('/uploads/presign', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async uploadFileToPresignedUrl(uploadUrl: string, file: File): Promise<void> {
    const res = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    });
    if (!res.ok) {
      throw new ApiClientError(res.status, 'UPLOAD_FAILED', 'Falha ao enviar imagem para o armazenamento.');
    }
  },
  analyzeTranscription(input: AnalyzeTranscriptionInput): Promise<TranscriptionDraftResponse> {
    return request<TranscriptionDraftResponse>('/transcriptions/analyze', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  demoTranscription(input: { cycleRule: CycleRule; ignoreWarmup: boolean }): Promise<TranscriptionDraftResponse> {
    return request<TranscriptionDraftResponse>('/transcriptions/demo', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  listStudentSessions(studentId: string): Promise<WorkoutSessionSummary[]> {
    return request<WorkoutSessionSummary[]>(`/students/${studentId}/sessions`);
  },
  createSession(studentId: string, input: CreateWorkoutSessionInput): Promise<WorkoutSessionDetail> {
    return request<WorkoutSessionDetail>(`/students/${studentId}/sessions`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  getSessionDetail(sessionId: string): Promise<WorkoutSessionDetail> {
    return request<WorkoutSessionDetail>(`/sessions/${sessionId}`);
  },
  deleteSession(sessionId: string): Promise<void> {
    return request<void>(`/sessions/${sessionId}`, { method: 'DELETE' });
  },
  getLocalAiStatus(): Promise<LocalAiStatusResponse> {
    return request<LocalAiStatusResponse>('/local-ai/status');
  },
  listLocalModels(): Promise<LocalModelsListResponse> {
    return request<LocalModelsListResponse>('/local-ai/models');
  },
  getAiPreferences(): Promise<AiProviderPreference> {
    return request<AiProviderPreference>('/local-ai/preferences');
  },
  updateAiPreferences(input: UpdateAiProviderPreferenceInput): Promise<AiProviderPreference> {
    return request<AiProviderPreference>('/local-ai/preferences', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  startBenchmark(input: StartBenchmarkInput): Promise<BenchmarkRun> {
    return request<BenchmarkRun>('/local-ai/benchmarks', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  getBenchmark(runId: string): Promise<BenchmarkRun> {
    return request<BenchmarkRun>(`/local-ai/benchmarks/${runId}`);
  },
  cancelBenchmark(runId: string): Promise<BenchmarkRun> {
    return request<BenchmarkRun>(`/local-ai/benchmarks/${runId}/cancel`, {
      method: 'POST',
    });
  },
};

export type {
  AiProviderType,
  BenchmarkInputMode,
  ExerciseCycleEntry,
  ExerciseType,
  ExtractionMode,
  ModelSuitability,
  MuscleGroup,
  StartBenchmarkInput,
  WorkoutCycleDefinition,
};
