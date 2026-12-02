import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SeoHead } from '../components/common/SeoHead';
import { useLocale } from '../context/LocaleContext';

export function NotFoundPage() {
  const { t } = useLocale();
  return (
    <div className="relative z-10 min-h-[75vh] flex items-center justify-center px-4 pt-24">
      <SeoHead title="Page Not Found | Madina Travel and Tours" />
      <div className="max-w-lg w-full p-10 rounded-2xl bg-[#FAF8F3]/95 border border-[#0F5132]/15 text-center space-y-4 shadow-sm">
        <p className="font-mono-hud text-sm text-[#0F5132] font-semibold">404</p>
        <h1 className="font-serif-display text-4xl font-bold text-slate-900">Path Not Found</h1>
        <p className="text-sm text-slate-600">
          The page you requested has moved or does not exist. Explore our current Umrah and Hajj itineraries below.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {t.backHome}
          </Link>
        </div>
      </div>
    </div>
  );
}
