import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Star, X } from 'lucide-react';
import { apiFetch } from '../../lib/apiClient';
import { useToast } from '../../context/ToastContext';
import { CrudManagerFrame } from '../../components/managers/CrudManagerFrame';
import { ImageUploader } from '../../components/media/ImageUploader';
import type { TestimonialRecord } from '../../types/admin';

type TestimonialDraft = Omit<TestimonialRecord, '_id'> & { _id?: string };

const EMPTY_TESTIMONIAL: TestimonialDraft = {
  pilgrimName: '',
  location: '',
  packageTitle: '',
  rating: 5,
  quote: '',
  travelMonth: '',
  avatar: { url: '', publicId: '', alt: '' },
  featured: false,
  isActive: true,
  status: 'published',
  order: 0,
};

export function TestimonialsPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<TestimonialDraft | null>(null);

  const saveMutation = useMutation({
    mutationFn: (payload: TestimonialDraft) =>
      payload._id
        ? apiFetch(`/api/admin/testimonials/${payload._id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : apiFetch('/api/admin/testimonials', {
            method: 'POST',
            body: JSON.stringify(payload),
          }),
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'testimonials'] });
      notify('Testimonial saved', 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Save failed', 'error'),
  });

  return (
    <>
      <CrudManagerFrame<TestimonialRecord>
        endpoint="/api/admin/testimonials"
        entityLabel="Testimonial"
        queryKey="testimonials"
        getTitle={(t) => t.pilgrimName}
        onCreate={() => setEditing({ ...EMPTY_TESTIMONIAL })}
        onEdit={(t) => setEditing({ ...EMPTY_TESTIMONIAL, ...t })}
        columns={[
          {
            header: 'Pilgrim',
            render: (t) => (
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{t.pilgrimName}</p>
                <p className="text-[11px] text-slate-500">
                  {t.location} {t.packageTitle ? `· ${t.packageTitle}` : ''}
                </p>
              </div>
            ),
          },
          {
            header: 'Rating',
            render: (t) => (
              <span className="inline-flex items-center gap-0.5 text-[#C9A227]">
                <Star className="w-3.5 h-3.5 fill-current" />
                <span className="tabular-nums font-semibold text-slate-800 dark:text-slate-200 ml-1">
                  {t.rating}/5
                </span>
              </span>
            ),
          },
          {
            header: 'Quote',
            render: (t) => <span className="line-clamp-1 max-w-xs text-slate-600 dark:text-slate-300">{t.quote}</span>,
          },
        ]}
      />

      {editing ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 h-full overflow-y-auto p-6 space-y-4 shadow-2xl border-l border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold">
                {editing._id ? 'Edit Testimonial' : 'Add Testimonial'}
              </h2>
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Pilgrim Name *</label>
                  <input
                    required
                    type="text"
                    value={editing.pilgrimName}
                    onChange={(e) => setEditing({ ...editing, pilgrimName: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">City / Country</label>
                  <input
                    type="text"
                    value={editing.location}
                    onChange={(e) => setEditing({ ...editing, location: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold mb-1">Package Taken</label>
                  <input
                    type="text"
                    value={editing.packageTitle}
                    onChange={(e) => setEditing({ ...editing, packageTitle: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Rating</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={editing.rating}
                    onChange={(e) => setEditing({ ...editing, rating: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Quote *</label>
                <textarea
                  required
                  rows={4}
                  value={editing.quote}
                  onChange={(e) => setEditing({ ...editing, quote: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <ImageUploader
                label="Pilgrim Avatar (Optional)"
                folder="testimonials"
                value={editing.avatar}
                onChange={(avatar) => setEditing({ ...editing, avatar })}
              />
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
                  {saveMutation.isPending ? 'Saving...' : 'Save Testimonial'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
