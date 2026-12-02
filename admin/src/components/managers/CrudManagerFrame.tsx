import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Edit3, GripVertical, Plus, Search, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import type { ContentStatus, PaginatedResponse } from '../../types/admin';

export interface BaseEntity {
  _id: string;
  status: ContentStatus;
  isActive: boolean;
  order?: number;
}

export interface CrudColumn<T> {
  header: string;
  render: (item: T) => ReactNode;
}

interface CrudManagerFrameProps<T extends BaseEntity> {
  endpoint: string;
  entityLabel: string;
  queryKey: string;
  columns: CrudColumn<T>[];
  filterOptions?: Array<{ value: string; label: string }>;
  filterParamName?: string;
  onCreate: () => void;
  onEdit: (item: T) => void;
  getTitle: (item: T) => string;
}

export function CrudManagerFrame<T extends BaseEntity>({
  endpoint,
  entityLabel,
  queryKey,
  columns,
  filterOptions,
  filterParamName = 'category',
  onCreate,
  onEdit,
  getTitle,
}: CrudManagerFrameProps<T>) {
  const { isSuperAdmin } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [filterVal, setFilterVal] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ mode: 'single' | 'bulk'; item?: T } | null>(
    null
  );

  const { data, isLoading } = useQuery({
    queryKey: ['admin', queryKey, search, filterVal, statusFilter, page],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: '20',
        sort: 'order,-createdAt',
      });
      if (search.trim()) params.set('search', search.trim());
      if (filterVal) params.set(filterParamName, filterVal);
      if (statusFilter) params.set('status', statusFilter);
      return apiFetch<PaginatedResponse<T>>(`${endpoint}?${params.toString()}`);
    },
  });

  const items = data?.items || [];

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', queryKey] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
  };

  const toggleStatusMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { status?: ContentStatus; isActive?: boolean };
    }) =>
      apiFetch(`${endpoint}/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      invalidate();
      notify(`${entityLabel} status updated`, 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Status toggle failed', 'error'),
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`${endpoint}/${id}/duplicate`, { method: 'POST' }),
    onSuccess: () => {
      invalidate();
      notify(`${entityLabel} duplicated as draft`, 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Duplicate failed', 'error'),
  });

  const reorderMutation = useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch(`${endpoint}/reorder`, {
        method: 'PATCH',
        body: JSON.stringify({ ids }),
      }),
    onSuccess: () => {
      invalidate();
      notify(`${entityLabel} order saved`, 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Reorder failed', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (target: { mode: 'single' | 'bulk'; item?: T }) => {
      if (target.mode === 'bulk') {
        await apiFetch(`${endpoint}/bulk-delete`, {
          method: 'POST',
          body: JSON.stringify({ ids: selectedIds }),
        });
      } else if (target.item) {
        await apiFetch(`${endpoint}/${target.item._id}`, { method: 'DELETE' });
      }
    },
    onSuccess: () => {
      setDeleteTarget(null);
      setSelectedIds([]);
      invalidate();
      notify(`${entityLabel} deleted`, 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Delete failed', 'error'),
  });

  const handleDropReorder = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const fromIdx = items.findIndex((i) => i._id === draggedId);
    const toIdx = items.findIndex((i) => i._id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;

    const reordered = [...items];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    setDraggedId(null);
    reorderMutation.mutate(reordered.map((i) => i._id));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === items.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((i) => i._id));
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={`Search ${entityLabel.toLowerCase()}s...`}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>

          {filterOptions ? (
            <select
              value={filterVal}
              onChange={(e) => {
                setFilterVal(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="">All</option>
              {filterOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ) : null}

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          >
            <option value="">All Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {isSuperAdmin && selectedIds.length > 0 ? (
            <button
              type="button"
              onClick={() => setDeleteTarget({ mode: 'bulk' })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Selected ({selectedIds.length})
            </button>
          ) : null}
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            New {entityLabel}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="py-3 px-3 w-8" aria-label="Drag handle" />
                {isSuperAdmin ? (
                  <th className="py-3 px-2 w-8">
                    <input
                      type="checkbox"
                      checked={items.length > 0 && selectedIds.length === items.length}
                      onChange={toggleSelectAll}
                      aria-label="Select all"
                    />
                  </th>
                ) : null}
                {columns.map((col) => (
                  <th key={col.header} className="py-3 px-3 font-semibold">
                    {col.header}
                  </th>
                ))}
                <th className="py-3 px-3 font-semibold">Status</th>
                <th className="py-3 px-3 font-semibold">Active</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={columns.length + 5} className="py-10 text-center text-slate-500">
                    Loading {entityLabel.toLowerCase()}s...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 5} className="py-10 text-center text-slate-500">
                    No {entityLabel.toLowerCase()} records found.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item._id}
                    draggable
                    onDragStart={() => setDraggedId(item._id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropReorder(item._id)}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                      draggedId === item._id ? 'opacity-50' : ''
                    }`}
                  >
                    <td className="py-3 px-3 cursor-grab text-slate-400" title="Drag row to reorder">
                      <GripVertical className="w-4 h-4" />
                    </td>
                    {isSuperAdmin ? (
                      <td className="py-3 px-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item._id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, item._id]
                                : prev.filter((id) => id !== item._id)
                            )
                          }
                          aria-label={`Select ${getTitle(item)}`}
                        />
                      </td>
                    ) : null}
                    {columns.map((col) => (
                      <td key={col.header} className="py-3 px-3">
                        {col.render(item)}
                      </td>
                    ))}
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() =>
                          toggleStatusMutation.mutate({
                            id: item._id,
                            payload: {
                              status: item.status === 'published' ? 'draft' : 'published',
                            },
                          })
                        }
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          item.status === 'published'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {item.status}
                      </button>
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() =>
                          toggleStatusMutation.mutate({
                            id: item._id,
                            payload: { isActive: !item.isActive },
                          })
                        }
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          item.isActive
                            ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {item.isActive ? 'Visible' : 'Hidden'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          aria-label={`Edit ${getTitle(item)}`}
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateMutation.mutate(item._id)}
                          aria-label={`Duplicate ${getTitle(item)}`}
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        {isSuperAdmin ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ mode: 'single', item })}
                            aria-label={`Delete ${getTitle(item)}`}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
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
              Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} items)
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.mode === 'bulk'
            ? `Delete ${selectedIds.length} ${entityLabel}(s)?`
            : `Delete ${entityLabel}?`
        }
        description={
          deleteTarget?.mode === 'bulk'
            ? `This will permanently delete the ${selectedIds.length} selected items.`
            : `Delete "${deleteTarget?.item ? getTitle(deleteTarget.item) : ''}" permanently?`
        }
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
      />
    </div>
  );
}
