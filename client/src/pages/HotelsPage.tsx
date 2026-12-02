import { useState } from 'react';
import { MapPin, Star } from 'lucide-react';
import { useHotels, useServices, useSiteSettings } from '../hooks/usePublicData';
import { SeoHead } from '../components/common/SeoHead';
import { SafeMedia } from '../components/common/SafeMedia';
import { ErrorBanner, PageSkeleton } from '../components/common/States';

const CITIES = ['all', 'Makkah', 'Madinah'];

export function HotelsPage() {
  const [city, setCity] = useState('all');
  const { data: settingsData } = useSiteSettings();
  const { data: hotelsData, isLoading, error, refetch } = useHotels({ city });
  const { data: servicesData } = useServices();

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorBanner message={error.message} onRetry={() => refetch()} />;

  return (
    <div className="relative z-10 pt-28 pb-16 max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
      <SeoHead
        title={`Hotels & Services | ${settingsData?.settings?.brandName || 'Madina Travel'}`}
        description="Vetted 4-star and 5-star hotels near Masjid al-Haram in Makkah and Masjid an-Nabawi in Madinah."
      />

      <div className="p-8 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0F5132]">Haram Proximity Stays</p>
          <h1 className="font-serif-display text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
            Makkah &amp; Madinah Partner Hotels
          </h1>
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-white rounded-xl border border-slate-200">
          {CITIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCity(c)}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                city === c ? 'bg-[#0F5132] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {c === 'all' ? 'All Cities' : c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {(hotelsData?.items || []).map((hotel) => (
          <article
            key={hotel._id}
            className="rounded-2xl bg-white/95 border border-[#0F5132]/15 overflow-hidden hover:shadow-md transition-all flex flex-col"
          >
            <div className="aspect-[16/10] overflow-hidden">
              <SafeMedia
                src={hotel.images?.[0]?.url}
                alt={hotel.images?.[0]?.alt || hotel.name}
                hint={`${hotel.city} ${hotel.name}`}
              />
            </div>
            <div className="p-6 space-y-3 flex-1">
              <div className="flex items-center justify-between text-xs text-[#0F5132] font-semibold">
                <span>{hotel.city}</span>
                <span className="inline-flex items-center gap-1 text-[#C9A227]">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  {hotel.starRating}-Star
                </span>
              </div>
              <h2 className="font-serif-display text-2xl font-bold text-slate-900">{hotel.name}</h2>
              {hotel.distanceFromHaram ? (
                <p className="text-xs text-slate-600 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0F5132]" />
                  {hotel.distanceFromHaram}
                </p>
              ) : null}
              <p className="text-sm text-slate-600 leading-relaxed">{hotel.description}</p>
              {hotel.amenities && hotel.amenities.length > 0 ? (
                <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                  {hotel.amenities.join(' · ')}
                </p>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      {servicesData?.items && servicesData.items.length > 0 ? (
        <section className="p-8 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15 space-y-6">
          <h2 className="font-serif-display text-3xl font-bold text-slate-900">Pilgrimage Ground Services</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {servicesData.items.map((svc, idx) => (
              <div key={svc._id} className="p-5 rounded-xl bg-white border border-slate-200 space-y-2">
                <h3 className="font-serif-display text-xl font-bold text-[#0F5132]">
                  0{idx + 1}. {svc.title}
                </h3>
                <p className="text-sm text-slate-600">{svc.description || svc.shortDescription}</p>
                {svc.features && svc.features.length > 0 ? (
                  <p className="text-xs text-slate-500 pt-1">{svc.features.join(' · ')}</p>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
