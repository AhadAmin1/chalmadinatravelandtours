import { HOTLINK_IMAGES, OFFICE_INFO } from '../data/pilgrimageData';
import { SafeImage } from './SafeImage';

interface BrandMarkProps {
  compact?: boolean;
  darkSurface?: boolean;
}

export function BrandMark({ compact = false, darkSurface = false }: BrandMarkProps) {
  return (
    <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
      {/* Official Chal Madina Logo */}
      <img
        src="/images/logo.png"
        alt="Chal Madina Travel & Tours"
        className={`${
          compact ? 'w-9 h-9' : 'w-11 h-11'
        } object-contain rounded-xl bg-white/95 p-0.5 border border-emerald-700/20 shadow-xs shrink-0`}
      />

      <div className="flex flex-col min-w-0">
        <div className="flex items-baseline gap-1 leading-none">
          <span
            className={`font-headline-sm text-[15px] sm:text-[17px] font-extrabold tracking-tight whitespace-nowrap ${
              darkSurface ? 'text-white' : 'text-[#142454]'
            }`}
          >
            CHAL
          </span>
          <span
            className={`font-headline-sm text-[15px] sm:text-[17px] font-extrabold tracking-tight whitespace-nowrap ${
              darkSurface ? 'text-emerald-300' : 'text-secondary'
            }`}
          >
            MADINA
          </span>
        </div>
        {!compact && (
          <span
            className={`text-[10px] font-bold uppercase tracking-[0.14em] whitespace-nowrap mt-1 ${
              darkSurface ? 'text-emerald-200/85' : 'text-slate-500'
            }`}
          >
            The Name of Trust · {OFFICE_INFO.licenseNumber}
          </span>
        )}
      </div>
    </div>
  );
}

export function OfficialBannerShowcase() {
  return (
    <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
      <SafeImage
        src={HOTLINK_IMAGES.officialBanner}
        alt="Chal Madina Travel & Tours Official Banner — GL-4678, DTS, FBR, TAAP, IATA & Partner Airlines"
        className="w-full h-auto object-cover"
      />
    </div>
  );
}
