import { HOTLINK_IMAGES, OFFICE_INFO } from '../data/pilgrimageData';
import { SafeImage } from './SafeImage';

interface BrandMarkProps {
  compact?: boolean;
  darkSurface?: boolean;
}

export function BrandMark({ compact = false, darkSurface = false }: BrandMarkProps) {
  return (
    <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
      {/* Official Chal Madina Emblem: Geometric Mihrab Dome, Crescent & Ascending Flight Arc */}
      <svg
        viewBox="0 0 48 48"
        className={compact ? 'w-9 h-9 shrink-0' : 'w-10 h-10 shrink-0'}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="cm-emblem-bg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#056c4d" />
            <stop offset="100%" stopColor="#034934" />
          </linearGradient>
          <linearGradient id="cm-gold-wing" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#fbbf24" />
          </linearGradient>
        </defs>

        {/* Rounded Square Seal */}
        <rect
          x="2"
          y="2"
          width="44"
          height="44"
          rx="12"
          fill={darkSurface ? '#064e3b' : 'url(#cm-emblem-bg)'}
          stroke={darkSurface ? '#34d399' : '#04543c'}
          strokeWidth="1.2"
        />

        {/* Sacred Dome & Minaret Silhouette */}
        <path
          d="M24 9.5C24 9.5 32.5 16.2 32.5 23.6C32.5 28.1 28.8 31.6 24 31.6C19.2 31.6 15.5 28.1 15.5 23.6C15.5 16.2 24 9.5 24 9.5Z"
          fill="#ffffff"
          fillOpacity="0.96"
        />
        <path
          d="M24 14.8C24 14.8 28.2 18.6 28.2 23.4C28.2 26 26.3 28 24 28C21.7 28 19.8 26 19.8 23.4C19.8 18.6 24 14.8 24 14.8Z"
          fill="#056c4d"
        />

        {/* Subtle Crescent Accent */}
        <circle cx="24" cy="22.8" r="1.6" fill="#fbbf24" />

        {/* Ascending Flight Wing Trail */}
        <path
          d="M10 31.5C16.5 24.2 25.5 17.5 36.5 14"
          stroke="url(#cm-gold-wing)"
          strokeWidth="2.3"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M33.6 11.4L39.6 13.2L35.4 17.4Z" fill="#fbbf24" />

        {/* Ground Horizon Bar */}
        <rect x="12" y="34.8" width="24" height="3.2" rx="1.6" fill="#ffffff" fillOpacity="0.92" />
      </svg>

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
