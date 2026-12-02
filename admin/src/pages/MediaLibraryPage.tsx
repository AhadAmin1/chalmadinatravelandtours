import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Film, Search, Trash2 } from 'lucide-react';
import { ApiError, apiFetch, resolveMediaUrl } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ImageUploader } from '../components/media/ImageUploader';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { MediaAsset, PaginatedResponse } from '../types/admin';

interface MediaReference {
  entity: string;
  id: string;
  field: string;
  label: string;
}

export function MediaLibraryPage() {
  const { isSuperAdmin } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [folder, setFolder] = useState('');
  const [page, setPage] = useState(1);
  const [editingAlt, setEditingAlt] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<{
    asset: MediaAsset;
    references: MediaReference[];
    force: boolean;
  } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'media', search, folder, page],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: '24' });
      if (search.trim()) params.set('search', search.trim());
      if (folder) params.set('folder', folder);
      return apiFetch<PaginatedResponse<MediaAsset>>(`/api/admin/media?${params.toString()}`);
    },
  });

  const altMutation = useMutation({
    mutationFn: ({ id, alt }: { id: string; alt: string }) =>
      apiFetch(`/api/admin/media/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ alt }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
      notify('Media alt text updated', 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Update failed', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, force }: { id: string; force: boolean }) =>
      apiFetch(`/api/admin/media/${id}${force ? '?force=true' : ''}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
      notify('Media asset deleted', 'success');
    },
    onError: (err, vars) => {
      if (err instanceof ApiError && err.status === 409) {
        const refData = (err.data as { references?: MediaReference[] } | undefined)?.references || [];
        setDeleteTarget((prev) =>
          prev ? { ...prev, references: refData, force: true } : prev
        );
        return;
      }
      notify(err instanceof Error ? err.message : `Delete failed (${vars.id})`, 'error');
      setDeleteTarget(null);
    },
  });

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(resolveMediaUrl(url));
      notify('Asset URL copied to clipboard', 'info');
    } catch {
      notify('Could not copy URL', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
        <ImageUploader
          label="Upload Images to Media Library"
          folder={folder || 'general'}
          multiple
          value={[]}
          onChange={() => {
            void queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
          }}
        />
      </div>

      {/* Filters */}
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
            placeholder="Search media by filename, alt text, or folder..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
        </div>
        <select
          value={folder}
          onChange={(e) => {
            setFolder(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
        >
          <option value="">All Folders</option>
          <option value="general">general</option>
          <option value="packages">packages</option>
          <option value="hotels">hotels</option>
          <option value="pages">pages</option>
          <option value="gallery">gallery</option>
          <option value="brand">brand</option>
          <option value="videos">videos</option>
        </select>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-60 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
          No media assets found.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {data.items.map((item) => {
            const isVideo = item.mimeType?.startsWith('video/');
            const altVal = editingAlt[item._id] ?? item.alt ?? '';
            return (
              <div
                key={item._id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
              >
                <div className="aspect-4/3 bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center">
                  {isVideo ? (
                    <div className="flex flex-col items-center text-slate-500 gap-1">
                      <Film className="w-7 h-7" />
                      <span className="text-[11px] font-semibold">VIDEO ASSET</span>
                    </div>
                  ) : (
                    <img
                      src={resolveMediaUrl(item.thumbnailUrl || item.url)}
                      alt={item.alt || item.originalName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-semibold truncate">{item.originalName}</p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {item.folder} &middot; {Math.round((item.size || 0) / 1024)} KB &middot; {item.storage}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={altVal}
                      onChange={(e) =>
                        setEditingAlt((prev) => ({ ...prev, [item._id]: e.target.value }))
                      }
                      placeholder="Alt text..."
                      className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() => altMutation.mutate({ id: item._id, alt: altVal })}
                      className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold hover:bg-slate-200"
                    >
                      Save
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => void copyUrl(item.url)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-[#0F5132]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy URL
                    </button>

                    {isSuperAdmin ? (
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({ asset: item, references: [], force: false })
                        }
                        aria-label="Delete media asset"
                        className="p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {data && data.pagination.totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Page {data.pagination.page} of {data.pagination.totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={deleteTarget?.force ? 'Asset Currently In Use — Force Delete?' : 'Delete Media Asset?'}
        description={
          deleteTarget?.references && deleteTarget.references.length > 0
            ? `This file is currently referenced in ${deleteTarget.references.length} place(s): ${deleteTarget.references
                .map((r) => `${r.entity} (${r.label})`)
                .join(', ')}. Deleting it may break images on the public site.`
            : `Delete '${deleteTarget?.asset.originalName}' permanently from storage?`
        }
        confirmLabel={deleteTarget?.force ? 'Force Delete Anyway' : 'Delete File'}
        isPending={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() =>
          deleteTarget &&
          deleteMutation.mutate({ id: deleteTarget.asset._id, force: deleteTarget.force })
        }
      />
    </div>
  );
}
