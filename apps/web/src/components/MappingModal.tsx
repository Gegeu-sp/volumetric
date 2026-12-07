import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { MUSCLE_GROUPS, type MuscleGroup } from '@volumetric/shared';
import type { MuscleMappingRecord } from '../api/client';

interface MappingModalProps {
  open: boolean;
  mappings: MuscleMappingRecord[];
  onClose: () => void;
  onAdd: (keyword: string, muscleGroup: MuscleGroup) => Promise<void>;
  onUpdate: (mappingId: string, muscleGroup: MuscleGroup) => Promise<void>;
  onDelete: (mappingId: string) => Promise<void>;
}

export function MappingModal({
  open,
  mappings,
  onClose,
  onAdd,
  onUpdate,
  onDelete,
}: MappingModalProps) {
  const [keyword, setKeyword] = useState('');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>('Quadríceps');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyword.trim().toUpperCase();
    if (!cleaned) return;
    setSubmitting(true);
    try {
      await onAdd(cleaned, muscleGroup);
      setKeyword('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl p-6 fade-in max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Tabela de Mapeamento Muscular
            </h3>
            <p className="text-xs text-slate-500">
              Associe palavras-chave de exercícios aos seus respectivos segmentos musculares.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
            aria-label="Fechar modal de mapeamentos"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2 mb-4 p-3 bg-slate-50 border border-slate-200 rounded-xl"
        >
          <input
            type="text"
            required
            maxLength={150}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Palavra-chave (ex: LEG PRESS, REMADA)"
            className="sm:col-span-6 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <select
            value={muscleGroup}
            onChange={(e) => setMuscleGroup(e.target.value as MuscleGroup)}
            className="sm:col-span-4 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {MUSCLE_GROUPS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={submitting}
            className="sm:col-span-2 px-3 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition disabled:opacity-50"
          >
            Adicionar
          </button>
        </form>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
          {mappings.map((rule) => (
            <div
              key={rule.id}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50"
            >
              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-800">
                  {rule.exerciseKeyword}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={rule.muscleGroup}
                  onChange={(e) => onUpdate(rule.id, e.target.value as MuscleGroup)}
                  className="px-2 py-1 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  {MUSCLE_GROUPS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onDelete(rule.id)}
                  className="p-1 text-slate-400 hover:text-rose-600 rounded-lg"
                  title="Excluir regra"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
