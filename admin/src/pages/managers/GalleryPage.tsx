import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../../lib/apiClient';
import { useToast } from '../../context/ToastContext';
import { CrudManagerFrame } from '../../components/managers/CrudManagerFrame';
import { ImageUploader } from '../../components/media/ImageUploader';
import type { GalleryRecord } from '../../types/admin';

type GalleryDraft = Omit<GalleryRecord, '_id'> & { _id?: string };

const EMPTY_GALLERY: GalleryDraft = {
  title: '',
  category: 'umrah',
  caption: '',
  image: { url: '', publicId: '', alt: '' },
  featured: false,
  isActive: true,
  status: 'published',
  order: 0,
};

export function GalleryPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<GalleryDraft | null>(null);

  const saveMutation = useMutation({
    mutationFn: (payload: GalleryDraft) =>
      payload._id
        ? apiFetch(`/api/admin/gallery/${payload._id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : apiFetch('/api/admin/gallery', {
            method: 'POST',
            body: JSON.stringify(payload),
          }),
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'gallery'] });
      notify('Gallery item saved', 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Save failed', 'error'),
  });

  return (
    <>
      <CrudManagerFrame<GalleryRecord>
        endpoint="/api/admin/gallery"
        entityLabel="Gallery Item"
        queryKey="gallery"
        filterParamName="category"
        filterOptions={[
          { value: 'umrah', label: 'Umrah' },
          { value: 'hajj', label: 'Hajj' },
          { value: 'ziyarat', label: 'Ziyarat' },
          { value: 'hotels', label: 'Hotels' },
          { value: 'events', label: 'Events' },
        ]}
        getTitle={(g) => g.title}
        onCreate={() => setEditing({ ...EMPTY_GALLERY })}
        onEdit={(g) => setEditing({ ...EMPTY_GALLERY, ...g })}
        columns={[
          {
            header: 'Photo',
            render: (g) => (
              <div className="flex items-center gap-3">
                <div className="w-12 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0">
                  {g.image?.url ? (
                    <img
                      src={resolveMediaUrl(g.image.url)}
                      alt={g.image.alt || g.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{g.title}</p>
                  <p className="text-[11px] text-slate-500">{g.caption}</p>
                </div>
              </div>
            ),
          },
          { header: 'Category', render: (g) => <span className="uppercase">{g.category}</span> },
        ]}
      />

      {editing ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 h-full overflow-y-auto p-6 space-y-4 shadow-2xl border-l border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold">
                {editing._id ? 'Edit Gallery Photo' : 'New Gallery Photo'}
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="p-1.5">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!editing.image.url) {
                  notify('Please upload or select an image first', 'error');
                  return;
                }
                saveMutation.mutate(editing);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold mb-1">Title *</label>
                <input
                  required
                  type="text"
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <select
                  value={editing.category}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      category: e.target.value as GalleryRecord['category'],
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="umrah">Umrah</option>
                  <option value="hajj">Hajj</option>
                  <option value="ziyarat">Ziyarat</option>
                  <option value="hotels">Hotels</option>
                  <option value="events">Events</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Caption</label>
                <textarea
                  rows={2}
                  value={editing.caption}
                  onChange={(e) => setEditing({ ...editing, caption: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <ImageUploader
                label="Gallery Image *"
                folder="gallery"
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
                  {saveMutation.isPending ? 'Saving...' : 'Save Photo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
