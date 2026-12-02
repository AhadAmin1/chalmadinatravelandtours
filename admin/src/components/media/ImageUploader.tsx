import { useRef, useState, type DragEvent } from 'react';
import { FolderOpen, Film, ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import { resolveMediaUrl, uploadMediaWithProgress } from '../../lib/apiClient';
import { useToast } from '../../context/ToastContext';
import type { ImageRef } from '../../types/admin';
import { MediaPickerModal } from './MediaPickerModal';

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif']);
const ALLOWED_VIDEO_MIME = new Set(['video/mp4', 'video/webm']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 3 * 1024 * 1024;

interface BaseProps {
  label?: string;
  folder?: string;
  mode?: 'image' | 'video';
  helperText?: string;
}

interface SingleImageUploaderProps extends BaseProps {
  multiple?: false;
  value?: ImageRef | null;
  onChange: (next: ImageRef) => void;
}

interface MultiImageUploaderProps extends BaseProps {
  multiple: true;
  value: ImageRef[];
  onChange: (next: ImageRef[]) => void;
}

type ImageUploaderProps = SingleImageUploaderProps | MultiImageUploaderProps;

export function ImageUploader(props: ImageUploaderProps) {
  const { label = 'Image', folder = 'general', mode = 'image', helperText } = props;
  const { notify } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const validateFile = (file: File): string | null => {
    if (mode === 'video') {
      if (!ALLOWED_VIDEO_MIME.has(file.type)) {
        return `${file.name}: Only MP4 or WebM looping background videos are allowed.`;
      }
      if (file.size > MAX_VIDEO_BYTES) {
        return `${file.name}: Video must be under 3 MB for smooth loading.`;
      }
      return null;
    }

    if (!ALLOWED_IMAGE_MIME.has(file.type)) {
      return `${file.name}: Only JPG, PNG, WebP, or AVIF images are allowed.`;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return `${file.name}: Image must be 5 MB or smaller.`;
    }
    return null;
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const toProcess = props.multiple ? files : [files[0]];

    for (const f of toProcess) {
      const err = validateFile(f);
      if (err) {
        notify(err, 'error');
        return;
      }
    }

    try {
      setProgress(5);
      const uploaded = await uploadMediaWithProgress(toProcess, {
        folder: mode === 'video' ? 'videos' : folder,
        onProgress: (pct) => setProgress(pct),
      });

      const refs: ImageRef[] = uploaded.map((item) => ({
        url: item.url,
        publicId: item.publicId,
        alt: item.alt || item.originalName || '',
      }));

      if (props.multiple) {
        props.onChange([...(props.value || []), ...refs]);
      } else if (refs[0]) {
        props.onChange(refs[0]);
      }
      notify(`${refs.length} file${refs.length > 1 ? 's' : ''} uploaded`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      window.setTimeout(() => setProgress(null), 400);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const acceptAttr =
    mode === 'video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp,image/avif';

  const singleValue = !props.multiple ? props.value : undefined;
  const multiValues = props.multiple ? props.value || [] : [];

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          {label}
        </span>
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5132] dark:text-emerald-400 hover:underline"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          Choose from Library
        </button>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
          isDragging
            ? 'border-[#0F5132] bg-emerald-50/70 dark:bg-emerald-950/30'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={acceptAttr}
          multiple={Boolean(props.multiple)}
          onChange={(e) => void handleFiles(e.target.files)}
          className="hidden"
        />

        <div className="flex flex-col items-center gap-2">
          {mode === 'video' ? (
            <Film className="w-6 h-6 text-slate-400" />
          ) : (
            <UploadCloud className="w-6 h-6 text-slate-400" />
          )}
          <div className="text-xs text-slate-600 dark:text-slate-400">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="font-semibold text-[#0F5132] dark:text-emerald-400 hover:underline"
            >
              Click to upload
            </button>{' '}
            or drag & drop
          </div>
          <p className="text-[11px] text-slate-500">
            {helperText ||
              (mode === 'video'
                ? 'MP4 or WebM up to 3 MB (muted looping hero background)'
                : 'JPG, PNG, WebP, or AVIF up to 5 MB (auto-converted to optimized WebP)')}
          </p>
        </div>

        {progress !== null ? (
          <div className="mt-3 max-w-xs mx-auto">
            <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
              <span>Uploading...</span>
              <span>{progress}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#0F5132] transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* Single preview + inline alt editor */}
      {!props.multiple && singleValue?.url ? (
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
          <div className="w-24 h-16 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 flex items-center justify-center">
            {mode === 'video' || /\.(mp4|webm)$/i.test(singleValue.url) ? (
              <video
                src={resolveMediaUrl(singleValue.url)}
                muted
                loop
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src={resolveMediaUrl(singleValue.url)}
                alt={singleValue.alt || label}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            )}
          </div>
          <div className="flex-1 w-full space-y-1.5">
            <label className="block text-[11px] font-medium text-slate-500">
              Alt text (for accessibility & SEO)
            </label>
            <input
              type="text"
              value={singleValue.alt || ''}
              onChange={(e) => props.onChange({ ...singleValue, alt: e.target.value })}
              placeholder="Describe this asset..."
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => props.onChange({ url: '', publicId: '', alt: '' })}
              aria-label="Remove asset"
              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Multi preview list */}
      {props.multiple && multiValues.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {multiValues.map((item, idx) => (
            <div
              key={`${item.url}-${idx}`}
              className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <div className="w-16 h-12 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 flex items-center justify-center">
                {item.url ? (
                  <img
                    src={resolveMediaUrl(item.url)}
                    alt={item.alt || `Asset ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImagePlus className="w-4 h-4 text-slate-400" />
                )}
              </div>
              <input
                type="text"
                value={item.alt || ''}
                onChange={(e) => {
                  const copy = [...multiValues];
                  copy[idx] = { ...copy[idx], alt: e.target.value };
                  props.onChange(copy);
                }}
                placeholder="Image alt text..."
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <button
                type="button"
                onClick={() => props.onChange(multiValues.filter((_, i) => i !== idx))}
                aria-label="Remove image"
                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        acceptVideo={mode === 'video'}
        onSelect={(selected) => {
          if (props.multiple) {
            props.onChange([...(props.value || []), selected]);
          } else {
            props.onChange(selected);
          }
        }}
      />
    </div>
  );
}
