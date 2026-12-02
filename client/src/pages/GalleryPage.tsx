import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { X } from 'lucide-react';
import { useGallery, useSiteSettings } from '../hooks/usePublicData';
import { SeoHead } from '../components/common/SeoHead';
import { SafeMedia } from '../components/common/SafeMedia';
import { ErrorBanner, PageSkeleton } from '../components/common/States';
import type { GalleryItem } from '../types/api';

const GALLERY_CATEGORIES = ['all', 'umrah', 'hajj', 'ziyarat', 'hotels'];

export function GalleryPage() {
  const [category, setCategory] = useState('all');
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null);
  const headerRef = useRef<HTMLDivElement>(null);

  const { data: settingsData } = useSiteSettings();
  const { data, isLoading, error, refetch } = useGallery({ category });

  useEffect(() => {
    const el = headerRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.to(el, {
        y: -18,
        ease: 'none',
        scrollTrigger: {
          trigger: el,
          start: 'top 90%',
          end: 'bottom top',
          scrub: true,
        },
      });
    }, el);
    return () => ctx.revert();
  }, []);

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorBanner message={error.message} onRetry={() => refetch()} />;

  return (
    <div className="relative z-10 pt-28 pb-16 max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
      <SeoHead
        title={`Sacred Gallery | ${settingsData?.settings?.brandName || 'Madina Travel'}`}
        description="Reflections from Masjid al-Haram, Masjid an-Nabawi, historical Ziyarat landmarks, and partner hotels."
      />

      <div
        ref={headerRef}
        className="p-8 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div>
          <p className="text-xs font-semibold text-[#0F5132]">Sanctuaries &amp; Landmarks</p>
          <h1 className="font-serif-display text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
            Sacred Moments Gallery
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white rounded-xl border border-slate-200">
          {GALLERY_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium capitalize transition-colors ${
                category === c ? 'bg-[#0F5132] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {(data?.items || []).map((item) => (
          <button
            key={item._id}
            type="button"
            onClick={() => setLightbox(item)}
            className="text-left group rounded-2xl bg-white/95 border border-[#0F5132]/15 overflow-hidden hover:shadow-md transition-all"
          >
            <div className="aspect-[4/3] overflow-hidden">
              <SafeMedia
                src={item.image?.url}
                alt={item.image?.alt || item.title}
                hint={`${item.category} ${item.title}`}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            </div>
            <div className="p-4 space-y-1">
              <p className="text-xs font-medium text-[#0F5132] capitalize">{item.category}</p>
              <h2 className="font-serif-display text-lg font-bold text-slate-900">{item.title}</h2>
              {item.caption ? <p className="text-xs text-slate-600 line-clamp-2">{item.caption}</p> : null}
            </div>
          </button>
        ))}
      </div>

      {lightbox ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.title}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-w-3xl w-full rounded-2xl overflow-hidden bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close image preview"
              onClick={() => setLightbox(null)}
              className="absolute top-3 right-3 z-10 w-10 h-10 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-black"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="aspect-[16/10] bg-slate-900">
              <SafeMedia
                src={lightbox.image?.url}
                alt={lightbox.image?.alt || lightbox.title}
                hint={lightbox.category}
              />
            </div>
            <div className="p-5">
              <h3 className="font-serif-display text-2xl font-bold text-slate-900">{lightbox.title}</h3>
              {lightbox.caption ? <p className="text-sm text-slate-600 mt-1">{lightbox.caption}</p> : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
