import { useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { useFaqs, useSiteSettings } from '../hooks/usePublicData';
import { SeoHead } from '../components/common/SeoHead';
import { ErrorBanner, PageSkeleton } from '../components/common/States';

const FAQ_CATEGORIES = ['all', 'umrah', 'hajj', 'visa', 'flights', 'general'];

export function FaqPage() {
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const { data: settingsData } = useSiteSettings();
  const { data, isLoading, error, refetch } = useFaqs({ category, search: search.trim() || undefined });

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorBanner message={error.message} onRetry={() => refetch()} />;

  return (
    <div className="relative z-10 pt-28 pb-16 max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
      <SeoHead
        title={`Frequently Asked Questions | ${settingsData?.settings?.brandName || 'Madina Travel'}`}
        description="Answers on Umrah eVisas, Haramain High-Speed Rail, non-shifting Hajj packages, and elder wheelchair support."
      />

      <div className="p-8 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15 space-y-5">
        <div>
          <p className="text-xs font-semibold text-[#0F5132]">Pilgrim Guidance</p>
          <h1 className="font-serif-display text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
            Frequently Asked Questions
          </h1>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white rounded-xl border border-slate-200">
            {FAQ_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${
                  category === c ? 'bg-[#0F5132] text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions..."
              className="pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
            />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {(data?.items || []).map((faq) => {
          const isOpen = openId === faq._id;
          return (
            <div
              key={faq._id}
              className="rounded-xl bg-white/95 border border-[#0F5132]/15 overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : faq._id)}
                className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <span className="font-serif-display text-lg font-bold text-slate-900">{faq.question}</span>
                <ChevronDown
                  className={`w-5 h-5 text-[#0F5132] shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen ? (
                <div className="px-6 pb-5 pt-1 text-sm text-slate-700 leading-relaxed border-t border-slate-100">
                  {faq.answer}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
