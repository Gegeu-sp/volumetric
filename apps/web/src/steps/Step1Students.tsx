import {
  BarChart3,
  Camera,
  ChevronRight,
  ClipboardList,
  Pencil,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatDatePtBr, formatNumberPtBr } from '@volumetric/shared';
import type { StudentSummary, WorkoutSessionSummary } from '../api/client';

interface Step1StudentsProps {
  students: StudentSummary[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedStudent: StudentSummary | null;
  onSelectStudent: (student: StudentSummary) => void;
  sessions: WorkoutSessionSummary[];
  loadingSessions: boolean;
  onOpenNewStudent: () => void;
  onOpenEditStudent: (student: StudentSummary) => void;
  onStartNewWorkout: () => void;
  onOpenDashboard: (sessionId: string) => void;
  onRequestDeleteSession: (sessionId: string) => void;
}

export function Step1Students({
  students,
  searchQuery,
  onSearchChange,
  selectedStudent,
  onSelectStudent,
  sessions,
  loadingSessions,
  onOpenNewStudent,
  onOpenEditStudent,
  onStartNewWorkout,
  onOpenDashboard,
  onRequestDeleteSession,
}: Step1StudentsProps) {
  return (
    <section className="fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Alunos Cadastrados</h2>
                <p className="text-xs text-slate-500">
                  Selecione um aluno para gerenciar treinos
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenNewStudent}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm transition"
              >
                <UserPlus className="w-4 h-4" />
                Novo Aluno
              </button>
            </div>

            <div className="relative mb-4">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Buscar por nome ou código (ex: 14098)..."
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition"
              />
            </div>

            <div className="flex flex-col gap-2 max-h-[460px] overflow-y-auto pr-1">
              {students.length === 0 ? (
                <div className="text-center py-8 text-slate-400">
                  <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-xs font-medium">Nenhum aluno encontrado.</p>
                </div>
              ) : (
                students.map((s) => {
                  const isSelected = s.id === selectedStudent?.id;
                  return (
                    <div
                      key={s.id}
                      onClick={() => onSelectStudent(s)}
                      className={`p-3.5 rounded-xl border cursor-pointer transition flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'border-indigo-500 bg-indigo-50/60 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                              isSelected
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            #{s.studentCode}
                          </span>
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {s.fullName}
                          </p>
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-1">
                          {s.sessionCount} treino(s) registrado(s)
                        </p>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? 'text-indigo-600' : 'text-slate-300'
                        }`}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 min-h-[360px]">
            {!selectedStudent ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-14 text-slate-400">
                <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
                  <UserCheck className="w-7 h-7 text-slate-400" />
                </div>
                <p className="text-sm font-semibold text-slate-600">
                  Selecione um aluno à esquerda
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-xs">
                  Ou clique em &quot;Novo Aluno&quot; para cadastrar e iniciar o controle de volume.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 mb-5 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2.5 py-0.5 text-xs font-bold bg-indigo-100 text-indigo-700 rounded-lg">
                        Código #{selectedStudent.studentCode}
                      </span>
                    </div>
                    <h2 className="text-xl font-extrabold text-slate-900">
                      {selectedStudent.fullName}
                    </h2>
                    {selectedStudent.notes && (
                      <p className="text-xs text-slate-500 mt-1">{selectedStudent.notes}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenEditStudent(selectedStudent)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Editar
                    </button>
                    <button
                      type="button"
                      onClick={onStartNewWorkout}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition"
                    >
                      <Camera className="w-3.5 h-3.5" /> Novo Treino
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-slate-800">
                      Histórico de Treinos Registrados
                    </h3>
                    <span className="text-xs text-slate-500">
                      {sessions.length} registro(s)
                    </span>
                  </div>

                  {loadingSessions ? (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      Carregando histórico...
                    </p>
                  ) : sessions.length === 0 ? (
                    <div className="border border-dashed border-slate-200 rounded-2xl p-8 text-center bg-slate-50/60">
                      <ClipboardList className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-slate-600">
                        Nenhum treino quantificado ainda
                      </p>
                      <p className="text-xs text-slate-400 mt-1 mb-4">
                        Envie as imagens do treino para calcular séries, repetições e tonelagem.
                      </p>
                      <button
                        type="button"
                        onClick={onStartNewWorkout}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm transition"
                      >
                        <Upload className="w-4 h-4" /> Iniciar Transcrição de Treino
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {sessions.map((w) => (
                        <div
                          key={w.id}
                          className="p-4 rounded-2xl border border-slate-200 hover:border-indigo-300 bg-white transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                                {formatDatePtBr(w.workoutDate)}
                              </span>
                              <span className="text-sm font-bold text-slate-900">
                                {w.splitLabel || 'Treino'}
                              </span>
                              {w.cycleReference && (
                                <span className="text-xs text-slate-500">
                                  • {w.cycleReference}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-1.5">
                              <span>
                                <strong>{w.totalSets}</strong> séries
                              </span>
                              <span>
                                <strong>{w.totalReps}</strong> reps
                              </span>
                              <span className="text-emerald-700 font-semibold">
                                {formatNumberPtBr(w.totalTonnage)} kg
                              </span>
                              <span className="text-slate-400">
                                {w.muscleGroupCount} grupamentos
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onOpenDashboard(w.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition"
                            >
                              <BarChart3 className="w-3.5 h-3.5" /> Ver Dashboard
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteSession(w.id)}
                              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition"
                              title="Excluir treino"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
