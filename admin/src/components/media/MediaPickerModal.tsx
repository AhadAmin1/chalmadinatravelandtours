import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Film, Search, X } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../../lib/apiClient';
import type { ImageRef, MediaAsset, PaginatedResponse } from '../../types/admin';

interface MediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (ref: ImageRef) => void;
  acceptVideo?: boolean;
}

export function MediaPickerModal({
  open,
  onClose,
  onSelect,
  acceptVideo = false,
}: MediaPickerModalProps) {
  const [search, setSearch] = useState('');
  const [folder, setFolder] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'media-picker', search, folder, page],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: '18' });
      if (search.trim()) params.set('search', search.trim());
      if (folder) params.set('folder', folder);
      return apiFetch<PaginatedResponse<MediaAsset>>(`/api/admin/media?${params.toString()}`);
    },
    enabled: open,
  });

  if (!open) return null;

  const items = (data?.items || []).filter((item) =>
    acceptVideo ? true : !item.mimeType?.startsWith('video/')
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose from Media Library"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-4xl max-h-[85vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Select from Media Library
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pick an existing uploaded asset or close to upload a new file.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close media picker"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search filename or alt text..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <select
            value={folder}
            onChange={(e) => {
              setFolder(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="">All folders</option>
            <option value="general">general</option>
            <option value="packages">packages</option>
            <option value="hotels">hotels</option>
            <option value="pages">pages</option>
            <option value="gallery">gallery</option>
            <option value="brand">brand</option>
            <option value="videos">videos</option>
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-square rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-500 dark:text-slate-400">
              No matching media files found.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {items.map((item) => {
                const isVideo = item.mimeType?.startsWith('video/');
                return (
                  <button
                    key={item._id}
                    type="button"
                    onClick={() => {
                      onSelect({
                        url: item.url,
                        publicId: item.publicId,
                        alt: item.alt || item.originalName || '',
                      });
                      onClose();
                    }}
                    className="group relative text-left rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-950 hover:border-[#0F5132] transition-colors"
                  >
                    <div className="aspect-4/3 bg-slate-200 dark:bg-slate-800 overflow-hidden flex items-center justify-center">
                      {isVideo ? (
                        <div className="flex flex-col items-center gap-1 text-slate-500">
                          <Film className="w-7 h-7" />
                          <span className="text-[11px] font-medium">VIDEO</span>
                        </div>
                      ) : (
                        <img
                          src={resolveMediaUrl(item.thumbnailUrl || item.url)}
                          alt={item.alt || item.originalName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      )}
                    </div>
                    <div className="p-2">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                        {item.alt || item.originalName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{item.folder}</p>
                    </div>
                    <span className="opacity-0 group-hover:opacity-100 absolute top-2 right-2 w-6 h-6 rounded-full bg-[#0F5132] text-white flex items-center justify-center shadow-sm transition-opacity">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {data && data.pagination.totalPages > 1 ? (
          <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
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
                Previous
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
      </div>
    </div>
  );
}
