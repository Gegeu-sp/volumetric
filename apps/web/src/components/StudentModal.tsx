import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { StudentSummary } from '../api/client';

interface StudentModalProps {
  open: boolean;
  editingStudent: StudentSummary | null;
  onClose: () => void;
  onSubmit: (payload: {
    studentCode: string;
    fullName: string;
    notes: string | null;
  }) => Promise<void>;
}

export function StudentModal({
  open,
  editingStudent,
  onClose,
  onSubmit,
}: StudentModalProps) {
  const [fullName, setFullName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setFullName(editingStudent?.fullName ?? '');
      setStudentCode(editingStudent?.studentCode ?? '');
      setNotes(editingStudent?.notes ?? '');
    }
  }, [open, editingStudent]);

  if (!open) return null;

  const generateRandomCode = () => {
    setStudentCode(String(Math.floor(10000 + Math.random() * 89999)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({
        fullName: fullName.trim().toUpperCase(),
        studentCode: studentCode.trim(),
        notes: notes.trim() ? notes.trim() : null,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-6 fade-in">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900">
            {editingStudent ? 'Editar Aluno' : 'Cadastrar Novo Aluno'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
            aria-label="Fechar modal de aluno"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nome Completo *
            </label>
            <input
              type="text"
              required
              maxLength={180}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ex: SUELI MENEZES PAIE"
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Código Identificador Único *
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                maxLength={50}
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                placeholder="Ex: 14098"
                className="flex-1 px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={generateRandomCode}
                className="px-3 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition"
              >
                Gerar
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Objetivo / Observação (Opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Condicionamento Físico / Hipertrofia"
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 mt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition disabled:opacity-50"
            >
              {submitting ? 'Salvando...' : 'Salvar Aluno'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
