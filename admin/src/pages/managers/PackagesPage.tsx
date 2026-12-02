import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, X } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../../lib/apiClient';
import { useToast } from '../../context/ToastContext';
import { CrudManagerFrame } from '../../components/managers/CrudManagerFrame';
import { ImageUploader } from '../../components/media/ImageUploader';
import type { ImageRef, PackageCategory, PackageRecord } from '../../types/admin';

type PackageDraft = Omit<PackageRecord, '_id'> & { _id?: string };

const EMPTY_PACKAGE: PackageDraft = {
  title: '',
  slug: '',
  category: 'umrah',
  shortDescription: '',
  description: '',
  price: 1490,
  currency: 'USD',
  duration: { days: 14, nights: 13, label: '14 Days / 13 Nights' },
  hotels: [],
  inclusions: ['Return flights', 'Umrah Visa processing', 'Makkah & Madinah hotel stay', 'Guided Ziyarat tours'],
  exclusions: ['Personal expenses'],
  itinerary: [{ day: 1, title: 'Arrival in Jeddah & Transfer to Makkah', description: '', city: 'Makkah' }],
  departureDates: [],
  images: [],
  featured: false,
  isActive: true,
  status: 'published',
  order: 0,
};

export function PackagesPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<PackageDraft | null>(null);
  const [inclusionInput, setInclusionInput] = useState('');
  const [exclusionInput, setExclusionInput] = useState('');

  const saveMutation = useMutation({
    mutationFn: (payload: PackageDraft) => {
      const cleaned = {
        ...payload,
        slug: payload.slug?.trim() || undefined,
        hotels: payload.hotels.map((h) => ({
          ...h,
          hotel: typeof h.hotel === 'object' && h.hotel ? h.hotel._id : h.hotel || null,
        })),
        departureDates: payload.departureDates.map((d) => ({
          ...d,
          returnDate: d.returnDate || null,
        })),
      };
      return payload._id
        ? apiFetch<PackageRecord>(`/api/admin/packages/${payload._id}`, {
            method: 'PUT',
            body: JSON.stringify(cleaned),
          })
        : apiFetch<PackageRecord>('/api/admin/packages', {
            method: 'POST',
            body: JSON.stringify(cleaned),
          });
    },
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'packages'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      notify('Package saved successfully', 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Failed to save package', 'error'),
  });

  return (
    <>
      <CrudManagerFrame<PackageRecord>
        endpoint="/api/admin/packages"
        entityLabel="Package"
        queryKey="packages"
        filterParamName="category"
        filterOptions={[
          { value: 'umrah', label: 'Umrah' },
          { value: 'hajj', label: 'Hajj' },
          { value: 'ziyarat', label: 'Ziyarat' },
          { value: 'flights', label: 'Flights' },
          { value: 'visa', label: 'Visa' },
        ]}
        getTitle={(pkg) => pkg.title}
        onCreate={() => setEditing({ ...EMPTY_PACKAGE })}
        onEdit={(pkg) =>
          setEditing({
            ...EMPTY_PACKAGE,
            ...pkg,
            duration: { ...EMPTY_PACKAGE.duration, ...(pkg.duration || {}) },
            hotels: pkg.hotels || [],
            inclusions: pkg.inclusions || [],
            exclusions: pkg.exclusions || [],
            itinerary: pkg.itinerary || [],
            departureDates: (pkg.departureDates || []).map((d) => ({
              ...d,
              date: d.date ? String(d.date).slice(0, 10) : '',
              returnDate: d.returnDate ? String(d.returnDate).slice(0, 10) : '',
            })),
            images: pkg.images || [],
          })
        }
        columns={[
          {
            header: 'Package',
            render: (pkg) => (
              <div className="flex items-center gap-3">
                <div className="w-12 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0">
                  {pkg.images?.[0]?.url ? (
                    <img
                      src={resolveMediaUrl(pkg.images[0].url)}
                      alt={pkg.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{pkg.title}</p>
                  <p className="text-[11px] text-slate-500">
                    {pkg.category.toUpperCase()} &middot; {pkg.duration?.label || `${pkg.duration?.days || 14} Days`}
                  </p>
                </div>
              </div>
            ),
          },
          {
            header: 'Price',
            render: (pkg) => (
              <span className="font-semibold tabular-nums">
                {pkg.currency} {pkg.price.toLocaleString()}
              </span>
            ),
          },
          {
            header: 'Departures',
            render: (pkg) => (
              <span className="tabular-nums text-slate-600 dark:text-slate-300">
                {pkg.departureDates?.length || 0} dates
              </span>
            ),
          },
        ]}
      />

      {/* Package Drawer / Modal Editor */}
      {editing ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-3xl bg-white dark:bg-slate-900 h-full overflow-y-auto p-6 space-y-5 shadow-2xl border-l border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <h2 className="text-base font-bold">
                {editing._id ? `Edit Package: ${editing.title}` : 'Create New Package'}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close package editor"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMutation.mutate(editing);
              }}
              className="space-y-5"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Package Title *</label>
                  <input
                    required
                    type="text"
                    value={editing.title}
                    onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Slug (auto-generated if empty)</label>
                  <input
                    type="text"
                    value={editing.slug || ''}
                    onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Category</label>
                  <select
                    value={editing.category}
                    onChange={(e) =>
                      setEditing({ ...editing, category: e.target.value as PackageCategory })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="umrah">Umrah</option>
                    <option value="hajj">Hajj</option>
                    <option value="ziyarat">Ziyarat</option>
                    <option value="flights">Flights</option>
                    <option value="visa">Visa</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Price *</label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={editing.price}
                    onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Currency</label>
                  <input
                    type="text"
                    maxLength={5}
                    value={editing.currency}
                    onChange={(e) => setEditing({ ...editing, currency: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Duration Days</label>
                  <input
                    type="number"
                    min={1}
                    value={editing.duration.days}
                    onChange={(e) => {
                      const days = Number(e.target.value);
                      const nights = Math.max(0, days - 1);
                      setEditing({
                        ...editing,
                        duration: { days, nights, label: `${days} Days / ${nights} Nights` },
                      });
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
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
                  rows={4}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <ImageUploader
                label="Package Photos"
                folder="packages"
                multiple
                value={editing.images}
                onChange={(images: ImageRef[]) => setEditing({ ...editing, images })}
              />

              {/* Inclusions & Exclusions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                  <span className="text-xs font-bold">Inclusions</span>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={inclusionInput}
                      onChange={(e) => setInclusionInput(e.target.value)}
                      placeholder="Add inclusion..."
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!inclusionInput.trim()) return;
                        setEditing({
                          ...editing,
                          inclusions: [...editing.inclusions, inclusionInput.trim()],
                        });
                        setInclusionInput('');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0F5132] text-white text-xs font-semibold"
                    >
                      Add
                    </button>
                  </div>
                  <div className="space-y-1">
                    {editing.inclusions.map((inc, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 rounded-lg">
                        <span>{inc}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              ...editing,
                              inclusions: editing.inclusions.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                  <span className="text-xs font-bold">Exclusions</span>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={exclusionInput}
                      onChange={(e) => setExclusionInput(e.target.value)}
                      placeholder="Add exclusion..."
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!exclusionInput.trim()) return;
                        setEditing({
                          ...editing,
                          exclusions: [...editing.exclusions, exclusionInput.trim()],
                        });
                        setExclusionInput('');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-semibold"
                    >
                      Add
                    </button>
                  </div>
                  <div className="space-y-1">
                    {editing.exclusions.map((exc, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 rounded-lg">
                        <span>{exc}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              ...editing,
                              exclusions: editing.exclusions.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Itinerary Builder */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Day-by-Day Itinerary</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        itinerary: [
                          ...editing.itinerary,
                          {
                            day: editing.itinerary.length + 1,
                            title: '',
                            description: '',
                            city: 'Makkah',
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Day
                  </button>
                </div>
                {editing.itinerary.map((dayItem, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-start">
                    <input
                      type="number"
                      min={1}
                      value={dayItem.day}
                      onChange={(e) => {
                        const copy = [...editing.itinerary];
                        copy[idx] = { ...copy[idx], day: Number(e.target.value) };
                        setEditing({ ...editing, itinerary: copy });
                      }}
                      className="col-span-2 px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      placeholder="City"
                      value={dayItem.city}
                      onChange={(e) => {
                        const copy = [...editing.itinerary];
                        copy[idx] = { ...copy[idx], city: e.target.value };
                        setEditing({ ...editing, itinerary: copy });
                      }}
                      className="col-span-3 px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      placeholder="Day title"
                      value={dayItem.title}
                      onChange={(e) => {
                        const copy = [...editing.itinerary];
                        copy[idx] = { ...copy[idx], title: e.target.value };
                        setEditing({ ...editing, itinerary: copy });
                      }}
                      className="col-span-6 px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          itinerary: editing.itinerary.filter((_, i) => i !== idx),
                        })
                      }
                      className="col-span-1 p-1.5 text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Departure Dates Builder */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Departure Dates</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        departureDates: [
                          ...editing.departureDates,
                          {
                            date: new Date().toISOString().slice(0, 10),
                            returnDate: '',
                            seatsTotal: 40,
                            seatsAvailable: 40,
                            status: 'Open',
                            notes: '',
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Departure
                  </button>
                </div>
                {editing.departureDates.map((dep, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="date"
                      value={dep.date}
                      onChange={(e) => {
                        const copy = [...editing.departureDates];
                        copy[idx] = { ...copy[idx], date: e.target.value };
                        setEditing({ ...editing, departureDates: copy });
                      }}
                      className="col-span-4 px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Seats left"
                      value={dep.seatsAvailable}
                      onChange={(e) => {
                        const copy = [...editing.departureDates];
                        copy[idx] = { ...copy[idx], seatsAvailable: Number(e.target.value) };
                        setEditing({ ...editing, departureDates: copy });
                      }}
                      className="col-span-3 px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <select
                      value={dep.status}
                      onChange={(e) => {
                        const copy = [...editing.departureDates];
                        copy[idx] = {
                          ...copy[idx],
                          status: e.target.value as 'Open' | 'Filling Fast' | 'Closed',
                        };
                        setEditing({ ...editing, departureDates: copy });
                      }}
                      className="col-span-4 px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                      <option value="Open">Open</option>
                      <option value="Filling Fast">Filling Fast</option>
                      <option value="Closed">Closed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          departureDates: editing.departureDates.filter((_, i) => i !== idx),
                        })
                      }
                      className="col-span-1 p-1.5 text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-4 text-xs font-medium">
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={editing.featured}
                      onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                    />
                    Featured
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={editing.isActive}
                      onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                    />
                    Visible
                  </label>
                  <select
                    value={editing.status}
                    onChange={(e) =>
                      setEditing({ ...editing, status: e.target.value as 'draft' | 'published' })
                    }
                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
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
                    className="px-5 py-2 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {saveMutation.isPending ? 'Saving...' : 'Save Package'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
