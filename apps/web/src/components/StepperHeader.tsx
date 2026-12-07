import { Activity, SlidersHorizontal, User } from 'lucide-react';
import { useWorkflow, type WorkflowStep } from '../state/workflow';

const STEPS: Array<{ num: WorkflowStep; title: string; subtitle: string }> = [
  { num: 1, title: 'Aluno', subtitle: 'Cadastro e histórico' },
  { num: 2, title: 'Imagens', subtitle: 'Upload e OCR IA' },
  { num: 3, title: 'Revisão', subtitle: 'Validar transcrição' },
  { num: 4, title: 'Dashboard', subtitle: 'Volume e métricas' },
];

export function StepperHeader({ onOpenMappings }: { onOpenMappings: () => void }) {
  const { currentStep, selectedStudent, goToStep } = useWorkflow();

  return (
    <>
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div
            className="flex items-center gap-3 cursor-pointer"
            onClick={() => goToStep(1)}
          >
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 leading-tight">
                VoluMetric
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Transcrição por Imagem &amp; Volume de Treino
              </p>
            </div>
          </div>

          {selectedStudent && (
            <div
              data-testid="active-student-pill"
              className="hidden md:flex items-center gap-2 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-full text-xs font-medium text-slate-700"
            >
              <User className="w-3.5 h-3.5 text-indigo-600" />
              <span>
                {selectedStudent.fullName} (#{selectedStudent.studentCode})
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenMappings}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition"
            >
              <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
              <span className="hidden sm:inline">Mapeamento Muscular</span>
              <span className="sm:hidden">Músculos</span>
            </button>
          </div>
        </div>
      </header>

      <div className="bg-white border-b border-slate-200 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <nav aria-label="Etapas" className="grid grid-cols-4 gap-2 sm:gap-4">
            {STEPS.map((s) => {
              const isActive = currentStep === s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => goToStep(s.num)}
                  className={`flex items-center gap-2.5 p-2 sm:px-3 sm:py-2 rounded-xl border text-left transition ${
                    isActive
                      ? 'border-indigo-200 bg-indigo-50/70 text-indigo-900'
                      : 'border-transparent hover:bg-slate-50 text-slate-600'
                  }`}
                >
                  <span
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                      isActive
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {s.num}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{s.title}</p>
                    <p className="text-[11px] text-slate-500 truncate hidden md:block">
                      {s.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </>
  );
}
