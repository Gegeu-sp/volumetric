import { useState } from 'react';
import {
  EXERCISE_TYPES,
  MUSCLE_GROUPS,
  calculateExerciseLineVolume,
  calculateWorkoutMetrics,
  formatNumberPtBr,
  type ExerciseType,
  type MuscleGroup,
} from '@volumetric/shared';
import { CheckCircle2, Eye, Plus, X } from 'lucide-react';
import type { DraftExercise } from '../api/client';
import { useWorkflow } from '../state/workflow';

interface Step3ReviewProps {
  saving: boolean;
  onSaveSession: (learnMappings: boolean) => Promise<void>;
}

export function Step3Review({ saving, onSaveSession }: Step3ReviewProps) {
  const { draftWorkout, setDraftWorkout, stagedImages, goToStep, showToast } = useWorkflow();
  const [showImages, setShowImages] = useState(false);
  const [learnMappings, setLearnMappings] = useState(true);

  const hasImages = Boolean(stagedImages[1]?.previewUrl || stagedImages[2]?.previewUrl);
  const metrics = calculateWorkoutMetrics(draftWorkout.exercises);

  const updateExercise = (
    idx: number,
    patch: Partial<DraftExercise>,
  ) => {
    setDraftWorkout((prev) => {
      const next = [...prev.exercises];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, exercises: next };
    });
  };

  const addRow = () => {
    setDraftWorkout((prev) => ({
      ...prev,
      exercises: [
        ...prev.exercises,
        {
          id: `new-${Date.now()}-${prev.exercises.length}`,
          sequenceOrder: prev.exercises.length + 1,
          exerciseName: '',
          equipment: '',
          exerciseType: 'Principal',
          muscleGroup: 'Quadríceps',
          includeInVolume: true,
          sets: 3,
          repsPerSet: 12,
          loadKg: null,
          notes: null,
        },
      ],
    }));
  };

  const removeRow = (idx: number) => {
    setDraftWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises
        .filter((_, i) => i !== idx)
        .map((ex, i) => ({ ...ex, sequenceOrder: i + 1 })),
    }));
  };

  const handleSave = async () => {
    const valid = draftWorkout.exercises.filter((ex) => ex.exerciseName.trim() !== '');
    if (valid.length === 0) {
      showToast('Adicione pelo menos um exercício com nome antes de salvar.', 'warning');
      return;
    }
    await onSaveSession(learnMappings);
  };

  return (
    <section className="fade-in">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide bg-amber-100 text-amber-800 rounded-lg">
                Revisão Obrigatória
              </span>
              {draftWorkout.fromAI && (
                <span className="px-2.5 py-0.5 text-[11px] font-semibold bg-indigo-50 text-indigo-700 rounded-lg">
                  Extraído por IA
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Revisar e Validar Transcrição
            </h2>
            <p className="text-xs text-slate-500">
              Corrija qualquer erro de leitura, ajuste cargas ou reclassifique o segmento muscular antes de salvar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasImages && (
              <button
                type="button"
                onClick={() => setShowImages((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
              >
                <Eye className="w-4 h-4" /> Ver Imagens Enviadas
              </button>
            )}
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition"
            >
              <Plus className="w-4 h-4" /> Adicionar Exercício
            </button>
          </div>
        </div>

        {showImages && hasImages && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5 p-4 bg-slate-50 border border-slate-200 rounded-2xl">
            <div>
              <p className="text-xs font-semibold text-slate-600 mb-1.5">
                Imagem 1 — Estrutura
              </p>
              {stagedImages[1]?.previewUrl ? (
                <img
                  src={stagedImages[1].previewUrl}
                  alt="Estrutura"
                  className="max-h-64 w-full object-contain bg-white rounded-xl border border-slate-200"
                />
              ) : (
                <p className="text-xs text-slate-400">Não enviada</p>
              )}
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-600 mb-1.5">
                Imagem 2 — Execução
              </p>
              {stagedImages[2]?.previewUrl ? (
                <img
                  src={stagedImages[2].previewUrl}
                  alt="Execução"
                  className="max-h-64 w-full object-contain bg-white rounded-xl border border-slate-200"
                />
              ) : (
                <p className="text-xs text-slate-400">Não enviada</p>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Data da Sessão
            </label>
            <input
              type="date"
              value={draftWorkout.workoutDate}
              onChange={(e) =>
                setDraftWorkout((prev) => ({ ...prev, workoutDate: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Parcela / Nome do Treino
            </label>
            <input
              type="text"
              value={draftWorkout.splitLabel}
              onChange={(e) =>
                setDraftWorkout((prev) => ({ ...prev, splitLabel: e.target.value }))
              }
              placeholder="Ex: Parcela C, Treino A"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Ciclo / Observação
            </label>
            <input
              type="text"
              value={draftWorkout.cycleReference}
              onChange={(e) =>
                setDraftWorkout((prev) => ({ ...prev, cycleReference: e.target.value }))
              }
              placeholder="Ex: Ciclo 5 (3x12)"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
            <p className="text-[11px] font-medium text-slate-500">Séries Contabilizadas</p>
            <p data-testid="review-preview-sets" className="text-lg font-extrabold text-slate-900">
              {metrics.totalSets}
            </p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
            <p className="text-[11px] font-medium text-slate-500">Repetições Totais</p>
            <p data-testid="review-preview-reps" className="text-lg font-extrabold text-indigo-600">
              {formatNumberPtBr(metrics.totalReps)}
            </p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
            <p className="text-[11px] font-medium text-slate-500">Tonelagem Estimada</p>
            <p data-testid="review-preview-tonnage" className="text-lg font-extrabold text-emerald-600">
              {formatNumberPtBr(metrics.totalTonnage)} kg
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-2xl mb-6">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="p-3 w-12 text-center" title="Incluir no cálculo de volume">
                  Vol.
                </th>
                <th className="p-3">Exercício / Equipamento</th>
                <th className="p-3 w-32">Tipo</th>
                <th className="p-3 w-44">Segmento Muscular</th>
                <th className="p-3 w-20 text-center">Séries</th>
                <th className="p-3 w-20 text-center">Reps</th>
                <th className="p-3 w-24 text-center">Carga (kg)</th>
                <th className="p-3 w-28 text-right">Volume Linha</th>
                <th className="p-3 w-12 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {draftWorkout.exercises.map((ex, idx) => {
                const line = calculateExerciseLineVolume(ex.sets, ex.repsPerSet, ex.loadKg);
                return (
                  <tr
                    key={ex.id ?? `${idx}-${ex.sequenceOrder}`}
                    className={`${ex.includeInVolume ? '' : 'opacity-50 bg-slate-50/70'} transition`}
                  >
                    <td className="p-2.5 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Incluir exercício ${idx + 1} no volume`}
                        checked={ex.includeInVolume}
                        onChange={(e) =>
                          updateExercise(idx, { includeInVolume: e.target.checked })
                        }
                        className="w-4 h-4 text-indigo-600 rounded border-slate-300 cursor-pointer"
                      />
                    </td>
                    <td className="p-2.5">
                      <input
                        type="text"
                        value={ex.exerciseName}
                        onChange={(e) =>
                          updateExercise(idx, { exerciseName: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        placeholder="Nome do exercício"
                      />
                      <input
                        type="text"
                        value={ex.equipment ?? ''}
                        onChange={(e) =>
                          updateExercise(idx, { equipment: e.target.value })
                        }
                        className="w-full mt-1 px-2.5 py-1 text-[11px] text-slate-500 bg-slate-50 border border-transparent focus:border-slate-200 rounded-lg focus:outline-none"
                        placeholder="Equipamento (opcional)"
                      />
                    </td>
                    <td className="p-2.5">
                      <select
                        value={ex.exerciseType}
                        onChange={(e) =>
                          updateExercise(idx, {
                            exerciseType: e.target.value as ExerciseType,
                          })
                        }
                        className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {EXERCISE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5">
                      <select
                        value={ex.muscleGroup}
                        onChange={(e) =>
                          updateExercise(idx, {
                            muscleGroup: e.target.value as MuscleGroup,
                          })
                        }
                        className="w-full px-2 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {MUSCLE_GROUPS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        aria-label={`Séries exercício ${idx + 1}`}
                        min={0}
                        value={ex.sets}
                        onChange={(e) =>
                          updateExercise(idx, {
                            sets: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-2 py-1.5 text-xs text-center font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        aria-label={`Repetições exercício ${idx + 1}`}
                        min={0}
                        value={ex.repsPerSet}
                        onChange={(e) =>
                          updateExercise(idx, {
                            repsPerSet: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-2 py-1.5 text-xs text-center font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        aria-label={`Carga exercício ${idx + 1}`}
                        min={0}
                        step={0.5}
                        value={ex.loadKg ?? ''}
                        placeholder="—"
                        onChange={(e) =>
                          updateExercise(idx, {
                            loadKg:
                              e.target.value === ''
                                ? null
                                : Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-2 py-1.5 text-xs text-center font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="p-2.5 text-right whitespace-nowrap">
                      <p className="text-xs font-bold text-slate-800">
                        {line.totalReps} reps
                      </p>
                      <p
                        className={`text-[11px] font-semibold ${
                          line.tonnageKg > 0 ? 'text-emerald-600' : 'text-slate-400'
                        }`}
                      >
                        {line.tonnageKg > 0
                          ? `${formatNumberPtBr(line.tonnageKg)} kg`
                          : 'Sem carga'}
                      </p>
                    </td>
                    <td className="p-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => removeRow(idx)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        title="Remover"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => goToStep(2)}
            className="w-full sm:w-auto px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition"
          >
            ← Voltar para Upload
          </button>
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={learnMappings}
                onChange={(e) => setLearnMappings(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded border-slate-300"
              />
              Aprender ajustes de segmento muscular no dicionário
            </label>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl shadow-sm transition disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Salvar e Ver Dashboard de Volume'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
