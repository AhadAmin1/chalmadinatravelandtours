import { AlertCircle, RefreshCw } from 'lucide-react';
import { useLocale } from '../../context/LocaleContext';

export function PageSkeleton() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 space-y-8 animate-pulse" aria-busy="true">
      <div className="h-10 w-2/3 max-w-lg rounded-lg bg-[#0F5132]/10" />
      <div className="h-5 w-1/2 max-w-md rounded bg-[#0F5132]/10" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
        {[1, 2, 3].map((item) => (
          <div key={item} className="h-72 rounded-xl border border-[#0F5132]/10 bg-white/70" />
        ))}
      </div>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const { t } = useLocale();
  return (
    <div className="max-w-xl mx-auto my-20 p-6 rounded-xl border border-red-200 bg-white/95 text-center shadow-sm">
      <AlertCircle className="w-8 h-8 text-red-600 mx-auto mb-3" />
      <h2 className="font-serif-display text-2xl text-slate-900 mb-2">Unable to Load Content</h2>
      <p className="text-sm text-slate-600 mb-5">
        {message || 'Our server may be waking up or unreachable. Please check your connection and retry.'}
      </p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F5132] text-white text-sm font-medium hover:bg-[#0B3D26] transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          {t.retry}
        </button>
      ) : null}
    </div>
  );
}
