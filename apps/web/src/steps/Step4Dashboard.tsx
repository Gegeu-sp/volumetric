import { useState } from 'react';
import {
  MUSCLE_COLORS,
  buildDashboardSummaryText,
  formatDatePtBr,
  formatNumberPtBr,
} from '@volumetric/shared';
import {
  Copy,
  Dumbbell,
  Layers,
  Plus,
  Printer,
  Repeat,
  Target,
} from 'lucide-react';
import type { WorkoutSessionDetail } from '../api/client';
import {
  MuscleVolumeChart,
  type ChartMetric,
} from '../components/MuscleVolumeChart';

interface Step4DashboardProps {
  session: WorkoutSessionDetail | null;
  loading: boolean;
  onStartNewWorkout: () => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function Step4Dashboard({
  session,
  loading,
  onStartNewWorkout,
  onNotify,
}: Step4DashboardProps) {
  const [chartMetric, setChartMetric] = useState<ChartMetric>('sets');

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-10 text-center text-sm text-slate-500">
        Carregando Dashboard de Volume...
      </div>
    );
  }

  if (!session) return null;

  const { student, metrics, exercises } = session;

  const copySummary = async () => {
    const summaryText = buildDashboardSummaryText({
      studentName: student.fullName,
      studentCode: student.studentCode,
      splitLabel: session.splitLabel,
      workoutDate: session.workoutDate,
      cycleReference: session.cycleReference,
      metrics,
    });

    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(summaryText);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = summaryText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    onNotify('Resumo de volume copiado para a área de transferência!', 'success');
  };

  return (
    <section className="fade-in">
      <div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 text-xs font-bold bg-indigo-100 text-indigo-700 rounded-lg">
                Código #{student.studentCode}
              </span>
              <span className="px-2.5 py-0.5 text-xs font-semibold bg-slate-100 text-slate-700 rounded-lg">
                {session.splitLabel}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                {formatDatePtBr(session.workoutDate)}
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">
              {student.fullName}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {session.cycleReference
                ? `Referência: ${session.cycleReference}`
                : 'Volume quantificado a partir da ficha revisada.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={copySummary}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition"
            >
              <Copy className="w-4 h-4" /> Copiar Resumo
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition"
            >
              <Printer className="w-4 h-4" /> Imprimir / PDF
            </button>
            <button
              type="button"
              onClick={onStartNewWorkout}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition"
            >
              <Plus className="w-4 h-4" /> Novo Treino
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500">Total de Séries</span>
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <p data-testid="kpi-total-sets" className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {metrics.totalSets}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">séries válidas na sessão</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500">Repetições Totais</span>
              <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <Repeat className="w-4 h-4" />
              </div>
            </div>
            <p data-testid="kpi-total-reps" className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {formatNumberPtBr(metrics.totalReps)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">soma de séries × reps</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500">Tonelagem Total</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Dumbbell className="w-4 h-4" />
              </div>
            </div>
            <p data-testid="kpi-total-tonnage" className="text-2xl sm:text-3xl font-extrabold text-emerald-600">
              {formatNumberPtBr(metrics.totalTonnage)} kg
            </p>
            <p className="text-[11px] text-slate-400 mt-1">séries × reps × carga</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500">Grupamentos Ativos</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Target className="w-4 h-4" />
              </div>
            </div>
            <p data-testid="kpi-muscle-count" className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {metrics.muscleGroups.length}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {metrics.countedExercises} exercício(s) contabilizado(s)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Volume por Segmento Muscular
                </h3>
                <p className="text-xs text-slate-500">
                  Distribuição comparativa dos grupos trabalhados
                </p>
              </div>
              <div className="inline-flex bg-slate-100 p-1 rounded-xl no-print self-start">
                {(
                  [
                    { id: 'sets', label: 'Séries' },
                    { id: 'reps', label: 'Reps' },
                    { id: 'tonnage', label: 'Tonelagem' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setChartMetric(item.id)}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                      chartMetric === item.id
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <MuscleVolumeChart
              muscleGroups={metrics.muscleGroups}
              metric={chartMetric}
            />
          </div>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Resumo por Segmento
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Totais agrupados e participação percentual
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="pb-2">Segmento</th>
                    <th className="pb-2 text-center">Séries</th>
                    <th className="pb-2 text-center">Reps</th>
                    <th className="pb-2 text-right">Tonelagem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {metrics.muscleGroups.map((mg) => {
                    const color = MUSCLE_COLORS[mg.muscleGroup] || '#4f46e5';
                    return (
                      <tr key={mg.muscleGroup}>
                        <td className="py-2.5 pr-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ background: color }}
                            />
                            <div>
                              <p className="font-semibold text-slate-800">
                                {mg.muscleGroup}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {mg.percentageOfSets}% das séries • {mg.exercises} exerc.
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 text-center font-bold text-slate-900">
                          {mg.sets}
                        </td>
                        <td className="py-2.5 text-center font-medium text-slate-700">
                          {formatNumberPtBr(mg.reps)}
                        </td>
                        <td
                          className={`py-2.5 text-right font-semibold ${
                            mg.tonnage > 0 ? 'text-emerald-600' : 'text-slate-400'
                          }`}
                        >
                          {mg.tonnage > 0 ? `${formatNumberPtBr(mg.tonnage)} kg` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Detalhamento por Exercício
              </h3>
              <p className="text-xs text-slate-500">
                Cálculo individual de séries, repetições totais e volume de carga
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-3">Exercício</th>
                  <th className="py-3 px-3">Segmento</th>
                  <th className="py-3 px-3 text-center">Séries</th>
                  <th className="py-3 px-3 text-center">Reps / Série</th>
                  <th className="py-3 px-3 text-center">Total Reps</th>
                  <th className="py-3 px-3 text-center">Carga (kg)</th>
                  <th className="py-3 px-3 text-right">Tonelagem (kg)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {exercises.map((ex) => {
                  const color = MUSCLE_COLORS[ex.muscleGroup] || '#64748b';
                  return (
                    <tr
                      key={ex.id}
                      className={ex.includeInVolume ? '' : 'opacity-45 bg-slate-50'}
                    >
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900">
                          {ex.exerciseName}{' '}
                          {!ex.includeInVolume && (
                            <span className="ml-1 text-[10px] px-1.5 py-0.5 bg-slate-200 text-slate-600 rounded">
                              Fora do volume
                            </span>
                          )}
                        </p>
                        {ex.equipment && (
                          <p className="text-xs text-slate-400">{ex.equipment}</p>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ background: color }}
                          />
                          {ex.muscleGroup}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-slate-800">
                        {ex.sets}
                      </td>
                      <td className="py-3 px-3 text-center text-slate-600">
                        {ex.repsPerSet}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-indigo-700">
                        {formatNumberPtBr(ex.totalReps)}
                      </td>
                      <td className="py-3 px-3 text-center text-slate-600">
                        {ex.loadKg && ex.loadKg > 0 ? `${ex.loadKg} kg` : '—'}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-bold ${
                          ex.tonnageKg > 0 ? 'text-emerald-600' : 'text-slate-400'
                        }`}
                      >
                        {ex.tonnageKg > 0
                          ? `${formatNumberPtBr(ex.tonnageKg)} kg`
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
