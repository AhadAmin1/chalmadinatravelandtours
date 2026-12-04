import {
  HAJJ_SCHEMES,
  type DepartureHub,
  type FlightSchedule,
  type HajjScheme,
  type PackageTier,
  type PaymentMethod,
  type PaymentStatus,
  type RoomSharing,
  type UmrahPackage,
} from '../data/pilgrimageData';
import {
  PROMO_DEALS,
  type BusSchedule,
  type HotelListing,
  type PromoDeal,
} from '../data/sastaticketData';

export type PackageSortBy = 'featured' | 'price-asc' | 'price-desc' | 'proximity';
export type FlightSortBy = 'recommended' | 'cheapest' | 'fastest' | 'earliest';

export interface UmrahFilterCriteria {
  tier: PackageTier;
  departureHub: DepartureHub;
  maxPricePkr?: number;
  searchQuery?: string;
  sortBy: PackageSortBy;
}

export interface FlightFilterCriteria {
  departureHub: DepartureHub;
  destination: 'ALL' | 'JED' | 'MED' | 'LHE' | 'ISB' | 'KHI' | 'DXB';
  airline: string;
  tripMode?: 'one-way' | 'round-trip' | 'multi-city';
  cabinClass?: 'ALL' | 'Economy' | 'Premium Economy' | 'Business';
  flightType?: 'ALL' | 'Direct Non-Stop' | '1-Stop Express';
  region?: 'ALL' | 'saudi' | 'domestic' | 'uae';
  sortBy?: FlightSortBy;
}

export interface InquiryFormInput {
  fullName: string;
  phone: string;
  email: string;
  category: string;
  departureHub: string;
  departureDate: string;
  travelers: number;
  notes?: string;
}

export interface InquiryValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof InquiryFormInput, string>>;
}

export function formatPkr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `PKR ${safe.toLocaleString('en-US')}`;
}

export function normalizeAgentId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export function extractVerificationPin(phoneOrPassport: string): string {
  const digits = phoneOrPassport.replace(/\D/g, '');
  if (digits.length >= 4) {
    return digits.slice(-4);
  }
  return '3279';
}

export function calculatePackageTotal(
  pkg: UmrahPackage,
  travelers: number,
  sharing: RoomSharing
): { perPersonPkr: number; totalPkr: number; travelersCount: number } {
  const count = Math.max(1, Math.min(30, Math.floor(travelers) || 1));
  let perPersonPkr = pkg.basePriceQuadPkr;
  if (sharing === 'sharing') {
    perPersonPkr = pkg.basePriceSharingPkr ?? pkg.basePriceQuadPkr;
  } else if (sharing === 'triple') {
    perPersonPkr = pkg.basePriceTriplePkr;
  } else if (sharing === 'twin') {
    perPersonPkr = pkg.basePriceTwinPkr;
  }
  return {
    perPersonPkr,
    totalPkr: perPersonPkr * count,
    travelersCount: count,
  };
}

export interface CustomPackageInput {
  makkahNights: number;
  madinahNights: number;
  hotelTier: 'economy-shuttle' | 'standard-walking' | '5-star-frontline';
  sharing: RoomSharing;
  mealPlan: 'room-only' | 'breakfast' | 'two-meals-buffet';
  transportType: 'shared-coach' | 'haramain-rail' | 'vip-gmc';
  includeTaifZiyarat: boolean;
  includeBadrZiyarat: boolean;
  includeFlight: boolean;
  flightBaseFarePkr: number;
  travelers: number;
  seatSurchargeTotalPkr?: number;
}

export function calculateCustomPackagePricing(input: CustomPackageInput): {
  perPersonPkr: number;
  totalPkr: number;
  hotelNightlyPerPerson: number;
  visaAndGroundPkr: number;
  mealsTotalPerPerson: number;
  transportPerPerson: number;
  ziyaratPerPerson: number;
  flightPerPerson: number;
  totalDays: number;
} {
  const pax = Math.max(1, Math.min(30, Math.floor(input.travelers) || 1));
  const mNights = Math.max(2, Math.min(21, Math.floor(input.makkahNights) || 5));
  const mdNights = Math.max(2, Math.min(21, Math.floor(input.madinahNights) || 5));
  const totalNights = mNights + mdNights;
  const totalDays = totalNights + 1;

  const nightlyBaseMap = {
    'economy-shuttle': 6200,
    'standard-walking': 9800,
    '5-star-frontline': 22500,
  } as const;

  const sharingMultiplierMap: Record<RoomSharing, number> = {
    sharing: 0.9,
    quad: 1.0,
    triple: 1.18,
    twin: 1.42,
  };

  const hotelNightlyPerPerson = Math.round(
    nightlyBaseMap[input.hotelTier] * sharingMultiplierMap[input.sharing]
  );
  const accommodationPerPerson = hotelNightlyPerPerson * totalNights;

  const mealPerNight =
    input.mealPlan === 'two-meals-buffet' ? 3200 : input.mealPlan === 'breakfast' ? 1800 : 0;
  const mealsTotalPerPerson = mealPerNight * totalNights;

  const transportPerPerson =
    input.transportType === 'vip-gmc'
      ? Math.round(92000 / Math.min(4, pax))
      : input.transportType === 'haramain-rail'
        ? 26000
        : 12000;

  const ziyaratPerPerson =
    5500 + (input.includeTaifZiyarat ? 6500 : 0) + (input.includeBadrZiyarat ? 5000 : 0);

  const visaAndGroundPkr = 46500;
  const flightPerPerson = input.includeFlight ? Math.max(0, input.flightBaseFarePkr) : 0;

  const perPersonPkr =
    accommodationPerPerson +
    mealsTotalPerPerson +
    transportPerPerson +
    ziyaratPerPerson +
    visaAndGroundPkr +
    flightPerPerson;

  const totalPkr = perPersonPkr * pax + (input.seatSurchargeTotalPkr || 0);

  return {
    perPersonPkr,
    totalPkr,
    hotelNightlyPerPerson,
    visaAndGroundPkr,
    mealsTotalPerPerson,
    transportPerPerson,
    ziyaratPerPerson,
    flightPerPerson,
    totalDays,
  };
}

export function calculateSeatSurcharge(seats: string[]): number {
  let extra = 0;
  for (const seat of seats) {
    const rowMatch = /^(\d+)/.exec(seat.trim().toUpperCase());
    if (rowMatch) {
      const row = Number(rowMatch[1]);
      if (row >= 1 && row <= 4) {
        extra += 4500;
      }
    }
  }
  return extra;
}

export function filterUmrahPackages(
  packages: UmrahPackage[],
  criteria: UmrahFilterCriteria
): UmrahPackage[] {
  const query = (criteria.searchQuery ?? '').trim().toLowerCase();

  const filtered = packages.filter((pkg) => {
    if (pkg.isActive === false) return false;
    if (criteria.tier !== 'all' && pkg.tier !== criteria.tier) {
      return false;
    }
    if (criteria.departureHub !== 'ALL' && !pkg.departureHubs.includes(criteria.departureHub)) {
      return false;
    }
    if (criteria.maxPricePkr !== undefined && pkg.basePriceQuadPkr > criteria.maxPricePkr) {
      return false;
    }
    if (query.length > 0) {
      const haystack = `${pkg.title} ${pkg.makkahHotel} ${pkg.madinahHotel} ${pkg.summary}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (criteria.sortBy) {
      case 'price-asc':
        return (a.basePriceSharingPkr ?? a.basePriceQuadPkr) - (b.basePriceSharingPkr ?? b.basePriceQuadPkr);
      case 'price-desc':
        return b.basePriceQuadPkr - a.basePriceQuadPkr;
      case 'proximity':
        return a.distanceMeters - b.distanceMeters;
      case 'featured':
      default:
        if (a.featured !== b.featured) {
          return a.featured ? -1 : 1;
        }
        return a.distanceMeters - b.distanceMeters;
    }
  });
}

function parseDurationMinutes(duration: string): number {
  const hrs = Number(duration.match(/(\d+)\s*h/i)?.[1] || 0);
  const mins = Number(duration.match(/(\d+)\s*m/i)?.[1] || 0);
  return hrs * 60 + mins;
}

function parseDepartureMinutes(timeStr: string): number {
  const match = timeStr.match(/(\d{1,2}):(\d{2})/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function filterFlights(
  flights: FlightSchedule[],
  criteria: FlightFilterCriteria
): FlightSchedule[] {
  const filtered = flights.filter((flight) => {
    if (flight.isActive === false) return false;
    if (criteria.departureHub !== 'ALL' && flight.fromCode !== criteria.departureHub) {
      return false;
    }
    if (criteria.destination !== 'ALL' && flight.toCode !== criteria.destination) {
      return false;
    }
    if (criteria.region && criteria.region !== 'ALL') {
      const isSaudi = flight.toCode === 'JED' || flight.toCode === 'MED';
      const isUae = flight.toCode === 'DXB';
      const isDomestic = !isSaudi && !isUae;
      if (criteria.region === 'saudi' && !isSaudi) return false;
      if (criteria.region === 'uae' && !isUae) return false;
      if (criteria.region === 'domestic' && !isDomestic) return false;
    }
    if (criteria.airline !== 'ALL' && flight.airline.toLowerCase() !== criteria.airline.toLowerCase()) {
      return false;
    }
    if (
      criteria.cabinClass &&
      criteria.cabinClass !== 'ALL' &&
      flight.cabinClass &&
      flight.cabinClass !== criteria.cabinClass
    ) {
      return false;
    }
    if (
      criteria.flightType &&
      criteria.flightType !== 'ALL' &&
      flight.flightType !== criteria.flightType
    ) {
      return false;
    }
    if (
      criteria.tripMode === 'round-trip' &&
      flight.tripSupport === 'one-way'
    ) {
      return false;
    }
    return true;
  });

  if (!criteria.sortBy || criteria.sortBy === 'recommended') {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    if (criteria.sortBy === 'cheapest') {
      const aFare =
        criteria.tripMode === 'one-way'
          ? (a.oneWayFarePkr ?? Math.round(a.startingFarePkr * 0.56))
          : a.startingFarePkr;
      const bFare =
        criteria.tripMode === 'one-way'
          ? (b.oneWayFarePkr ?? Math.round(b.startingFarePkr * 0.56))
          : b.startingFarePkr;
      return aFare - bFare;
    }
    if (criteria.sortBy === 'fastest') {
      return parseDurationMinutes(a.duration) - parseDurationMinutes(b.duration);
    }
    return parseDepartureMinutes(a.departureTime) - parseDepartureMinutes(b.departureTime);
  });
}

export interface HotelFilterCriteria {
  city: string;
  minStars: 0 | 3 | 4 | 5;
  maxPricePkr: number;
  breakfastOnly?: boolean;
  freeCancellationOnly?: boolean;
  searchQuery?: string;
}

export function filterHotels(
  hotels: HotelListing[],
  criteria: HotelFilterCriteria
): HotelListing[] {
  const q = (criteria.searchQuery || '').trim().toLowerCase();
  return hotels.filter((hotel) => {
    if (criteria.city !== 'ALL' && hotel.city !== criteria.city) return false;
    if (criteria.minStars > 0 && hotel.stars < criteria.minStars) return false;
    if (hotel.pricePerNightPkr > criteria.maxPricePkr) return false;
    if (criteria.breakfastOnly && !hotel.breakfastIncluded) return false;
    if (criteria.freeCancellationOnly && !hotel.freeCancellation) return false;
    if (
      q &&
      !`${hotel.name} ${hotel.city} ${hotel.country} ${hotel.distanceLabel}`.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });
}

export interface BusFilterCriteria {
  fromCity: string;
  toCity: string;
  operator: string;
}

export function filterBuses(buses: BusSchedule[], criteria: BusFilterCriteria): BusSchedule[] {
  return buses.filter((bus) => {
    if (criteria.fromCity !== 'ALL' && bus.fromCity !== criteria.fromCity) return false;
    if (criteria.toCity !== 'ALL' && bus.toCity !== criteria.toCity) return false;
    if (criteria.operator !== 'ALL' && bus.operator !== criteria.operator) return false;
    return true;
  });
}

export interface PromoApplyResult {
  valid: boolean;
  deal?: PromoDeal;
  discountPkr: number;
  finalAmountPkr: number;
  message: string;
}

const PROMO_STORAGE_KEY = 'chal_madina_admin_promos_v1';
const PROMO_STORAGE_EVENT = 'chal-madina-admin-promos-updated';
const HAJJ_STORAGE_KEY = 'chal_madina_admin_hajj_schemes_v1';

export function getStoredPromoDeals(): PromoDeal[] {
  try {
    const raw = localStorage.getItem(PROMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PromoDeal[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  const has5k = PROMO_DEALS.some((d) => d.code === 'CHALMADINA5K');
  return has5k
    ? PROMO_DEALS
    : [
        {
          code: 'CHALMADINA5K',
          title: 'Chal Madina PKR 5,000 Off',
          subtitle: 'Flat PKR 5,000 instant discount for eligible client bookings.',
          partnerTag: 'Chal Madina',
          discountType: 'flat',
          value: 5000,
          minSpendPkr: 25000,
          maxDiscountPkr: 5000,
          category: 'all',
          validTill: '2026-12-31',
          badge: 'PKR 5,000 OFF',
        },
        ...PROMO_DEALS,
      ];
}

export function saveStoredPromoDeals(deals: PromoDeal[]): void {
  try {
    localStorage.setItem(PROMO_STORAGE_KEY, JSON.stringify(deals));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(PROMO_STORAGE_EVENT));
    }
  } catch {
    // ignore storage errors
  }
}

export const PROMO_DEALS_UPDATED_EVENT = PROMO_STORAGE_EVENT;

export function getStoredHajjSchemes(): HajjScheme[] {
  try {
    const raw = localStorage.getItem(HAJJ_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as HajjScheme[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return HAJJ_SCHEMES;
}

export function saveStoredHajjSchemes(schemes: HajjScheme[]): void {
  try {
    localStorage.setItem(HAJJ_STORAGE_KEY, JSON.stringify(schemes));
  } catch {
    // ignore storage errors
  }
}

export function applyPromoCode(
  rawCode: string,
  subtotalPkr: number,
  category: PromoDeal['category']
): PromoApplyResult {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return {
      valid: false,
      discountPkr: 0,
      finalAmountPkr: subtotalPkr,
      message: 'Enter a promo code to apply discount.',
    };
  }
  const deals = getStoredPromoDeals();
  const deal = deals.find((d) => d.code === code);
  if (!deal) {
    return {
      valid: false,
      discountPkr: 0,
      finalAmountPkr: subtotalPkr,
      message: 'This promo code is not active. Check the currently available offers.',
    };
  }
  if (deal.category !== 'all' && deal.category !== category) {
    return {
      valid: false,
      discountPkr: 0,
      finalAmountPkr: subtotalPkr,
      message: `${deal.code} is valid only for ${deal.category.toUpperCase()} bookings.`,
    };
  }
  if (subtotalPkr < deal.minSpendPkr) {
    return {
      valid: false,
      discountPkr: 0,
      finalAmountPkr: subtotalPkr,
      message: `Minimum spend of ${formatPkr(deal.minSpendPkr)} required for ${deal.code}.`,
    };
  }

  const rawDiscount =
    deal.discountType === 'flat' ? deal.value : Math.round((subtotalPkr * deal.value) / 100);
  const discountPkr = Math.min(rawDiscount, deal.maxDiscountPkr, subtotalPkr);
  return {
    valid: true,
    deal,
    discountPkr,
    finalAmountPkr: Math.max(0, subtotalPkr - discountPkr),
    message: `${deal.code} applied! You saved ${formatPkr(discountPkr)}.`,
  };
}

const DOMAIN_TYPO_SUGGESTIONS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahoo.co': 'yahoo.com',
  'hotmal.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
};

const BLOCKED_DISPOSABLE_DOMAINS = new Set([
  'test.com',
  'fake.com',
  'abc.com',
  'mailinator.com',
  'tempmail.com',
  '10minutemail.com',
  'guerrillamail.com',
  'yopmail.com',
]);

export function validateNewsletterEmail(email: string): { valid: boolean; error?: string } {
  const trimmed = email.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter an email address.' };
  }
  const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailPattern.test(trimmed) || trimmed.includes('..')) {
    return { valid: false, error: 'Please enter a valid, real email address (e.g. name@gmail.com).' };
  }
  const domain = trimmed.split('@')[1]?.toLowerCase() || '';
  if (DOMAIN_TYPO_SUGGESTIONS[domain]) {
    return {
      valid: false,
      error: `Invalid domain "${domain}". Did you mean @${DOMAIN_TYPO_SUGGESTIONS[domain]}?`,
    };
  }
  if (BLOCKED_DISPOSABLE_DOMAINS.has(domain)) {
    return {
      valid: false,
      error: 'Please enter a real email address (disposable or test domains are not accepted).',
    };
  }
  return { valid: true };
}

export function validatePhoneNumber(rawPhone: string): { valid: boolean; error?: string } {
  const trimmed = (rawPhone || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a valid WhatsApp or phone number.' };
  }
  if (/[^0-9+\-\s()]/.test(trimmed)) {
    return { valid: false, error: 'Phone number can only contain digits, +, spaces, or dashes.' };
  }

  const normalized = trimmed.replace(/[\s\-()]/g, '');
  if ((normalized.match(/\+/g) || []).length > 1 || (normalized.includes('+') && !normalized.startsWith('+'))) {
    return { valid: false, error: 'Invalid + country code placement in phone number.' };
  }

  const digits = normalized.replace(/^\+/, '');
  if (digits.length < 10 || digits.length > 15) {
    return { valid: false, error: 'Phone number must be between 10 and 15 digits (e.g. +92 312 2123279).' };
  }

  if (/^(\d)\1+$/.test(digits) || /(0123456789|1234567890|9876543210)/.test(digits)) {
    return { valid: false, error: 'Please enter a real, active phone or WhatsApp number.' };
  }

  if (digits.startsWith('03') && digits.length !== 11) {
    return { valid: false, error: 'Pakistani mobile number must be 11 digits (e.g. 03122123279).' };
  }
  if (digits.startsWith('923') && digits.length !== 12) {
    return { valid: false, error: 'Pakistani +92 mobile number must have 12 digits (e.g. +923122123279).' };
  }
  if ((digits.startsWith('03') || digits.startsWith('923')) && /0{7,}$/.test(digits)) {
    return { valid: false, error: 'Please enter a real, active phone or WhatsApp number.' };
  }

  return { valid: true };
}

export function validateInquiryForm(input: InquiryFormInput): InquiryValidationResult {
  const errors: Partial<Record<keyof InquiryFormInput, string>> = {};

  if (!input.fullName || input.fullName.trim().length < 2) {
    errors.fullName = 'Please enter your full name (at least 2 characters).';
  }

  const phoneCheck = validatePhoneNumber(input.phone || '');
  if (!phoneCheck.valid) {
    errors.phone = phoneCheck.error;
  }

  const emailCheck = validateNewsletterEmail(input.email || '');
  if (!emailCheck.valid) {
    errors.email = emailCheck.error;
  }

  if (!input.departureDate) {
    errors.departureDate = 'Please select an intended departure date.';
  }

  if (!Number.isFinite(input.travelers) || input.travelers < 1) {
    errors.travelers = 'At least 1 pilgrim is required.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function generateBookingReference(
  prefix: 'UMR' | 'HAJ' | 'FLT' | 'CON' | 'CUS',
  seedTime = Date.now()
): string {
  const code = String(seedTime % 100000).padStart(5, '0');
  return `CM-${prefix}-${code}`;
}

export interface PilgrimAuthInput {
  mode: 'login' | 'register';
  fullName?: string;
  phone?: string;
  email: string;
  password: string;
}

export interface PilgrimAuthValidation {
  valid: boolean;
  errors: Partial<Record<'fullName' | 'phone' | 'email' | 'password', string>>;
}

export function validatePilgrimAuthForm(input: PilgrimAuthInput): PilgrimAuthValidation {
  const errors: Partial<Record<'fullName' | 'phone' | 'email' | 'password', string>> = {};

  const emailCheck = validateNewsletterEmail(input.email || '');
  if (!emailCheck.valid) {
    errors.email = emailCheck.error;
  }

  if (!input.password || input.password.trim().length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  if (input.mode === 'register') {
    if (!input.fullName || input.fullName.trim().length < 2) {
      errors.fullName = 'Please enter your full name (as per passport).';
    }
    const phoneCheck = validatePhoneNumber(input.phone || '');
    if (!phoneCheck.valid) {
      errors.phone = phoneCheck.error;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateChatMessage(message: string): { valid: boolean; trimmed: string; error?: string } {
  const trimmed = message.trim();
  if (!trimmed) {
    return { valid: false, trimmed: '', error: 'Please type a question for the AI Concierge.' };
  }
  if (trimmed.length > 1500) {
    return { valid: false, trimmed, error: 'Message is too long (maximum 1,500 characters).' };
  }
  return { valid: true, trimmed };
}

export interface ReceiptLineItem {
  label: string;
  value: string;
}

export interface QuotationReceiptPayload {
  referenceCode: string;
  title: string;
  subtitle: string;
  customerName: string;
  items: ReceiptLineItem[];
  totalLabel: string;
  totalAmount: string;
  footerNote: string;
}

export function buildQuotationReceiptData(
  pkg: UmrahPackage,
  travelers: number,
  sharing: RoomSharing,
  options?: { customerName?: string; referenceCode?: string; departureDate?: string }
): QuotationReceiptPayload {
  const totals = calculatePackageTotal(pkg, travelers, sharing);
  const sharingLabel =
    sharing === 'sharing'
      ? 'Sharing (5-Bed)'
      : sharing === 'twin'
        ? 'Double / Twin Sharing'
        : sharing === 'triple'
          ? 'Triple Sharing'
          : 'Quad (4-Bed)';

  return {
    referenceCode: options?.referenceCode || `CM-QTE-${pkg.id.slice(0, 4).toUpperCase()}`,
    title: pkg.title,
    subtitle: `${pkg.durationLabel} · ${pkg.flightLine}`,
    customerName: options?.customerName?.trim() || 'Pilgrim Quotation',
    items: [
      { label: 'Makkah Stay', value: pkg.makkahHotel },
      { label: 'Madinah Stay', value: pkg.madinahHotel },
      { label: 'Occupancy', value: `${sharingLabel} (${totals.travelersCount} Pax)` },
      {
        label: 'Departure',
        value: options?.departureDate || pkg.departureDateLabel || pkg.nextDepartureDates[0] || 'Flexible',
      },
      { label: 'Rate / Pilgrim', value: formatPkr(totals.perPersonPkr) },
      { label: 'Inclusions', value: pkg.mealsIncludedLabel || 'eVisa + Transfers Included' },
    ],
    totalLabel: `TOTAL (${totals.travelersCount} PAX)`,
    totalAmount: formatPkr(totals.totalPkr),
    footerNote: 'Chal Madina Travel & Tours · GL-4678 · FB Area Block 7, Karachi',
  };
}

export function formatPaymentMethodLabel(method?: PaymentMethod): string {
  switch (method) {
    case 'wallet':
      return 'Pilgrim Wallet (PKR)';
    case 'raast_bank':
      return 'Official Bank Transfer';
    case 'jazzcash':
      return 'JazzCash Wallet';
    case 'easypaisa':
      return 'EasyPaisa Account';
    case 'card':
      return 'Visa / Mastercard Online';
    case 'office_cash':
    default:
      return 'Pay at Ayesha Manzil Office';
  }
}

export function formatPaymentStatusLabel(status?: PaymentStatus): string {
  switch (status) {
    case 'verified':
      return 'Verified Paid';
    case 'pending_verification':
      return 'Pending Verification';
    case 'rejected':
      return 'Rejected / Retry';
    case 'unpaid':
    default:
      return 'Pay Later / Due';
  }
}

export interface PaymentSubmissionInput {
  method: PaymentMethod;
  amountPkr: number;
  transactionRef?: string;
  walletBalancePkr?: number;
}

export function validatePaymentSubmission(input: PaymentSubmissionInput): {
  valid: boolean;
  error?: string;
} {
  if (!Number.isFinite(input.amountPkr) || input.amountPkr < 500 || input.amountPkr > 25000000) {
    return { valid: false, error: 'Payment amount must be between PKR 500 and PKR 25,000,000.' };
  }
  if (input.method === 'jazzcash' || input.method === 'easypaisa') {
    return {
      valid: false,
      error: 'This payment method is no longer available. Choose official bank transfer or Card.',
    };
  }
  if (input.method === 'wallet') {
    const balance = input.walletBalancePkr ?? 0;
    if (balance < input.amountPkr) {
      return {
        valid: false,
        error: `Insufficient Pilgrim Wallet balance (${formatPkr(balance)}). Top up using official bank transfer or Card.`,
      };
    }
    return { valid: true };
  }
  if (input.method !== 'office_cash') {
    const ref = (input.transactionRef || '').trim();
    if (ref.length < 4) {
      return {
        valid: false,
        error: 'Enter a valid 4+ character TID, Raast RRN, or Card Authorization reference.',
      };
    }
  }
  return { valid: true };
}

