import { useRef, useState } from 'react';
import {
  OFFICE_INFO,
  ZIYARAT_DESTINATIONS,
  type ZiyaratDestination,
} from '../data/pilgrimageData';
import { SafeImage } from './SafeImage';
import { BlurFadeText, FadeInView } from './ui/motion-primitives';

interface ZiyaratGroupsViewProps {
  initialSelected?: ZiyaratDestination | null;
  onBookCustomZiyarat: () => void;
}

type RegionFilter = 'ALL' | ZiyaratDestination['region'];

const REGIONS: RegionFilter[] = ['ALL', 'Madinah', 'Makkah', 'Taif', 'Iraq & Jordan'];

export function ZiyaratGroupsView({
  initialSelected,
  onBookCustomZiyarat,
}: ZiyaratGroupsViewProps) {
  const [region, setRegion] = useState<RegionFilter>('ALL');
  const [activeDest, setActiveDest] = useState<ZiyaratDestination>(
    initialSelected || ZIYARAT_DESTINATIONS[0]
  );
  const dossierRef = useRef<HTMLDivElement>(null);

  const visibleDestinations =
    region === 'ALL'
      ? ZIYARAT_DESTINATIONS
      : ZIYARAT_DESTINATIONS.filter((d) => d.region === region);

  const handleSelectSpot = (spot: ZiyaratDestination) => {
    setActiveDest(spot);
    dossierRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="flex flex-col w-full bg-white text-slate-900">
      {/* Clean Banner */}
      <section className="w-full bg-emerald-50/45 border-b border-slate-200/80 py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-gutter flex flex-col gap-3">
          <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
            Guided Spiritual Excursions · Authenticated Seerah Narration
          </span>
          <BlurFadeText
            as="h1"
            text="Ziyarat Groups & Sacred Heritage Trails"
            className="font-display-lg text-3xl sm:text-5xl text-[#142454] font-extrabold max-w-3xl tracking-tight text-balance"
          />
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
            Experience the historic valleys of Makkah, Madinah, Taif, and Iraq &amp; Jordan with
            knowledgeable scholars, Nusuk Rawdah permit coordination, and private AC coaches.
          </p>
        </div>
      </section>

      {/* Active Landmark Deep-Dive Spotlight */}
      <FadeInView className="max-w-7xl mx-auto px-gutter w-full pt-10">
        <div
          ref={dossierRef}
          className="bg-white rounded-2xl overflow-hidden shadow-xs border border-slate-200 grid grid-cols-1 lg:grid-cols-12 items-stretch"
        >
          <div className="lg:col-span-5 relative min-h-[280px] bg-slate-100">
            <SafeImage
              src={activeDest.imageUrl}
              alt={activeDest.imageAlt}
              className="w-full h-full object-cover"
            />
            <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-white/95 text-[#142454] text-xs font-semibold shadow-xs">
              {activeDest.region}
            </span>
          </div>
          <div className="lg:col-span-7 p-6 lg:p-8 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-secondary uppercase tracking-wider">
                Sacred Site Dossier
              </span>
              <h2 className="text-2xl text-[#142454] font-bold">{activeDest.name}</h2>
              <p className="text-sm text-slate-700 leading-relaxed">{activeDest.fullHistory}</p>
              <p className="text-sm text-slate-600 leading-relaxed">
                {activeDest.spiritualSignificance}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm">
              <div>
                <span className="text-xs font-semibold text-secondary block">
                  Recommended Visit Window
                </span>
                <span className="text-slate-900 font-medium">{activeDest.recommendedTime}</span>
              </div>
              <div>
                <span className="text-xs font-semibold text-secondary block">
                  Ground Transport
                </span>
                <span className="text-slate-900 font-medium">{activeDest.transportIncluded}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onBookCustomZiyarat}
                className="px-5 py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Include in My Pilgrimage
              </button>
              <a
                href={`${OFFICE_INFO.whatsappHref}?text=${encodeURIComponent(
                  `Salam, I would like Ziyarat group details for ${activeDest.name}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-900 text-sm font-semibold hover:bg-slate-200/80 transition-colors"
              >
                Ask Scholar Desk on WhatsApp
              </a>
            </div>
          </div>
        </div>
      </FadeInView>

      {/* Filter & All Destinations */}
      <section className="max-w-7xl mx-auto px-gutter w-full py-12 lg:py-16">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
          <h2 className="text-2xl text-[#142454] font-bold tracking-tight">
            Explore Sacred Landmarks
          </h2>
          <div
            className="flex flex-wrap gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl"
            role="group"
            aria-label="Filter Ziyarat by region"
          >
            {REGIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setRegion(item)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  region === item
                    ? 'bg-secondary text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item === 'ALL' ? 'All Regions' : item}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleDestinations.map((spot) => {
            const isActive = spot.id === activeDest.id;
            return (
              <button
                key={spot.id}
                type="button"
                onClick={() => handleSelectSpot(spot)}
                className={`text-left rounded-2xl overflow-hidden bg-white flex flex-col border transition-colors cursor-pointer ${
                  isActive
                    ? 'border-secondary ring-2 ring-secondary/15 shadow-sm'
                    : 'border-slate-200 hover:border-secondary/60'
                }`}
              >
                <div className="relative h-48 w-full overflow-hidden bg-slate-100">
                  <SafeImage
                    src={spot.imageUrl}
                    alt={spot.imageAlt}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/95 text-[#142454] text-xs font-semibold">
                    {spot.region}
                  </span>
                </div>
                <div className="p-6 flex flex-col gap-2">
                  <h3 className="text-base text-[#142454] font-bold">{spot.name}</h3>
                  <p className="text-slate-600 text-sm leading-relaxed">{spot.shortDesc}</p>
                  <span className="text-secondary text-xs font-semibold inline-flex items-center gap-1 pt-1">
                    Read Historical Dossier
                    <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
