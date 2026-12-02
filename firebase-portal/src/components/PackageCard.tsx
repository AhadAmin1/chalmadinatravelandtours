import { OFFICE_INFO, type UmrahPackage } from '../data/pilgrimageData';
import { formatPkr } from '../utils/pilgrimageLogic';
import { SafeImage } from './SafeImage';
import { ShaderCard } from './ui/shader-card';

interface PackageCardProps {
  pkg: UmrahPackage;
  onViewDetails: (pkg: UmrahPackage) => void;
  onCustomize?: (pkg: UmrahPackage) => void;
}

export function PackageCard({ pkg, onViewDetails, onCustomize }: PackageCardProps) {
  const whatsappText = encodeURIComponent(
    `Salam Chal Madina, I am interested in ${pkg.title} (${pkg.durationLabel})`
  );

  const startingPrice =
    pkg.defaultSharingLabel.toLowerCase().includes('5-bed') && pkg.basePriceSharingPkr
      ? pkg.basePriceSharingPkr
      : pkg.defaultSharingLabel === 'Twin sharing'
        ? pkg.basePriceTwinPkr
        : pkg.basePriceQuadPkr;

  const tierIcon =
    pkg.tier === 'executive'
      ? 'workspace_premium'
      : pkg.tier === 'economy'
        ? 'savings'
        : 'family_restroom';

  return (
    <ShaderCard
      variant="light"
      intensity={0.85}
      className="h-full shadow-xs hover:shadow-md transition-shadow"
      innerClassName="flex flex-col justify-between h-full p-6"
    >
      <article className="flex flex-col h-full justify-between gap-5">
        <div className="flex flex-col gap-4">
          {/* Package Thumbnail */}
          <div className="relative h-44 -mx-6 -mt-6 overflow-hidden bg-slate-100 border-b border-slate-100">
            <SafeImage
              src={pkg.imageUrl}
              alt={pkg.imageAlt}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
            <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 text-emerald-800 text-xs font-bold shadow-xs">
              <span className="material-symbols-outlined text-[15px] text-secondary">
                {tierIcon}
              </span>
              <span>{pkg.badgeText}</span>
            </div>
            <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-xs font-semibold tabular-nums">
              {pkg.durationLabel}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
              {pkg.title}
            </h3>
            {pkg.departureDateLabel && (
              <div className="text-xs font-semibold text-amber-700 flex items-center gap-1.5 tabular-nums">
                <span className="material-symbols-outlined text-[15px]">calendar_month</span>
                <span>
                  {pkg.departureDateLabel}
                  {pkg.returnDateLabel ? ` → ${pkg.returnDateLabel}` : ''}
                </span>
              </div>
            )}
          </div>

          {/* Concise bulleted list highlighting key hotel amenities & features */}
          <ul className="flex flex-col gap-2 pt-2 border-t border-slate-100 text-xs sm:text-sm text-slate-700">
            <li className="flex items-start gap-2">
              <span className="material-symbols-outlined text-secondary text-[16px] shrink-0 mt-0.5">
                hotel
              </span>
              <span>
                <strong>Makkah:</strong> {pkg.makkahHotel} ({pkg.haramProximityLabel})
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="material-symbols-outlined text-secondary text-[16px] shrink-0 mt-0.5">
                location_city
              </span>
              <span>
                <strong>Madinah:</strong> {pkg.madinahHotel}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="material-symbols-outlined text-secondary text-[16px] shrink-0 mt-0.5">
                flight
              </span>
              <span>
                <strong>Flights:</strong> {pkg.flightLine} ({pkg.flightTag})
              </span>
            </li>
            {pkg.mealsIncludedLabel && (
              <li className="flex items-start gap-2 text-secondary font-semibold">
                <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">
                  restaurant
                </span>
                <span>{pkg.mealsIncludedLabel}</span>
              </li>
            )}
          </ul>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-xs text-slate-500 block">Starting From</span>
              <span className="text-xl font-extrabold text-secondary tabular-nums">
                {formatPkr(startingPrice)}
              </span>
              <span className="text-xs text-slate-500"> / {pkg.defaultSharingLabel}</span>
            </div>
            <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg tabular-nums">
              ★ {pkg.rating.toFixed(1)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onViewDetails(pkg)}
              className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold text-center transition-colors cursor-pointer"
            >
              Rates &amp; Details
            </button>
            {onCustomize ? (
              <button
                type="button"
                onClick={() => onCustomize(pkg)}
                className="py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-xs font-bold text-center transition-colors cursor-pointer shadow-xs"
              >
                Customize
              </button>
            ) : (
              <a
                href={`${OFFICE_INFO.whatsappHref}?text=${whatsappText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-xs font-bold text-center transition-colors flex items-center justify-center gap-1 shadow-xs"
              >
                <span className="material-symbols-outlined text-[16px]">chat</span>
                <span>WhatsApp</span>
              </a>
            )}
          </div>
        </div>
      </article>
    </ShaderCard>
  );
}
