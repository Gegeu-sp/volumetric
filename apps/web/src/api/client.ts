import type {
  AnalyzeTranscriptionInput,
  CreateStudentInput,
  CreateWorkoutSessionInput,
  CycleRule,
  DraftExerciseInput,
  ExerciseType,
  MuscleGroup,
  PresignUploadInput,
  UpdateMappingInput,
  UpdateStudentInput,
  UpsertMappingInput,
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
  exercises: DraftExercise[];
  rawAiResponse: Record<string, unknown>;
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
  createdAt: string;
}

export interface WorkoutSessionDetail extends WorkoutSessionSummary {
  student: StudentSummary;
  structureImageUrl: string | null;
  executionImageUrl: string | null;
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
};

export type { ExerciseType, MuscleGroup };
