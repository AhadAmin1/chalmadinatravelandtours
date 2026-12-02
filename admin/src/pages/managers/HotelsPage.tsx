import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../../lib/apiClient';
import { useToast } from '../../context/ToastContext';
import { CrudManagerFrame } from '../../components/managers/CrudManagerFrame';
import { ImageUploader } from '../../components/media/ImageUploader';
import type { HotelCity, HotelRecord } from '../../types/admin';

type HotelDraft = Omit<HotelRecord, '_id'> & { _id?: string };

const EMPTY_HOTEL: HotelDraft = {
  name: '',
  slug: '',
  city: 'Makkah',
  starRating: 5,
  distanceFromHaram: '150m from Haram Piazza',
  description: '',
  amenities: ['WiFi', 'Haram View', 'Buffet Breakfast'],
  images: [],
  featured: false,
  isActive: true,
  status: 'published',
  order: 0,
};

export function HotelsPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<HotelDraft | null>(null);
  const [amenitiesText, setAmenitiesText] = useState('');

  const openEditor = (hotel: HotelDraft) => {
    setEditing(hotel);
    setAmenitiesText((hotel.amenities || []).join(', '));
  };

  const saveMutation = useMutation({
    mutationFn: (payload: HotelDraft) => {
      const cleaned = {
        ...payload,
        slug: payload.slug?.trim() || undefined,
        amenities: amenitiesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      return payload._id
        ? apiFetch(`/api/admin/hotels/${payload._id}`, {
            method: 'PUT',
            body: JSON.stringify(cleaned),
          })
        : apiFetch('/api/admin/hotels', {
            method: 'POST',
            body: JSON.stringify(cleaned),
          });
    },
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'hotels'] });
      notify('Hotel saved', 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Save failed', 'error'),
  });

  return (
    <>
      <CrudManagerFrame<HotelRecord>
        endpoint="/api/admin/hotels"
        entityLabel="Hotel"
        queryKey="hotels"
        filterParamName="city"
        filterOptions={[
          { value: 'Makkah', label: 'Makkah' },
          { value: 'Madinah', label: 'Madinah' },
          { value: 'Karbala', label: 'Karbala' },
          { value: 'Najaf', label: 'Najaf' },
          { value: 'Jerusalem', label: 'Jerusalem' },
          { value: 'Jeddah', label: 'Jeddah' },
        ]}
        getTitle={(h) => h.name}
        onCreate={() => openEditor({ ...EMPTY_HOTEL })}
        onEdit={(h) => openEditor({ ...EMPTY_HOTEL, ...h })}
        columns={[
          {
            header: 'Hotel',
            render: (h) => (
              <div className="flex items-center gap-3">
                <div className="w-12 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0">
                  {h.images?.[0]?.url ? (
                    <img
                      src={resolveMediaUrl(h.images[0].url)}
                      alt={h.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{h.name}</p>
                  <p className="text-[11px] text-slate-500">{h.distanceFromHaram}</p>
                </div>
              </div>
            ),
          },
          { header: 'City', render: (h) => <span>{h.city}</span> },
          {
            header: 'Rating',
            render: (h) => <span className="tabular-nums font-semibold">{h.starRating} Stars</span>,
          },
        ]}
      />

      {editing ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 h-full overflow-y-auto p-6 space-y-4 shadow-2xl border-l border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold">{editing._id ? 'Edit Hotel' : 'Add Hotel'}</h2>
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
                <label className="block text-xs font-semibold mb-1">Hotel Name *</label>
                <input
                  required
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">City</label>
                  <select
                    value={editing.city}
                    onChange={(e) => setEditing({ ...editing, city: e.target.value as HotelCity })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    {['Makkah', 'Madinah', 'Karbala', 'Najaf', 'Jerusalem', 'Jeddah', 'Other'].map(
                      (city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Star Rating (1–5)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={editing.starRating}
                    onChange={(e) => setEditing({ ...editing, starRating: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Distance From Haram</label>
                <input
                  type="text"
                  value={editing.distanceFromHaram}
                  onChange={(e) => setEditing({ ...editing, distanceFromHaram: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Amenities (comma-separated)</label>
                <input
                  type="text"
                  value={amenitiesText}
                  onChange={(e) => setAmenitiesText(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <ImageUploader
                label="Hotel Photos"
                folder="hotels"
                multiple
                value={editing.images}
                onChange={(images) => setEditing({ ...editing, images })}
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
                  className="px-5 py-2 rounded-lg bg-[#0F5132] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {saveMutation.isPending ? 'Saving...' : 'Save Hotel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
