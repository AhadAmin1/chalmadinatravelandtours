import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import {
  AEO_FAQS,
  AIRLINE_PARTNERS,
  DEFAULT_HOME_PAGE_CONTENT,
  HOTLINK_IMAGES,
  INITIAL_REVIEWS,
  OFFICE_INFO,
  PILGRIMAGE_PIPELINE_STEPS,
  UMRAH_PACKAGES,
  ZIYARAT_DESTINATIONS,
  type DepartureHub,
  type HomePageContent,
  type PackageTier,
  type PilgrimReview,
  type RoomSharing,
  type RoutePath,
  type SeoConfig,
  type SeoFaqItem,
  type UmrahPackage,
  type ZiyaratDestination,
} from '../data/pilgrimageData';
import {
  POPULAR_FLIGHT_ROUTES,
  type PopularFlightRoute,
} from '../data/sastaticketData';
import { submitPublicReview } from '../services/firestoreService';
import {
  buildQuotationReceiptData,
  formatPkr,
  getStoredPromoDeals,
  PROMO_DEALS_UPDATED_EVENT,
} from '../utils/pilgrimageLogic';
import { PackageCard } from './PackageCard';
import { SafeImage } from './SafeImage';
import { CountUp } from './ui/count-up';
import {
  BlurFadeText,
  FadeInView,
  StaggerGrid,
  StaggerItem,
} from './ui/motion-primitives';
import { Pipeline } from './ui/pipeline';
import { ReceiptPrinter } from './ui/receipt-printer';
import { ShaderCard } from './ui/shader-card';

export interface SearchCriteriaPayload {
  category: string;
  tier: PackageTier;
  departureHub: DepartureHub;
  departureDate: string;
  travelers: number;
  flightDestination?: 'ALL' | 'JED' | 'MED' | 'LHE' | 'ISB' | 'KHI' | 'DXB';
  flightTripMode?: 'one-way' | 'round-trip';
  hotelCity?: string;
  busFromCity?: string;
  busToCity?: string;
  tourDestination?: string;
}

interface HomeViewProps {
  packages?: UmrahPackage[];
  reviews?: PilgrimReview[];
  seoConfig?: SeoConfig;
  homepageContent?: HomePageContent;
  onNavigate: (route: RoutePath) => void;
  onSearchJourney: (criteria: SearchCriteriaPayload) => void;
  onViewPackage: (pkg: UmrahPackage) => void;
  onCustomizePackage: (pkg: UmrahPackage) => void;
  onOpenHajjDossier: () => void;
  onSelectZiyarat: (dest: ZiyaratDestination) => void;
  onSelectAirline: (airline: string) => void;
  onSelectPopularRoute?: (route: PopularFlightRoute) => void;
}

type SearchTabMode = 'umrah' | 'flights' | 'hotels' | 'buses' | 'tours' | 'tracker';

const SEARCH_TABS: { id: SearchTabMode; label: string; icon: string }[] = [
  { id: 'umrah', label: 'Umrah', icon: 'mosque' },
  { id: 'flights', label: 'Flights', icon: 'flight_takeoff' },
  { id: 'hotels', label: 'Hotels', icon: 'hotel' },
  { id: 'buses', label: 'Buses', icon: 'directions_bus' },
  { id: 'tours', label: 'Tours', icon: 'public' },
  { id: 'tracker', label: 'Manage Booking', icon: 'qr_code_scanner' },
];

const HOME_TIER_TABS: { value: 'featured' | Exclude<PackageTier, 'all'>; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'economy', label: 'Economy With Food' },
  { value: 'family', label: 'Standard & Family' },
  { value: 'executive', label: '5-Star Luxury' },
];

const OTA_QUICK_SERVICES: {
  route: RoutePath;
  icon: string;
  tag: string;
  title: string;
  description: string;
}[] = [
  {
    route: 'flight-ticketing',
    icon: 'airline_seat_recline_extra',
    tag: 'Live PNRs',
    title: 'Domestic, Saudi & UAE Flights',
    description: 'Compare PIA, Saudia, AirSial, FlyJinnah & Emirates with interactive seat picker.',
  },
  {
    route: 'hotels',
    icon: 'hotel',
    tag: 'Best Rates',
    title: 'Hotels & Haram-Front Stays',
    description: 'Book Clock Tower Makkah, Madinah, Karachi, Lahore, Islamabad & Dubai stays.',
  },
  {
    route: 'buses',
    icon: 'directions_bus',
    tag: 'Intercity Bus',
    title: 'Daewoo & Faisal Movers E-Tickets',
    description: 'Reserve intercity bus seats across Pakistan with 10% off via promo BUS10.',
  },
  {
    route: 'custom-builder',
    icon: 'tune',
    tag: 'Custom Umrah',
    title: 'Build Your Own Umrah',
    description: 'Pick Makkah/Madinah nights, hotel tier, meals & transport with live PKR totals.',
  },
  {
    route: 'international-tours',
    icon: 'luggage',
    tag: 'Global Holidays',
    title: 'International Family Tours',
    description: 'Curated Dubai, Turkey, Baku, Thailand, Singapore & Malaysia holiday packages.',
  },
  {
    route: 'hajj-services',
    icon: 'workspace_premium',
    tag: 'Hajj 1447 AH',
    title: 'Non-Shifting VIP Hajj',
    description: 'Maktab A+ Mina tents, Haramain rail, and Ulama guidance under GL-4678.',
  },
];

export function HomeView({
  packages = UMRAH_PACKAGES,
  reviews = INITIAL_REVIEWS,
  seoConfig,
  homepageContent = DEFAULT_HOME_PAGE_CONTENT,
  onNavigate,
  onSearchJourney,
  onViewPackage,
  onCustomizePackage,
  onOpenHajjDossier,
  onSelectZiyarat,
  onSelectAirline,
  onSelectPopularRoute,
}: HomeViewProps) {
  const [searchTab, setSearchTab] = useState<SearchTabMode>('umrah');
  const [category, setCategory] = useState('umrah-economy');
  const [departureHub, setDepartureHub] = useState<Exclude<DepartureHub, 'ALL'>>('KHI');
  const [flightDest, setFlightDest] = useState<'JED' | 'MED' | 'LHE' | 'ISB' | 'DXB'>('JED');
  const [flightTripType, setFlightTripType] = useState<'round-trip' | 'one-way'>('round-trip');
  const [hotelCity, setHotelCity] = useState('Makkah');
  const [busFromCity, setBusFromCity] = useState('Karachi');
  const [busToCity, setBusToCity] = useState('Lahore');
  const [tourDestination, setTourDestination] = useState('Dubai');
  const [departureDate, setDepartureDate] = useState('2026-12-23');
  const [dateError, setDateError] = useState('');
  const [travelers, setTravelers] = useState(2);
  const [copiedPromo, setCopiedPromo] = useState<string | null>(null);
  const [promoDeals, setPromoDeals] = useState(() => getStoredPromoDeals());

  const [homeTierTab, setHomeTierTab] = useState<'featured' | Exclude<PackageTier, 'all'>>('featured');

  // Thermal Receipt Printer State
  const [quotePkgId, setQuotePkgId] = useState<string>(packages[0]?.id || UMRAH_PACKAGES[0].id);
  const [quoteSharing, setQuoteSharing] = useState<RoomSharing>('sharing');
  const [quotePax, setQuotePax] = useState<number>(2);
  const [quoteGuestName, setQuoteGuestName] = useState<string>('');
  const [quotePrintCount, setQuotePrintCount] = useState<number>(1);
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);

  // Public Leave-a-Review Form State
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [revName, setRevName] = useState('');
  const [revLocation, setRevLocation] = useState('');
  const [revPackage, setRevPackage] = useState(packages[0]?.title || '15-Day Winter / Rajab Umrah');
  const [revRating, setRevRating] = useState(5);
  const [revQuote, setRevQuote] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revNotice, setRevNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const syncPromoDeals = () => setPromoDeals(getStoredPromoDeals());
    window.addEventListener(PROMO_DEALS_UPDATED_EVENT, syncPromoDeals);
    window.addEventListener('storage', syncPromoDeals);
    return () => {
      window.removeEventListener(PROMO_DEALS_UPDATED_EVENT, syncPromoDeals);
      window.removeEventListener('storage', syncPromoDeals);
    };
  }, []);

  const selectedQuotePkg =
    packages.find((p) => p.id === quotePkgId) || packages[0] || UMRAH_PACKAGES[0];
  const liveReceipt = buildQuotationReceiptData(selectedQuotePkg, quotePax, quoteSharing, {
    customerName: quoteGuestName || 'Valued Pilgrim',
    referenceCode: `CM-QTE-${String(quotePrintCount + 4677).padStart(4, '0')}`,
  });

  const displayedPackages =
    homeTierTab === 'featured'
      ? packages.filter((p) => p.featured).slice(0, 3)
      : packages.filter((p) => p.tier === homeTierTab).slice(0, 3);

  let faqs: SeoFaqItem[] = AEO_FAQS;
  if (seoConfig?.faqsJson) {
    try {
      const parsed = JSON.parse(seoConfig.faqsJson);
      if (Array.isArray(parsed) && parsed.length > 0) faqs = parsed;
    } catch {
      // Fallback to defaults
    }
  }

  const ensureValidDate = () => {
    if (!departureDate.trim()) {
      setDateError('Please choose a departure date.');
      return false;
    }
    setDateError('');
    return true;
  };

  const handleFindJourney = () => {
    if (!ensureValidDate()) return;

    if (searchTab === 'flights') {
      onSearchJourney({
        category: 'flights',
        tier: 'all',
        departureHub,
        departureDate,
        travelers,
        flightDestination: flightDest,
        flightTripMode: flightTripType,
      });
      return;
    }

    if (searchTab === 'hotels') {
      onSearchJourney({
        category: 'hotels',
        tier: 'all',
        departureHub,
        departureDate,
        travelers,
        hotelCity,
      });
      return;
    }

    if (searchTab === 'buses') {
      onSearchJourney({
        category: 'buses',
        tier: 'all',
        departureHub,
        departureDate,
        travelers,
        busFromCity,
        busToCity,
      });
      return;
    }

    if (searchTab === 'tours') {
      onSearchJourney({
        category: 'international-tours',
        tier: 'all',
        departureHub,
        departureDate,
        travelers,
        tourDestination,
      });
      return;
    }

    if (searchTab === 'tracker') {
      onSearchJourney({
        category: 'pnr-tracker',
        tier: 'all',
        departureHub,
        departureDate,
        travelers,
      });
      return;
    }

    let tier: PackageTier = 'all';
    if (category === 'umrah-executive') tier = 'executive';
    if (category === 'umrah-economy') tier = 'economy';

    onSearchJourney({
      category,
      tier,
      departureHub,
      departureDate,
      travelers,
    });
  };

  return (
    <div className="flex flex-col w-full bg-white text-slate-900 selection:bg-secondary selection:text-white">
      {/* 1. CLEAN MINIMALIST FASTRAVEL HERO WITH BACKGROUND IMAGE */}
      <section className="relative w-full overflow-hidden pt-16 pb-28 lg:pt-24 lg:pb-32 border-b border-slate-100">
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none select-none">
          <SafeImage
            src={HOTLINK_IMAGES.heroHaram}
            alt=""
            priority
            className="w-full h-full object-cover object-center opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-white/75 via-white/65 to-white" />
        </div>

        <div className="max-w-4xl mx-auto px-gutter relative z-10 flex flex-col items-center text-center gap-5">
          <img
            src="/images/hero-brand-logo.png"
            alt="Chal Madina Travel & Tours — GL-4678"
            className="w-full max-w-[420px] sm:max-w-[560px] lg:max-w-[620px] h-auto object-contain drop-shadow-md mb-1"
          />

          <BlurFadeText
            as="h1"
            text={homepageContent.headline}
            className="font-display-lg text-xl sm:text-3xl lg:text-[34px] lg:leading-[42px] font-extrabold tracking-tight text-[#142454] text-balance"
          />

          <p className="text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed">
            {homepageContent.description}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold tracking-wider text-secondary/90">
            <span>Chal Madina Travel &amp; Tours</span>
            <span aria-hidden="true">·</span>
            <span>The Name of Trust</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{OFFICE_INFO.licenseNumber}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-sm font-semibold text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[17px]">verified</span>
              <span>4 Baray Umray · 23 Dec Winter Batch</span>
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-slate-300">
              |
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[17px]">restaurant</span>
              <span>10 Days 5-Dish Buffet Food</span>
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-slate-300">
              |
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[17px]">airline_seat_recline_extra</span>
              <span>Live Cabin Seat Picker</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('custom-builder')}
              className="px-7 py-3.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
            >
              <span>{homepageContent.primaryCtaLabel}</span>
              <span className="material-symbols-outlined text-[18px]">tune</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('international-tours')}
              className="px-6 py-3.5 rounded-xl bg-white hover:bg-emerald-50/60 border border-slate-200 text-[#142454] text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px] text-secondary">public</span>
              <span>{homepageContent.secondaryCtaLabel}</span>
            </button>
            <button
              type="button"
              onClick={onOpenHajjDossier}
              className="px-4 py-3 text-sm font-semibold text-secondary hover:text-[#142454] transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>{homepageContent.hajjCtaLabel}</span>
              <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. MINIMALIST FASTRAVEL SEARCH BANNER (whileInView Fade-In & Slide-Up) */}
      <section className="max-w-6xl mx-auto px-gutter w-full -mt-14 relative z-20 mb-14" id="inquiry-panel">
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.05 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="w-full bg-white rounded-2xl p-6 sm:p-8 shadow-[0_12px_36px_-8px_rgba(15,23,42,0.08),0_4px_12px_-4px_rgba(5,108,77,0.05)] border border-slate-200/90"
        >
          {/* Segmented Booking Mode Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-100">
            <div
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100/85 border border-slate-200/70"
              role="tablist"
              aria-label="Fastravel Booking Search Categories"
            >
              {SEARCH_TABS.map((tab) => {
                const isActive = searchTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setSearchTab(tab.id);
                      setDateError('');
                    }}
                    className={`px-4 py-2 rounded-lg text-xs sm:text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-secondary text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#142454]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">{tab.icon}</span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="text-xs font-medium text-slate-500 hidden md:flex items-center gap-2">
              <span>DTS</span>
              <span aria-hidden="true">·</span>
              <span>FBR</span>
              <span aria-hidden="true">·</span>
              <span>TAAP</span>
              <span aria-hidden="true">·</span>
              <span>IATA ({OFFICE_INFO.licenseNumber})</span>
            </div>
          </div>

          {/* Uniform h-12 Search Inputs Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
            {searchTab === 'umrah' && (
              <div className="lg:col-span-4 flex flex-col gap-1.5">
                <label htmlFor="hero-category" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px] text-secondary">mosque</span>
                  <span>Umrah &amp; Pilgrimage Category</span>
                </label>
                <div className="relative">
                  <select
                    id="hero-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-12 appearance-none truncate bg-slate-50/70 focus:bg-white border border-slate-200 px-3.5 pr-9 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/25 focus:border-secondary cursor-pointer transition-colors"
                  >
                    <option value="umrah-economy">15D Winter / Rajab Umrah (Economy With Food)</option>
                    <option value="umrah-executive">Umrah Executive (5-Star Clock Tower)</option>
                    <option value="custom-umrah">Custom Package Designer (Build Your Own)</option>
                    <option value="hajj-vip">Hajj VIP Non-Shifting (Maktab A+)</option>
                    <option value="ziyarat-delegation">Ziyarat Delegation (Taif · Badr · Iraq)</option>
                  </select>
                  <span className="material-symbols-outlined absolute right-3 top-3 text-slate-400 pointer-events-none text-[20px]">
                    expand_more
                  </span>
                </div>
              </div>
            )}

            {searchTab === 'flights' && (
              <>
                <div className="lg:col-span-2 flex flex-col gap-1.5">
                  <label htmlFor="flight-dest" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px] text-secondary">flight_land</span>
                    <span>Destination</span>
                  </label>
                  <select
                    id="flight-dest"
                    value={flightDest}
                    onChange={(e) =>
                      setFlightDest(e.target.value as 'JED' | 'MED' | 'LHE' | 'ISB' | 'DXB')
                    }
                    className="w-full h-12 bg-slate-50/70 focus:bg-white border border-slate-200 px-3.5 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/25 focus:border-secondary cursor-pointer transition-colors"
                  >
                    <option value="JED">Jeddah (JED)</option>
                    <option value="MED">Madinah (MED)</option>
                    <option value="LHE">Lahore (LHE)</option>
                    <option value="ISB">Islamabad (ISB)</option>
                    <option value="DXB">Dubai (DXB)</option>
                  </select>
                </div>
                <div className="lg:col-span-2 flex flex-col gap-1.5">
                  <label htmlFor="flight-trip" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px] text-secondary">sync_alt</span>
                    <span>Trip Type</span>
                  </label>
                  <select
                    id="flight-trip"
                    value={flightTripType}
                    onChange={(e) => setFlightTripType(e.target.value as 'round-trip' | 'one-way')}
                    className="w-full h-12 bg-slate-50/70 focus:bg-white border border-slate-200 px-3.5 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/25 focus:border-secondary cursor-pointer transition-colors"
                  >
                    <option value="round-trip">Round-Trip</option>
                    <option value="one-way">One-Way</option>
                  </select>
                </div>
              </>
            )}

            {searchTab === 'hotels' && (
              <div className="lg:col-span-4 flex flex-col gap-1.5">
                <label htmlFor="hotel-city" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px] text-secondary">hotel</span>
                  <span>Hotel City</span>
                </label>
                <select
                  id="hotel-city"
                  value={hotelCity}
                  onChange={(e) => setHotelCity(e.target.value)}
                  className="w-full h-12 bg-slate-50/70 focus:bg-white border border-slate-200 px-3.5 rounded-xl text-sm font-medium text-slate-900"
                >
                  <option value="Makkah">Makkah (Haram &amp; Clock Tower)</option>
                  <option value="Madinah">Madinah (Masjid Nabawi)</option>
                  <option value="Karachi">Karachi</option>
                  <option value="Lahore">Lahore</option>
                  <option value="Islamabad">Islamabad</option>
                  <option value="Skardu">Skardu (Northern Areas)</option>
                  <option value="Dubai">Dubai (Downtown)</option>
                </select>
              </div>
            )}

            {searchTab === 'buses' && (
              <>
                <div className="lg:col-span-2 flex flex-col gap-1.5">
                  <label htmlFor="bus-from-home" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px] text-secondary">directions_bus</span>
                    <span>From City</span>
                  </label>
                  <select
                    id="bus-from-home"
                    value={busFromCity}
                    onChange={(e) => setBusFromCity(e.target.value)}
                    className="w-full h-12 bg-slate-50/70 focus:bg-white border border-slate-200 px-3 rounded-xl text-sm font-medium text-slate-900"
                  >
                    <option value="Karachi">Karachi</option>
                    <option value="Lahore">Lahore</option>
                    <option value="Islamabad">Islamabad</option>
                  </select>
                </div>
                <div className="lg:col-span-2 flex flex-col gap-1.5">
                  <label htmlFor="bus-to-home" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px] text-secondary">location_on</span>
                    <span>To City</span>
                  </label>
                  <select
                    id="bus-to-home"
                    value={busToCity}
                    onChange={(e) => setBusToCity(e.target.value)}
                    className="w-full h-12 bg-slate-50/70 focus:bg-white border border-slate-200 px-3 rounded-xl text-sm font-medium text-slate-900"
                  >
                    <option value="Lahore">Lahore</option>
                    <option value="Islamabad">Islamabad</option>
                    <option value="Multan">Multan</option>
                    <option value="Peshawar">Peshawar</option>
                    <option value="Faisalabad">Faisalabad</option>
                  </select>
                </div>
              </>
            )}

            {searchTab === 'tours' && (
              <div className="lg:col-span-4 flex flex-col gap-1.5">
                <label htmlFor="tour-dest" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px] text-secondary">explore</span>
                  <span>Holiday Destination</span>
                </label>
                <div className="relative">
                  <select
                    id="tour-dest"
                    value={tourDestination}
                    onChange={(e) => setTourDestination(e.target.value)}
                    className="w-full h-12 appearance-none truncate bg-slate-50/70 focus:bg-white border border-slate-200 px-3.5 pr-9 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/25 focus:border-secondary cursor-pointer transition-colors"
                  >
                    <option value="Dubai">Dubai &amp; Abu Dhabi (5 Days · PKR 215,000)</option>
                    <option value="Thailand">Bangkok &amp; Pattaya (6 Days · PKR 198,000)</option>
                    <option value="Singapore">Singapore &amp; Malaysia (7 Days · PKR 325,000)</option>
                    <option value="Turkey">Istanbul &amp; Cappadocia (6 Days · PKR 285,000)</option>
                    <option value="Baku">Baku, Azerbaijan (5 Days · PKR 185,000)</option>
                  </select>
                  <span className="material-symbols-outlined absolute right-3 top-3 text-slate-400 pointer-events-none text-[20px]">
                    expand_more
                  </span>
                </div>
              </div>
            )}

            {searchTab === 'tracker' && (
              <div className="lg:col-span-4 flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px] text-secondary">verified_user</span>
                  <span>Verification Lookup</span>
                </span>
                <div className="h-12 bg-emerald-50/60 border border-emerald-200/80 px-3.5 rounded-xl text-xs sm:text-sm font-medium text-slate-800 flex items-center justify-between">
                  <span className="truncate">Ref: CM-UMR-23126</span>
                  <span className="text-xs font-semibold text-secondary shrink-0">PIN 3279</span>
                </div>
              </div>
            )}

            <div className="lg:col-span-2 flex flex-col gap-1.5">
              <label htmlFor="hero-hub" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[15px] text-secondary">location_city</span>
                <span>Departure Hub</span>
              </label>
              <div className="relative">
                <select
                  id="hero-hub"
                  value={departureHub}
                  onChange={(e) => setDepartureHub(e.target.value as Exclude<DepartureHub, 'ALL'>)}
                  className="w-full h-12 appearance-none bg-slate-50/70 focus:bg-white border border-slate-200 px-3.5 pr-9 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/25 focus:border-secondary cursor-pointer transition-colors"
                >
                  <option value="KHI">Karachi (KHI)</option>
                  <option value="LHE">Lahore (LHE)</option>
                  <option value="ISB">Islamabad (ISB)</option>
                  <option value="MUX">Multan (MUX)</option>
                </select>
                <span className="material-symbols-outlined absolute right-3 top-3 text-slate-400 pointer-events-none text-[20px]">
                  expand_more
                </span>
              </div>
            </div>

            <div className="lg:col-span-2 flex flex-col gap-1.5">
              <label htmlFor="hero-date" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[15px] text-secondary">calendar_today</span>
                <span>Departure Date</span>
              </label>
              <input
                id="hero-date"
                type="date"
                value={departureDate}
                onChange={(e) => {
                  setDepartureDate(e.target.value);
                  if (dateError) setDateError('');
                }}
                className={`w-full h-12 bg-slate-50/70 focus:bg-white border px-3.5 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/25 focus:border-secondary tabular-nums transition-colors ${
                  dateError ? 'border-red-400 bg-red-50/40' : 'border-slate-200'
                }`}
              />
            </div>

            <div className="lg:col-span-2 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[15px] text-secondary">group</span>
                <span>Travelers</span>
              </span>
              <div className="h-12 flex items-center bg-slate-50/70 border border-slate-200 px-2.5 rounded-xl justify-between">
                <button
                  type="button"
                  aria-label="Decrease travelers"
                  onClick={() => setTravelers((c) => Math.max(1, c - 1))}
                  className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 hover:border-secondary text-slate-800 flex items-center justify-center font-semibold transition-colors cursor-pointer"
                >
                  -
                </button>
                <span data-testid="hero-travelers-count" className="text-sm font-semibold text-slate-900 tabular-nums">
                  {travelers} Pax
                </span>
                <button
                  type="button"
                  aria-label="Increase travelers"
                  onClick={() => setTravelers((c) => Math.min(25, c + 1))}
                  className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 hover:border-secondary text-slate-800 flex items-center justify-center font-semibold transition-colors cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div className="lg:col-span-2">
              <button
                type="button"
                onClick={handleFindJourney}
                className="w-full h-12 px-4 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>
                  {searchTab === 'flights'
                    ? 'Search Flights'
                    : searchTab === 'hotels'
                      ? 'Find Hotels'
                      : searchTab === 'buses'
                        ? 'Find Buses'
                        : searchTab === 'tours'
                          ? 'Explore Tours'
                          : searchTab === 'tracker'
                            ? 'Manage Booking'
                            : 'Find Journey'}
                </span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </button>
            </div>
          </div>

          {dateError && (
            <p role="alert" className="text-xs font-semibold text-red-600 mt-3">
              {dateError}
            </p>
          )}
        </motion.div>
      </section>

      {/* 3. CLEAN 4-COLUMN TRUST METRICS STRIP */}
      <section className="max-w-7xl mx-auto px-gutter w-full pb-12">
        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <StaggerItem>
            <div className="rounded-2xl bg-slate-50/75 border border-slate-200/80 p-5 sm:p-6 flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-white border border-emerald-200/80 text-secondary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">verified_user</span>
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#142454] tabular-nums">
                  GL-<CountUp to={4678} noGrouping />
                </div>
                <div className="text-xs font-medium text-slate-600 mt-0.5">Govt. &amp; DTS Licensed</div>
              </div>
            </div>
          </StaggerItem>

          <StaggerItem>
            <div className="rounded-2xl bg-slate-50/75 border border-slate-200/80 p-5 sm:p-6 flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-white border border-emerald-200/80 text-secondary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">diversity_3</span>
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#142454] tabular-nums">
                  <CountUp to={25000} suffix="+" />
                </div>
                <div className="text-xs font-medium text-slate-600 mt-0.5">Pilgrims &amp; Families</div>
              </div>
            </div>
          </StaggerItem>

          <StaggerItem>
            <div className="rounded-2xl bg-slate-50/75 border border-slate-200/80 p-5 sm:p-6 flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-white border border-emerald-200/80 text-secondary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">airlines</span>
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#142454] tabular-nums">
                  <CountUp to={9} suffix=" Carriers" />
                </div>
                <div className="text-xs font-medium text-slate-600 mt-0.5">Direct Saudi &amp; Global</div>
              </div>
            </div>
          </StaggerItem>

          <StaggerItem>
            <div className="rounded-2xl bg-slate-50/75 border border-slate-200/80 p-5 sm:p-6 flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-white border border-emerald-200/80 text-secondary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">fact_check</span>
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#142454] tabular-nums">
                  <CountUp to={99.8} decimals={1} suffix="%" />
                </div>
                <div className="text-xs font-medium text-slate-600 mt-0.5">Saudi eVisa Approval</div>
              </div>
            </div>
          </StaggerItem>
        </StaggerGrid>
      </section>

      {/* 3B. SASTATICKET-STYLE BANK & SEASONAL PROMO DEALS + POPULAR ROUTES */}
      <FadeInView className="max-w-7xl mx-auto px-gutter w-full pb-12 flex flex-col gap-10">
        {promoDeals.length > 0 && (
        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-white to-slate-50 p-6 sm:p-7 flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-secondary">
                Exclusive Bank &amp; Seasonal Discounts
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#142454] mt-1">
                Save Instantly with Promo Codes
              </h2>
            </div>
            <span className="text-xs text-slate-600 font-medium">
              Click any code to copy &amp; apply at checkout
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {promoDeals.map((deal) => (
              <div
                key={deal.code}
                className="rounded-xl bg-white border border-slate-200 p-4 flex flex-col justify-between gap-3 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-secondary text-[10px] font-extrabold tracking-wider">
                      {deal.badge}
                    </span>
                    <span className="text-[11px] text-slate-500 font-semibold">
                      {deal.partnerTag}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#142454] mt-2">{deal.title}</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{deal.subtitle}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <code className="text-xs font-extrabold text-secondary tracking-wide">
                    {deal.code}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(deal.code).catch(() => {});
                      setCopiedPromo(deal.code);
                      window.setTimeout(() => setCopiedPromo(null), 2000);
                    }}
                    className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-secondary hover:text-white text-slate-800 text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    {copiedPromo === deal.code ? 'Copied!' : 'Copy Code'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
        )}

        {/* Popular Domestic & International Routes */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-secondary">
                Cheapest Daily Airfares · Pakistan, Saudi &amp; Dubai
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#142454] mt-1">
                Popular Flight Routes
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('flight-ticketing')}
              className="text-xs font-bold text-secondary hover:underline cursor-pointer self-start"
            >
              View All Domestic &amp; Saudi Flights →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {POPULAR_FLIGHT_ROUTES.map((route) => (
              <button
                key={route.id}
                type="button"
                onClick={() => {
                  if (onSelectPopularRoute) {
                    onSelectPopularRoute(route);
                  } else {
                    onNavigate('flight-ticketing');
                  }
                }}
                className="text-left rounded-2xl border border-slate-200 bg-white hover:border-secondary p-4 sm:p-5 flex items-center justify-between gap-3 transition-colors cursor-pointer group"
              >
                <div className="min-w-0">
                  <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 text-secondary text-[10px] font-bold uppercase mb-1.5">
                    {route.tag}
                  </span>
                  <div className="text-base font-extrabold text-[#142454] group-hover:text-secondary transition-colors">
                    {route.fromCity} ({route.fromCode}) → {route.toCity} ({route.toCode})
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{route.airlineHint}</div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[11px] text-slate-500 block">{route.tripLabel}</span>
                  <strong className="text-base font-extrabold text-secondary tabular-nums">
                    {formatPkr(route.startingFarePkr)}
                  </strong>
                </div>
              </button>
            ))}
          </div>
        </div>
      </FadeInView>

      {/* 4. SIMPLIFIED UMRAH PACKAGES (whileInView Fade-In & Slide-Up Cards) */}
      <section className="max-w-7xl mx-auto px-gutter w-full py-14 lg:py-20" id="packages">
        <FadeInView className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
              Winter Vacation &amp; Rajab Departures
            </span>
            <h2 className="text-3xl sm:text-4xl text-[#142454] font-extrabold mt-2 tracking-tight text-balance">
              Featured Umrah Packages
            </h2>
            <p className="text-slate-600 text-sm sm:text-base mt-1.5 max-w-xl">
              Clear tier pricing with verified Makkah &amp; Madinah hotels, buffet meals, and 4 Baray Umray.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100/90 border border-slate-200/80 rounded-xl"
              role="group"
              aria-label="Filter home Umrah packages"
            >
              {HOME_TIER_TABS.map((tab) => {
                const isActive = homeTierTab === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setHomeTierTab(tab.value)}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-secondary text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#142454]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('umrah-packages')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-secondary hover:text-secondary text-[#142454] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>View All Packages</span>
              <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
            </button>
          </div>
        </FadeInView>

        <div
          className={`grid grid-cols-1 gap-8 ${
            displayedPackages.length === 1
              ? 'max-w-md mx-auto'
              : displayedPackages.length === 2
                ? 'md:grid-cols-2 max-w-5xl mx-auto'
                : 'md:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {displayedPackages.map((pkg, idx) => (
            <motion.div
              key={pkg.id}
              initial={prefersReduced ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.08 }}
              transition={{
                duration: 0.36,
                delay: prefersReduced ? 0 : idx * 0.06,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="h-full"
            >
              <PackageCard
                pkg={pkg}
                onViewDetails={onViewPackage}
                onCustomize={onCustomizePackage}
              />
            </motion.div>
          ))}
        </div>
      </section>

      {/* 5. QUICK SERVICES + PILGRIMAGE PIPELINE */}
      <section className="w-full bg-slate-50/75 border-y border-slate-200/80 py-14 lg:py-20">
        <div className="max-w-7xl mx-auto px-gutter flex flex-col gap-10">
          <FadeInView className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
                Complete Travel Portal · Umrah, Flights &amp; Tours
              </span>
              <h2 className="text-3xl sm:text-4xl text-[#142454] font-extrabold mt-2 tracking-tight">
                Everything Under One Roof
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pnr-tracker')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-secondary text-xs font-semibold text-[#142454] hover:text-secondary transition-colors cursor-pointer self-start"
            >
              <span className="material-symbols-outlined text-[17px] text-secondary">qr_code_2</span>
              <span>Track PNR &amp; eVisa Status</span>
            </button>
          </FadeInView>

          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {OTA_QUICK_SERVICES.map((svc) => (
              <StaggerItem key={svc.route}>
                <button
                  type="button"
                  onClick={() => onNavigate(svc.route)}
                  className="w-full h-full text-left rounded-2xl bg-white border border-slate-200/90 hover:border-secondary p-6 flex flex-col justify-between gap-5 cursor-pointer group transition-colors"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-secondary flex items-center justify-center group-hover:bg-secondary group-hover:text-white transition-colors">
                        <span className="material-symbols-outlined text-[22px]">{svc.icon}</span>
                      </span>
                      <span className="text-xs font-medium text-secondary">
                        {svc.tag}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#142454] group-hover:text-secondary transition-colors">
                      {svc.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {svc.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-semibold text-secondary">
                    <span>Open Portal</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </div>
                </button>
              </StaggerItem>
            ))}
          </StaggerGrid>

          <FadeInView delay={0.05}>
            <Pipeline
              steps={PILGRIMAGE_PIPELINE_STEPS}
              actionLabel="Start Custom Builder"
              onStepAction={() => onNavigate('custom-builder')}
            />
          </FadeInView>
        </div>
      </section>

      {/* 6. INSTANT THERMAL VOUCHER PRINTER STUDIO */}
      <section id="quotation-printer" className="scroll-mt-24 w-full bg-white py-14 lg:py-20">
        <div className="max-w-7xl mx-auto px-gutter grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <FadeInView className="lg:col-span-6 flex flex-col gap-6">
            <div>
              <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
                Transparent PKR Breakdown · Instant Voucher
              </span>
              <h2 className="text-3xl sm:text-4xl text-[#142454] font-extrabold mt-2 tracking-tight text-balance">
                Print Your Pilgrimage Quotation Receipt
              </h2>
              <p className="text-base text-slate-600 mt-2 leading-relaxed">
                Select Economy With Food, Standard Walking, or 5-Star Executive packages to generate
                an itemized thermal PKR quotation receipt instantly.
              </p>
            </div>

            <div className="bg-slate-50/75 border border-slate-200/90 rounded-2xl p-6 sm:p-7 flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="printer-package-select" className="text-xs font-semibold text-[#142454]">
                  Select Umrah Package
                </label>
                <select
                  id="printer-package-select"
                  value={quotePkgId}
                  onChange={(e) => {
                    setQuotePkgId(e.target.value);
                    setQuotePrintCount((c) => c + 1);
                  }}
                  className="w-full h-12 bg-white border border-slate-200 px-3.5 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/25 focus:border-secondary cursor-pointer"
                >
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.durationLabel})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#142454]">Room Sharing</span>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-white border border-slate-200 rounded-xl h-12">
                    {(
                      [
                        { id: 'sharing', label: '5-Bed' },
                        { id: 'quad', label: 'Quad' },
                        { id: 'triple', label: 'Triple' },
                        { id: 'twin', label: '2-Bed' },
                      ] as { id: RoomSharing; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`printer-tier-${opt.id}`}
                        onClick={() => {
                          setQuoteSharing(opt.id);
                          setQuotePrintCount((c) => c + 1);
                        }}
                        className={`rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          quoteSharing === opt.id
                            ? 'bg-secondary text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#142454]">Pilgrim Count</span>
                  <div className="h-12 flex items-center justify-between bg-white border border-slate-200 px-3 rounded-xl">
                    <button
                      type="button"
                      aria-label="Decrease quotation pilgrims"
                      onClick={() => {
                        setQuotePax((n) => Math.max(1, n - 1));
                        setQuotePrintCount((c) => c + 1);
                      }}
                      className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200/80 hover:border-secondary text-slate-900 font-semibold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="text-sm font-semibold text-slate-900 tabular-nums">
                      {quotePax} Pax
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quotation pilgrims"
                      onClick={() => {
                        setQuotePax((n) => Math.min(15, n + 1));
                        setQuotePrintCount((c) => c + 1);
                      }}
                      className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200/80 hover:border-secondary text-slate-900 font-semibold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-end">
                <div className="flex-1 flex flex-col gap-1.5">
                  <label htmlFor="printer-guest-name" className="text-xs font-semibold text-[#142454]">
                    Pilgrim Name on Voucher (Optional)
                  </label>
                  <input
                    id="printer-guest-name"
                    type="text"
                    value={quoteGuestName}
                    onChange={(e) => setQuoteGuestName(e.target.value)}
                    placeholder="e.g., Haji Muhammad Usman"
                    className="w-full h-12 bg-white border border-slate-200 px-3.5 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/25 focus:border-secondary"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setQuotePrintCount((c) => c + 1)}
                  className="h-12 px-6 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 shadow-sm whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px]">print</span>
                  <span>Print Thermal Voucher</span>
                </button>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-sm">
                <span className="font-medium text-slate-600">Estimated Total Quote:</span>
                <strong className="text-lg text-secondary font-extrabold tabular-nums">
                  {liveReceipt.totalAmount}
                </strong>
              </div>
            </div>
          </FadeInView>

          <FadeInView delay={0.05} className="lg:col-span-6 flex justify-center">
            <ReceiptPrinter
              title={liveReceipt.title}
              subtitle={liveReceipt.subtitle}
              referenceCode={liveReceipt.referenceCode}
              customerName={liveReceipt.customerName}
              items={liveReceipt.items}
              totalLabel={liveReceipt.totalLabel}
              totalAmount={liveReceipt.totalAmount}
              footerNote={liveReceipt.footerNote}
              printTriggerKey={`${quotePkgId}-${quoteSharing}-${quotePax}-${quotePrintCount}`}
            />
          </FadeInView>
        </div>
      </section>

      {/* 7. CLEAN REVIEWS GRID + LEAVE A REVIEW + ZIYARAT HIGHLIGHTS + PARTNER AIRLINES */}
      <FadeInView className="max-w-7xl mx-auto px-gutter w-full py-14 lg:py-16 border-t border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
              Verified Reviews
            </span>
            <h2 className="text-3xl sm:text-4xl text-[#142454] font-extrabold mt-2 tracking-tight text-balance">
              Words From Blessed Pilgrims
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setReviewFormOpen((prev) => !prev);
              setRevNotice(null);
            }}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-secondary hover:text-secondary text-[#142454] text-xs font-semibold transition-colors cursor-pointer self-start"
          >
            <span className="material-symbols-outlined text-[17px]">rate_review</span>
            <span>{reviewFormOpen ? 'Close Review Form' : 'Leave a Review'}</span>
          </button>
        </div>

        {revNotice && (
          <div
            role={revNotice.type === 'error' ? 'alert' : 'status'}
            className={`mb-6 p-4 rounded-xl border text-xs sm:text-sm font-medium ${
              revNotice.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            {revNotice.text}
          </div>
        )}

        {reviewFormOpen && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (revSubmitting) return;
              setRevSubmitting(true);
              setRevNotice(null);
              try {
                await submitPublicReview({
                  name: revName,
                  location: revLocation,
                  packageTitle: revPackage,
                  rating: revRating,
                  quote: revQuote,
                });
                setRevName('');
                setRevLocation('');
                setRevQuote('');
                setRevRating(5);
                setReviewFormOpen(false);
                setRevNotice({
                  type: 'success',
                  text: 'JazakAllah Khair! Your review was submitted and will appear once approved by our Admin.',
                });
              } catch (err) {
                setRevNotice({
                  type: 'error',
                  text:
                    err instanceof Error
                      ? err.message
                      : 'Unable to submit review right now. Please try again.',
                });
              } finally {
                setRevSubmitting(false);
              }
            }}
            className="mb-8 p-6 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4"
            noValidate
          >
            <div>
              <label htmlFor="pub-rev-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Your Full Name
              </label>
              <input
                id="pub-rev-name"
                type="text"
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                placeholder="e.g., Muhammad Salman & Family"
                required
                className="w-full h-11 bg-white border border-slate-200 px-3.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-secondary"
              />
            </div>
            <div>
              <label htmlFor="pub-rev-loc" className="block text-xs font-semibold text-slate-700 mb-1">
                City / Batch
              </label>
              <input
                id="pub-rev-loc"
                type="text"
                value={revLocation}
                onChange={(e) => setRevLocation(e.target.value)}
                placeholder="e.g., Gulshan-e-Iqbal, Karachi · Winter Umrah"
                required
                className="w-full h-11 bg-white border border-slate-200 px-3.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-secondary"
              />
            </div>
            <div>
              <label htmlFor="pub-rev-pkg" className="block text-xs font-semibold text-slate-700 mb-1">
                Package or Service
              </label>
              <input
                id="pub-rev-pkg"
                type="text"
                value={revPackage}
                onChange={(e) => setRevPackage(e.target.value)}
                placeholder="15-Day Winter / Rajab Umrah"
                className="w-full h-11 bg-white border border-slate-200 px-3.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-secondary"
              />
            </div>
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1">Star Rating</span>
              <div className="h-11 bg-white border border-slate-200 rounded-xl px-3 flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRevRating(star)}
                    aria-label={`Rate ${star} stars`}
                    className={`text-lg cursor-pointer transition-transform hover:scale-110 ${
                      star <= revRating ? 'text-amber-500' : 'text-slate-300'
                    }`}
                  >
                    ★
                  </button>
                ))}
                <span className="ml-auto text-xs font-semibold text-slate-600 tabular-nums">
                  {revRating} / 5
                </span>
              </div>
            </div>
            <div className="md:col-span-2">
              <label htmlFor="pub-rev-quote" className="block text-xs font-semibold text-slate-700 mb-1">
                Your Experience
              </label>
              <textarea
                id="pub-rev-quote"
                rows={3}
                value={revQuote}
                onChange={(e) => setRevQuote(e.target.value)}
                placeholder="Share your feedback about visa processing, hotels, transport, or Muallim support..."
                required
                className="w-full bg-white border border-slate-200 p-3.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-secondary"
              />
            </div>
            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={revSubmitting}
                className="px-6 py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                {revSubmitting ? 'Submitting...' : 'Submit Review for Approval'}
              </button>
            </div>
          </form>
        )}

        {(() => {
          const published = (reviews.length > 0 ? reviews : INITIAL_REVIEWS).filter(
            (r) => r.status === 'published'
          );
          const visibleReviews = (published.length > 0 ? published : INITIAL_REVIEWS).slice(0, 6);
          return (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {visibleReviews.map((review) => {
                const stars = Math.max(1, Math.min(5, Math.round(review.rating || 5)));
                return (
                  <article
                    key={review.id || review.name}
                    className="p-6 sm:p-7 rounded-2xl bg-slate-50/75 border border-slate-200/80 flex flex-col justify-between gap-6"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-secondary">
                        <span
                          className="text-amber-500 tracking-wider"
                          aria-label={`${stars} out of 5 stars`}
                        >
                          {'★'.repeat(stars)}
                          {'☆'.repeat(5 - stars)}
                        </span>
                        <span className="text-slate-500 font-medium truncate">
                          {review.packageTitle || 'Verified Pilgrim'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        &ldquo;{review.quote}&rdquo;
                      </p>
                    </div>
                    <div className="flex items-center gap-3.5 pt-4 border-t border-slate-200/80">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-secondary flex items-center justify-center text-sm font-bold shrink-0">
                        {review.initials}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm text-[#142454] font-bold truncate">{review.name}</h3>
                        <span className="text-xs text-slate-500 block truncate">
                          {review.location}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          );
        })()}
      </FadeInView>

      <FadeInView className="max-w-7xl mx-auto px-gutter w-full py-12 lg:py-16 border-t border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
              Guided Heritage Trails · Makkah · Madinah · Taif · Badr
            </span>
            <h2 className="text-3xl sm:text-4xl text-[#142454] font-extrabold mt-2 tracking-tight text-balance">
              Walk Through Prophetic History
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ziyarat-groups')}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-secondary hover:text-secondary text-[#142454] text-xs font-semibold transition-colors cursor-pointer self-start"
          >
            <span>Explore All Landmarks</span>
            <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {ZIYARAT_DESTINATIONS.slice(0, 3).map((spot) => (
            <button
              key={spot.id}
              type="button"
              onClick={() => onSelectZiyarat(spot)}
              className="text-left rounded-2xl overflow-hidden bg-white border border-slate-200/90 hover:border-secondary transition-colors flex flex-col cursor-pointer"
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
              <div className="p-6 flex flex-col gap-2 flex-1">
                <h3 className="text-lg text-[#142454] font-bold">{spot.name}</h3>
                <p className="text-slate-600 line-clamp-2 text-sm leading-relaxed">{spot.shortDesc}</p>
              </div>
            </button>
          ))}
        </div>

        {/* All 9 Official Airline Partners */}
        <div className="mt-12 pt-8 border-t border-slate-200/80">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <span className="text-xs font-semibold uppercase tracking-widest text-slate-500">
              Official Partner Airlines (Click to View Fares &amp; Select Seats)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {AIRLINE_PARTNERS.map((airline) => (
                <button
                  key={airline}
                  type="button"
                  onClick={() => onSelectAirline(airline)}
                  className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 hover:border-secondary hover:bg-secondary hover:text-white text-xs font-semibold text-[#142454] transition-colors cursor-pointer"
                >
                  {airline}
                </button>
              ))}
            </div>
          </div>
        </div>
      </FadeInView>

      {/* 8. FAQ ACCORDION */}
      <FadeInView className="max-w-7xl mx-auto px-gutter w-full py-12 lg:py-16">
        <div className="rounded-2xl bg-slate-50/75 border border-slate-200/80 p-6 sm:p-10 flex flex-col gap-7">
          <div>
            <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
              Verified Pilgrimage Answers
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#142454] mt-2">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="flex flex-col gap-3">
            {faqs.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={item.question} className="rounded-xl bg-white border border-slate-200/90 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-semibold text-base text-[#142454] cursor-pointer"
                  >
                    <span>{item.question}</span>
                    <span className="material-symbols-outlined text-secondary shrink-0">
                      {isOpen ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm sm:text-base text-slate-600 leading-relaxed border-t border-slate-100 pt-4">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </FadeInView>

      {/* 9. CLEAN GREEN & WHITE CONCIERGE BANNER */}
      <section
        className="w-full bg-gradient-to-br from-emerald-50/75 via-white to-emerald-50/50 border-t border-slate-200/80 py-14 lg:py-20"
        id="contact-banner"
      >
        <div className="max-w-7xl mx-auto px-gutter grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <FadeInView className="lg:col-span-7 flex flex-col gap-5">
            <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
              Visit Our Ayesha Manzil Head Office
            </span>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#142454] leading-tight tracking-tight text-balance">
              Let&apos;s Plan Your Sacred Journey Together
            </h2>
            <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
              December Winter / Rajab Umrah bookings, custom family itineraries, international tours,
              or airline ticketing—speak directly with our Karachi advisors.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={`${OFFICE_INFO.whatsappHref}?text=${encodeURIComponent(
                  'Salam Chal Madina, I would like to book the 15-Day Winter Umrah / flight seats.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-3.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-sm"
              >
                <span className="material-symbols-outlined text-[18px]">chat</span>
                <span>Connect on WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="px-6 py-3.5 rounded-xl bg-white hover:bg-emerald-50/60 border border-slate-200 text-[#142454] text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>Send Inquiry Online</span>
              </button>
            </div>
          </FadeInView>

          <FadeInView delay={0.05} className="lg:col-span-5">
            <ShaderCard variant="light" innerClassName="p-7 flex flex-col gap-6">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200/80 text-secondary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[24px]">apartment</span>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#142454]">Head Office Karachi</h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {OFFICE_INFO.companyName} · {OFFICE_INFO.licenseNumber}
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-3 text-sm text-slate-700">
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-secondary text-[20px] shrink-0 mt-0.5">
                    location_on
                  </span>
                  <span>{OFFICE_INFO.address}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-secondary text-[20px] shrink-0">
                    call
                  </span>
                  <span className="tabular-nums font-semibold text-[#142454]">
                    {OFFICE_INFO.phoneSecondary}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-secondary text-[20px] shrink-0">
                    mail
                  </span>
                  <span>{OFFICE_INFO.email}</span>
                </div>
              </div>
              <a
                href={`https://maps.google.com/?q=${encodeURIComponent(OFFICE_INFO.address)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold text-center block transition-colors shadow-sm"
              >
                Get Directions to Naimat Center
              </a>
            </ShaderCard>
          </FadeInView>
        </div>
      </section>
    </div>
  );
}
