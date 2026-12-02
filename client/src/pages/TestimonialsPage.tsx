import { Star } from 'lucide-react';
import { useSiteSettings, useTestimonials } from '../hooks/usePublicData';
import { SeoHead } from '../components/common/SeoHead';
import { ErrorBanner, PageSkeleton } from '../components/common/States';

export function TestimonialsPage() {
  const { data: settingsData } = useSiteSettings();
  const { data, isLoading, error, refetch } = useTestimonials();

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorBanner message={error.message} onRetry={() => refetch()} />;

  return (
    <div className="relative z-10 pt-28 pb-16 max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
      <SeoHead
        title={`Pilgrim Testimonials | ${settingsData?.settings?.brandName || 'Madina Travel'}`}
        description="Read reflections and reviews from families who traveled with Madina Travel and Tours."
      />

      <div className="p-8 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15">
        <p className="text-xs font-semibold text-[#0F5132]">Verified Families &amp; Groups</p>
        <h1 className="font-serif-display text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
          Pilgrim Testimonials
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {(data?.items || []).map((item) => (
          <blockquote
            key={item._id}
            className="p-6 rounded-2xl bg-white/95 border border-[#0F5132]/15 flex flex-col justify-between gap-5"
          >
            <div>
              <div className="flex items-center gap-1 text-[#C9A227] mb-3">
                {Array.from({ length: item.rating }).map((_, idx) => (
                  <Star key={idx} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">“{item.quote}”</p>
            </div>
            <footer className="pt-4 border-t border-slate-100 text-xs text-slate-600">
              <strong className="block text-sm text-slate-900">{item.pilgrimName}</strong>
              <span>
                {item.location}
                {item.travelMonth ? ` · ${item.travelMonth}` : ''}
              </span>
              {item.packageTitle ? <span className="block text-[#0F5132] mt-1">{item.packageTitle}</span> : null}
            </footer>
          </blockquote>
        ))}
      </div>
    </div>
  );
}
