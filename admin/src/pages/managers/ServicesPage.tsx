import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { apiFetch } from '../../lib/apiClient';
import { useToast } from '../../context/ToastContext';
import { CrudManagerFrame } from '../../components/managers/CrudManagerFrame';
import { ImageUploader } from '../../components/media/ImageUploader';
import type { ServiceRecord } from '../../types/admin';

type ServiceDraft = Omit<ServiceRecord, '_id'> & { _id?: string };

const EMPTY_SERVICE: ServiceDraft = {
  title: '',
  slug: '',
  icon: 'compass',
  shortDescription: '',
  description: '',
  features: [],
  image: { url: '', publicId: '', alt: '' },
  featured: false,
  isActive: true,
  status: 'published',
  order: 0,
};

export function ServicesPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<ServiceDraft | null>(null);
  const [featuresText, setFeaturesText] = useState('');

  const openEditor = (svc: ServiceDraft) => {
    setEditing(svc);
    setFeaturesText((svc.features || []).join('\n'));
  };

  const saveMutation = useMutation({
    mutationFn: (payload: ServiceDraft) => {
      const cleaned = {
        ...payload,
        slug: payload.slug?.trim() || undefined,
        features: featuresText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      return payload._id
        ? apiFetch(`/api/admin/services/${payload._id}`, {
            method: 'PUT',
            body: JSON.stringify(cleaned),
          })
        : apiFetch('/api/admin/services', {
            method: 'POST',
            body: JSON.stringify(cleaned),
          });
    },
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'services'] });
      notify('Service saved', 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Save failed', 'error'),
  });

  return (
    <>
      <CrudManagerFrame<ServiceRecord>
        endpoint="/api/admin/services"
        entityLabel="Service"
        queryKey="services"
        getTitle={(s) => s.title}
        onCreate={() => openEditor({ ...EMPTY_SERVICE })}
        onEdit={(s) => openEditor({ ...EMPTY_SERVICE, ...s })}
        columns={[
          {
            header: 'Service',
            render: (s) => (
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{s.title}</p>
                <p className="text-[11px] text-slate-500">{s.shortDescription}</p>
              </div>
            ),
          },
          {
            header: 'Features',
            render: (s) => <span className="tabular-nums">{s.features?.length || 0}</span>,
          },
        ]}
      />

      {editing ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 h-full overflow-y-auto p-6 space-y-4 shadow-2xl border-l border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold">{editing._id ? 'Edit Service' : 'Add Service'}</h2>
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
                <label className="block text-xs font-semibold mb-1">Service Title *</label>
                <input
                  required
                  type="text"
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Short Description</label>
                <input
                  type="text"
                  value={editing.shortDescription}
                  onChange={(e) => setEditing({ ...editing, shortDescription: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Full Description</label>
                <textarea
                  rows={3}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Key Features (one per line)</label>
                <textarea
                  rows={3}
                  value={featuresText}
                  onChange={(e) => setFeaturesText(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <ImageUploader
                label="Service Illustration"
                folder="services"
                value={editing.image}
                onChange={(image) => setEditing({ ...editing, image })}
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
                  {saveMutation.isPending ? 'Saving...' : 'Save Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
