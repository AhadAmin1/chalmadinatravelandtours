import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { apiFetch } from '../../lib/apiClient';
import { useToast } from '../../context/ToastContext';
import { CrudManagerFrame } from '../../components/managers/CrudManagerFrame';
import type { FaqRecord } from '../../types/admin';

type FaqDraft = Omit<FaqRecord, '_id'> & { _id?: string };

const EMPTY_FAQ: FaqDraft = {
  question: '',
  answer: '',
  category: 'general',
  isActive: true,
  status: 'published',
  order: 0,
};

export function FaqsPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<FaqDraft | null>(null);

  const saveMutation = useMutation({
    mutationFn: (payload: FaqDraft) =>
      payload._id
        ? apiFetch(`/api/admin/faqs/${payload._id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : apiFetch('/api/admin/faqs', {
            method: 'POST',
            body: JSON.stringify(payload),
          }),
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'faqs'] });
      notify('FAQ saved', 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Save failed', 'error'),
  });

  return (
    <>
      <CrudManagerFrame<FaqRecord>
        endpoint="/api/admin/faqs"
        entityLabel="FAQ"
        queryKey="faqs"
        filterParamName="category"
        filterOptions={[
          { value: 'umrah', label: 'Umrah' },
          { value: 'hajj', label: 'Hajj' },
          { value: 'ziyarat', label: 'Ziyarat' },
          { value: 'visa', label: 'Visa' },
          { value: 'flights', label: 'Flights' },
          { value: 'general', label: 'General' },
        ]}
        getTitle={(f) => f.question}
        onCreate={() => setEditing({ ...EMPTY_FAQ })}
        onEdit={(f) => setEditing({ ...EMPTY_FAQ, ...f })}
        columns={[
          {
            header: 'Question',
            render: (f) => (
              <p className="font-semibold text-slate-900 dark:text-slate-100 max-w-md">
                {f.question}
              </p>
            ),
          },
          { header: 'Category', render: (f) => <span className="uppercase">{f.category}</span> },
        ]}
      />

      {editing ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 h-full overflow-y-auto p-6 space-y-4 shadow-2xl border-l border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold">{editing._id ? 'Edit FAQ' : 'Add FAQ'}</h2>
              <button type="button" onClick={() => setEditing(null)} className="p-1.5">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMutation.mutate(editing);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <select
                  value={editing.category}
                  onChange={(e) =>
                    setEditing({ ...editing, category: e.target.value as FaqRecord['category'] })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="umrah">Umrah</option>
                  <option value="hajj">Hajj</option>
                  <option value="ziyarat">Ziyarat</option>
                  <option value="visa">Visa</option>
                  <option value="flights">Flights</option>
                  <option value="general">General</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Question *</label>
                <input
                  required
                  type="text"
                  value={editing.question}
                  onChange={(e) => setEditing({ ...editing, question: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Answer *</label>
                <textarea
                  required
                  rows={5}
                  value={editing.answer}
                  onChange={(e) => setEditing({ ...editing, answer: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="px-5 py-2 rounded-lg bg-[#0F5132] text-white text-xs font-semibold"
                >
                  {saveMutation.isPending ? 'Saving...' : 'Save FAQ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
