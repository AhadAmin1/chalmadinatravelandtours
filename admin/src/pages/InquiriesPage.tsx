import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, MessageCircle, Search, Trash2, X } from 'lucide-react';
import { apiFetch, downloadProtectedFile, isSafeHref } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { InquiryRecord, InquiryStatus, PaginatedResponse } from '../types/admin';

const STATUSES: InquiryStatus[] = ['New', 'Contacted', 'Confirmed', 'Closed'];

const STATUS_STYLE: Record<InquiryStatus, string> = {
  New: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  Contacted: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  Confirmed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  Closed: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function InquiriesPage() {
  const { isSuperAdmin } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [typeFilter, setTypeFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<InquiryRecord | null>(null);

  const buildFilterParams = () => {
    const params = new URLSearchParams({ page: String(page), limit: '15' });
    if (search.trim()) params.set('search', search.trim());
    if (statusFilter) params.set('status', statusFilter);
    if (typeFilter) params.set('type', typeFilter);
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    return params;
  };

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'inquiries', search, statusFilter, typeFilter, dateFrom, dateTo, page],
    queryFn: () =>
      apiFetch<PaginatedResponse<InquiryRecord>>(`/api/admin/inquiries?${buildFilterParams().toString()}`),
  });

  const activeInquiry = data?.items.find((i) => i._id === selectedId) || null;

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: InquiryStatus }) =>
      apiFetch<InquiryRecord>(`/api/admin/inquiries/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'inquiries'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      notify('Inquiry status updated', 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Status update failed', 'error'),
  });

  const noteMutation = useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) =>
      apiFetch<InquiryRecord>(`/api/admin/inquiries/${id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      }),
    onSuccess: () => {
      setNoteText('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'inquiries'] });
      notify('Internal note added', 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Could not add note', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/admin/inquiries/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDeleteTarget(null);
      setSelectedId(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'inquiries'] });
      notify('Inquiry deleted', 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Delete failed', 'error'),
  });

  const handleExportCsv = async () => {
    try {
      const params = buildFilterParams();
      params.delete('page');
      params.delete('limit');
      await downloadProtectedFile(
        `/api/admin/inquiries/export/csv?${params.toString()}`,
        'madina-inquiries.csv'
      );
      notify('CSV export downloaded', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'CSV export failed', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search reference code, name, phone, package..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
        >
          <option value="">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
        >
          <option value="">All Types</option>
          <option value="inquiry">Inquiry</option>
          <option value="booking">Booking</option>
        </select>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          aria-label="Filter from date"
          className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(1);
          }}
          aria-label="Filter to date"
          className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
        />

        <button
          type="button"
          onClick={() => void handleExportCsv()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs font-semibold"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Reference</th>
                <th className="py-3 px-4 font-semibold">Pilgrim</th>
                <th className="py-3 px-4 font-semibold">Package</th>
                <th className="py-3 px-4 font-semibold">Travelers</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Submitted</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Loading inquiries...
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No inquiries match your current filters.
                  </td>
                </tr>
              ) : (
                data.items.map((item) => (
                  <tr
                    key={item._id}
                    onClick={() => setSelectedId(item._id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono font-bold text-slate-800 dark:text-slate-200">
                      {item.referenceCode}
                      <span className="block text-[10px] font-sans uppercase text-slate-400">
                        {item.type}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{item.name}</p>
                      <p className="text-[11px] text-slate-500">{item.phone}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {item.packageSnapshot?.title || 'General Inquiry'}
                    </td>
                    <td className="py-3 px-4 tabular-nums">{item.travelersCount}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${STATUS_STYLE[item.status]}`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 tabular-nums">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        {item.whatsappLink && isSafeHref(item.whatsappLink) ? (
                          <a
                            href={item.whatsappLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Reply via WhatsApp"
                            className="p-1.5 rounded-lg text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        ) : null}
                        {isSuperAdmin ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            aria-label="Delete inquiry"
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {data && data.pagination.totalPages > 1 ? (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Detail Slide-over Drawer */}
      {activeInquiry ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-xs font-bold text-[#0F5132] dark:text-emerald-400">
                  {activeInquiry.referenceCode} &middot; {activeInquiry.type.toUpperCase()}
                </p>
                <h2 className="text-lg font-bold mt-0.5">{activeInquiry.name}</h2>
                <p className="text-xs text-slate-500">{activeInquiry.email} &middot; {activeInquiry.phone}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close inquiry drawer"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Package</span>
                <span className="font-semibold">{activeInquiry.packageSnapshot?.title || 'General Inquiry'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Travelers</span>
                <span className="font-semibold tabular-nums">{activeInquiry.travelersCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Preferred Departure</span>
                <span className="font-semibold tabular-nums">
                  {activeInquiry.preferredDepartureDate
                    ? new Date(activeInquiry.preferredDepartureDate).toLocaleDateString()
                    : 'Flexible'}
                </span>
              </div>
              {activeInquiry.message ? (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 block mb-1">Message</span>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {activeInquiry.message}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold">Status:</label>
                <select
                  value={activeInquiry.status}
                  onChange={(e) =>
                    statusMutation.mutate({
                      id: activeInquiry._id,
                      status: e.target.value as InquiryStatus,
                    })
                  }
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {activeInquiry.whatsappLink && isSafeHref(activeInquiry.whatsappLink) ? (
                <a
                  href={activeInquiry.whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#25D366] text-slate-950 text-xs font-bold"
                >
                  <MessageCircle className="w-4 h-4" />
                  Chat on WhatsApp
                </a>
              ) : null}
            </div>

            {/* Internal Notes */}
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Internal Staff Notes
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!noteText.trim()) return;
                  noteMutation.mutate({ id: activeInquiry._id, text: noteText.trim() });
                }}
                className="space-y-2"
              >
                <textarea
                  rows={2}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Log phone call outcome, passport check, or payment follow-up..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button
                  type="submit"
                  disabled={noteMutation.isPending || !noteText.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0F5132] text-white text-xs font-semibold disabled:opacity-50"
                >
                  Add Internal Note
                </button>
              </form>

              <div className="space-y-2.5">
                {(activeInquiry.notes || []).length === 0 ? (
                  <p className="text-xs text-slate-400">No internal notes added yet.</p>
                ) : (
                  [...activeInquiry.notes].reverse().map((note, idx) => (
                    <div
                      key={note._id || idx}
                      className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-xs"
                    >
                      <p className="text-slate-800 dark:text-slate-200">{note.text}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {note.authorEmail} &middot; {new Date(note.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Inquiry?"
        description={`Remove inquiry ${deleteTarget?.referenceCode} from ${deleteTarget?.name}? This action cannot be undone.`}
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </div>
  );
}
