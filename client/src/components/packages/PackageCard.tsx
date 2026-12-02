import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SafeMedia } from '../common/SafeMedia';
import type { PackageItem } from '../../types/api';

interface PackageCardProps {
  pkg: PackageItem;
  featuredWide?: boolean;
}

export function PackageCard({ pkg, featuredWide = false }: PackageCardProps) {
  const cover = pkg.images?.[0];
  const durationLabel = pkg.duration?.label || `${pkg.duration?.nights || 0} Nights / ${pkg.duration?.days || 1} Days`;
  const nextOpenDate = (pkg.departureDates || []).find((d) => !d.isPast && d.status !== 'Closed');

  return (
    <article
      className={`group rounded-2xl bg-white/95 border border-[#0F5132]/15 overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-1 flex ${
        featuredWide ? 'flex-col md:flex-row items-stretch' : 'flex-col'
      }`}
    >
      <div className={featuredWide ? 'md:w-1/2 aspect-[16/10] md:aspect-auto min-h-[260px] overflow-hidden' : 'aspect-[4/3] overflow-hidden'}>
        <SafeMedia
          src={cover?.url}
          alt={cover?.alt || pkg.title}
          hint={`${pkg.category} ${pkg.title}`}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />
      </div>

      <div className={`p-6 flex flex-col justify-between gap-4 ${featuredWide ? 'md:w-1/2 md:p-8' : 'flex-1'}`}>
        <div className="space-y-3">
          {/* Unboxed clean typographic metadata (no pill badges) */}
          <p className="text-xs font-medium text-[#0F5132] tracking-wide">
            {pkg.category.charAt(0).toUpperCase() + pkg.category.slice(1)}
            <span aria-hidden="true" className="mx-2 text-slate-400">·</span>
            <span>{durationLabel}</span>
            {nextOpenDate ? (
              <>
                <span aria-hidden="true" className="mx-2 text-slate-400">·</span>
                <span className="text-slate-600">{nextOpenDate.status}</span>
              </>
            ) : null}
          </p>

          <h3 className={`font-serif-display font-bold text-slate-900 leading-snug ${featuredWide ? 'text-2xl sm:text-3xl' : 'text-xl'}`}>
            <Link to={`/packages/${pkg.slug}`} className="hover:text-[#0F5132] transition-colors">
              {pkg.title}
            </Link>
          </h3>

          {pkg.shortDescription ? (
            <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">{pkg.shortDescription}</p>
          ) : null}

          {pkg.hotels && pkg.hotels.length > 0 ? (
            <p className="text-xs text-slate-500 pt-1">
              Stays: {pkg.hotels.map((h) => `${h.name} (${h.city})`).join(' · ')}
            </p>
          ) : null}
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
          <div>
            <span className="block text-[11px] text-slate-500">Starting per pilgrim</span>
            <span className="font-serif-display text-2xl font-bold text-[#0F5132] tabular-nums">
              {pkg.currency} {pkg.price.toLocaleString('en-US')}
            </span>
          </div>

          <Link
            to={`/packages/${pkg.slug}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            View Itinerary
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
