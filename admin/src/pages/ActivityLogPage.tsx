import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Search, ShieldCheck } from 'lucide-react';
import { apiFetch, downloadProtectedFile } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { ActivityLogRecord, PaginatedResponse } from '../types/admin';

export function ActivityLogPage() {
  const { isSuperAdmin } = useAuth();
  const { notify } = useToast();

  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [entity, setEntity] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const buildParams = () => {
    const params = new URLSearchParams({ page: String(page), limit: '25' });
    if (search.trim()) params.set('search', search.trim());
    if (action) params.set('action', action);
    if (entity) params.set('entity', entity);
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    return params;
  };

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'activity-logs', search, action, entity, dateFrom, dateTo, page],
    queryFn: () =>
      apiFetch<PaginatedResponse<ActivityLogRecord>>(
        `/api/admin/activity-logs?${buildParams().toString()}`
      ),
    enabled: isSuperAdmin,
  });

  if (!isSuperAdmin) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
        <ShieldCheck className="w-8 h-8 text-amber-500 mx-auto mb-2" />
        <p className="text-sm font-semibold">Superadmin access required to inspect audit logs.</p>
      </div>
    );
  }

  const handleExport = async (format: 'csv' | 'json') => {
    try {
      const params = buildParams();
      params.delete('page');
      params.delete('limit');
      params.set('format', format);
      await downloadProtectedFile(
        `/api/admin/activity-logs/export?${params.toString()}`,
        `madina-activity-logs.${format}`
      );
      notify(`Activity log exported (${format.toUpperCase()})`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search user email or action summary..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
        </div>

        <select
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
        >
          <option value="">All Actions</option>
          <option value="create">create</option>
          <option value="update">update</option>
          <option value="delete">delete</option>
          <option value="login">login</option>
          <option value="reset">reset</option>
          <option value="export">export</option>
        </select>

        <select
          value={entity}
          onChange={(e) => {
            setEntity(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
        >
          <option value="">All Entities</option>
          <option value="Package">Package</option>
          <option value="PageContent">PageContent</option>
          <option value="SiteSettings">SiteSettings</option>
          <option value="Inquiry">Inquiry</option>
          <option value="Media">Media</option>
          <option value="User">User</option>
        </select>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
        />

        <button
          type="button"
          onClick={() => void handleExport('csv')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F5132] text-white text-xs font-semibold"
        >
          <Download className="w-3.5 h-3.5" /> CSV
        </button>
        <button
          type="button"
          onClick={() => void handleExport('json')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
        >
          JSON
        </button>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Timestamp</th>
                <th className="py-3 px-4 font-semibold">User</th>
                <th className="py-3 px-4 font-semibold">Action</th>
                <th className="py-3 px-4 font-semibold">Entity</th>
                <th className="py-3 px-4 font-semibold">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Loading audit log...
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    No activity logs recorded for this filter.
                  </td>
                </tr>
              ) : (
                data.items.map((log) => (
                  <tr key={log._id}>
                    <td className="py-3 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium">{log.userEmail}</span>
                      <span className="ml-1.5 text-[10px] uppercase text-slate-400">
                        {log.userRole}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono uppercase">{log.action}</td>
                    <td className="py-3 px-4">{log.entity}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{log.summary}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {data && data.pagination.totalPages > 1 ? (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {data.pagination.page} of {data.pagination.totalPages}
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
    </div>
  );
}
