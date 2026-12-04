export type RoutePath =
  | 'home'
  | 'umrah-packages'
  | 'custom-builder'
  | 'hotels'
  | 'buses'
  | 'international-tours'
  | 'hajj-services'
  | 'ziyarat-groups'
  | 'flight-ticketing'
  | 'pnr-tracker'
  | 'admin'
  | 'wallet'
  | 'about-us'
  | 'contact'
  | 'auth'
  | 'terms-conditions'
  | 'privacy-policy'
  | 'dts-certification'
  | 'forgot-password'
  | 'not-found';

export const ROUTE_TO_URL: Record<RoutePath, string> = {
  home: '/',
  'umrah-packages': '/umrah-packages',
  'custom-builder': '/custom-builder',
  hotels: '/hotels',
  buses: '/buses',
  'international-tours': '/international-tours',
  'hajj-services': '/hajj-services',
  'ziyarat-groups': '/ziyarat-groups',
  'flight-ticketing': '/flight-ticketing',
  'pnr-tracker': '/pnr-tracker',
  admin: '/admin',
  wallet: '/wallet',
  'about-us': '/about-us',
  contact: '/contact',
  auth: '/login',
  'forgot-password': '/forgot-password',
  'terms-conditions': '/terms-conditions',
  'privacy-policy': '/privacy-policy',
  'dts-certification': '/dts-certification',
  'not-found': '/404',
};

export function urlToRoutePath(pathname: string): RoutePath {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return 'home';
  if (clean.startsWith('/admin')) return 'admin';
  if (clean === '/login' || clean === '/register') return 'auth';
  if (clean === '/forgot-password') return 'forgot-password';
  const entry = (Object.entries(ROUTE_TO_URL) as [RoutePath, string][]).find(
    ([, url]) => url === clean
  );
  return entry ? entry[0] : 'not-found';
}

export type ReviewStatus = 'published' | 'pending' | 'hidden';

export interface PilgrimReview {
  id: string;
  name: string;
  initials: string;
  location: string;
  packageTitle?: string;
  rating: number;
  quote: string;
  status: ReviewStatus;
  featured: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type PackageTier = 'all' | 'executive' | 'family' | 'economy';
export type DepartureHub = 'ALL' | 'KHI' | 'LHE' | 'ISB' | 'MUX';
export type RoomSharing = 'sharing' | 'quad' | 'triple' | 'twin';

export type BookingStage =
  | 'booking_logged'
  | 'passport_verified'
  | 'hotel_vouchered'
  | 'flight_ticketed'
  | 'evisa_approved';

export const BOOKING_STAGES: {
  id: BookingStage;
  label: string;
  description: string;
}[] = [
  {
    id: 'booking_logged',
    label: 'Booking Logged',
    description: 'Seat block & itinerary request received by Karachi desk',
  },
  {
    id: 'passport_verified',
    label: 'Passport Verified',
    description: 'Machine-readable passport validity & Nusuk profile checked',
  },
  {
    id: 'hotel_vouchered',
    label: 'Hotels Vouchered',
    description: 'Makkah & Madinah hotel rooms confirmed with ground team',
  },
  {
    id: 'flight_ticketed',
    label: 'Airline PNR Ticketed',
    description: 'Confirmed ticket & seat numbers issued on carrier PNR',
  },
  {
    id: 'evisa_approved',
    label: 'Saudi eVisa Approved',
    description: 'Umrah/Hajj eVisa stamped & ready for departure',
  },
];

export interface UmrahPackage {
  id: string;
  slug: string;
  title: string;
  tier: Exclude<PackageTier, 'all'>;
  badgeText: string;
  badgeVariant: 'gold' | 'emerald' | 'neutral';
  durationLabel: string;
  days: number;
  nights: number;
  haramProximityLabel: string;
  distanceMeters: number;
  rating: number;
  makkahHotel: string;
  makkahNights: number;
  madinahHotel: string;
  madinahNights: number;
  transportLabel: string;
  flightLine: string;
  flightTag: string;
  mealsIncludedLabel?: string;
  ziyaratCities?: string;
  departureDateLabel?: string;
  returnDateLabel?: string;
  departureHubs: Exclude<DepartureHub, 'ALL'>[];
  basePriceSharingPkr?: number;
  basePriceQuadPkr: number;
  basePriceTriplePkr: number;
  basePriceTwinPkr: number;
  defaultSharingLabel: string;
  featured: boolean;
  isActive?: boolean;
  summary: string;
  imageUrl: string;
  imageAlt: string;
  flyerImageUrl?: string;
  inclusions: string[];
  itinerary: { day: string; title: string; details: string }[];
  nextDepartureDates: string[];
}

export interface HajjScheme {
  id: string;
  title: string;
  category: string;
  durationDays: number;
  maktabZone: string;
  makkahHotel: string;
  madinahHotel: string;
  pricePkr: number;
  shiftingType: 'Non-Shifting Platinum' | 'Non-Shifting Gold' | 'Short-Stay Executive';
  quotaStatus: 'Open for 1447 AH' | 'Limited Seats' | 'Priority Waitlist';
  highlights: string[];
}

export interface ZiyaratDestination {
  id: string;
  name: string;
  region: 'Madinah' | 'Makkah' | 'Taif' | 'Iraq & Jordan';
  badgeVariant: 'emerald' | 'navy' | 'gold';
  shortDesc: string;
  fullHistory: string;
  spiritualSignificance: string;
  recommendedTime: string;
  transportIncluded: string;
  imageUrl: string;
  imageAlt: string;
}

export interface FlightSchedule {
  id: string;
  airline: string;
  flightNo: string;
  fromCode: Exclude<DepartureHub, 'ALL'>;
  fromCity: string;
  toCode: 'JED' | 'MED' | 'LHE' | 'ISB' | 'KHI' | 'DXB';
  toCity: string;
  tripSupport?: 'one-way' | 'round-trip' | 'both';
  cabinClass?: 'Economy' | 'Premium Economy' | 'Business';
  flightType: 'Direct Non-Stop' | '1-Stop Express';
  departureDate?: string;
  returnDate?: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  baggageAllowance: string;
  zamzamIncluded: boolean;
  frequency: string;
  oneWayFarePkr?: number;
  startingFarePkr: number;
  pnrBatchCode?: string;
  availableSeats?: number;
  occupiedSeats?: string[];
  source?: 'company-pnr' | 'amadeus-live';
  isActive?: boolean;
}

export type PaymentMethod =
  | 'wallet'
  | 'raast_bank'
  | 'jazzcash'
  | 'easypaisa'
  | 'card'
  | 'office_cash';

export type PaymentStatus =
  | 'unpaid'
  | 'pending_verification'
  | 'verified'
  | 'rejected';

export type WalletTransactionType =
  | 'topup'
  | 'booking_payment'
  | 'refund'
  | 'admin_adjustment';

export interface WalletAccount {
  uid: string;
  ownerUid: string;
  email: string;
  fullName: string;
  balancePkr: number;
  totalCreditedPkr: number;
  totalSpentPkr: number;
  currency: 'PKR';
  updatedAt: string;
}

export interface PaymentTransaction {
  id: string;
  ownerUid: string;
  userEmail: string;
  customerName: string;
  bookingRef: string;
  type: WalletTransactionType;
  method: PaymentMethod;
  amountPkr: number;
  status: PaymentStatus;
  transactionRef: string;
  accountTitle?: string;
  notes?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OnlinePaymentChannel {
  id: Exclude<PaymentMethod, 'wallet' | 'office_cash'>;
  label: string;
  shortLabel: string;
  accountTitle: string;
  accountNumber: string;
  bankOrRail: string;
  instructions: string;
  bankAccounts?: OfficialBankAccount[];
}

export interface OfficialBankAccount {
  bankName: string;
  branch: string;
  accountTitle: string;
  accountNumber: string;
  iban: string;
}

export const OFFICIAL_BANK_ACCOUNTS: OfficialBankAccount[] = [
  {
    bankName: 'Bank AL Habib',
    branch: 'Internal transfer within Bank AL Habib',
    accountTitle: 'CHAL MADINA TRAVEL AND TOURS',
    accountNumber: '12660981022854018',
    iban: 'PK61BAHL1266098102285401',
  },
  {
    bankName: 'United Bank Limited (UBL)',
    branch: 'Rahimabad Branch (0188)',
    accountTitle: 'CHAL MADINA TRAVEL AND TOURS',
    accountNumber: '0188332079376',
    iban: 'PK13UNIL0109000332079376',
  },
  {
    bankName: 'Bank Makramah Limited',
    branch: 'Water Pump Branch, Karachi',
    accountTitle: 'CHAL MADINA TRAVEL AND TOURS',
    accountNumber: '01021920311714135392',
    iban: 'PK71SUMB0219027140135392',
  },
];

export const ONLINE_PAYMENT_CHANNELS: OnlinePaymentChannel[] = [
  {
    id: 'raast_bank',
    label: 'Official Bank Transfer',
    shortLabel: 'Bank Transfer',
    accountTitle: 'CHAL MADINA TRAVEL AND TOURS',
    accountNumber: OFFICIAL_BANK_ACCOUNTS[0].iban,
    bankOrRail: 'Bank AL Habib · UBL · Bank Makramah',
    instructions: 'Transfer to any one official account listed above and enter the transfer reference / RRN.',
    bankAccounts: OFFICIAL_BANK_ACCOUNTS,
  },
  {
    id: 'jazzcash',
    label: 'JazzCash Business Wallet',
    shortLabel: 'JazzCash',
    accountTitle: 'CHAL MADINA TRAVEL KARACHI',
    accountNumber: '0312-2123279',
    bankOrRail: 'JazzCash Merchant / Till Account',
    instructions: 'Send via JazzCash App or Raast to 0312-2123279 and paste your JazzCash TID.',
  },
  {
    id: 'easypaisa',
    label: 'EasyPaisa Merchant Account',
    shortLabel: 'EasyPaisa',
    accountTitle: 'CHAL MADINA TRAVEL & TOURS',
    accountNumber: '0312-2123279',
    bankOrRail: 'EasyPaisa Telenor Microfinance',
    instructions: 'Transfer via EasyPaisa App and enter the transaction ID for instant finance verification.',
  },
  {
    id: 'card',
    label: 'Debit / Credit Card (Visa · Mastercard · PayPak)',
    shortLabel: 'Card Online',
    accountTitle: 'CHAL MADINA IATA MERCHANT GATEWAY',
    accountNumber: '3D-SECURE CARD CHECKOUT',
    bankOrRail: 'Visa · Mastercard · UnionPay · PayPak',
    instructions: 'Pay via secure card authorization reference or request a 1Link invoice link from our desk.',
  },
];

export interface BookingRecord {
  id: string;
  referenceCode: string;
  verificationPin: string;
  ownerUid: string;
  serviceType: 'umrah-package' | 'custom-package' | 'flight-ticket' | 'hajj-scheme' | 'ziyarat' | 'inquiry';
  title: string;
  customerName: string;
  phone: string;
  email: string;
  departureDate: string;
  travelers: number;
  totalAmountPkr: number;
  selectedSeatsSummary?: string;
  pnrCode?: string;
  evisaNumber?: string;
  currentStage: BookingStage;
  assignedAgentEmail?: string;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  paymentReference?: string;
  paidAmountPkr?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrackerRecord {
  referenceCode: string;
  verificationPin: string;
  serviceType: string;
  title: string;
  departureDate: string;
  airline: string;
  seatNumbers: string;
  pnrCode: string;
  evisaNumber: string;
  currentStage: BookingStage;
  assignedAgentName: string;
  updatedAt: string;
}

export interface AgentProfile {
  id: string;
  email: string;
  fullName: string;
  role: 'admin' | 'agent';
  branch: string;
  phone: string;
  commissionRatePercent: number;
  active: boolean;
  updatedAt?: string;
}

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export interface HomePageContent {
  headline: string;
  description: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  hajjCtaLabel: string;
  updatedAt?: string;
}

export const DEFAULT_HOME_PAGE_CONTENT: HomePageContent = {
  headline: 'Best Umrah, Flights & Global Tours Crafted With Trust',
  description:
    'December Winter & Rajab 15-Day Umrah groups starting from PKR 255,000, live airline seat booking, and guided international tours from Ayesha Manzil, Karachi.',
  primaryCtaLabel: 'Build Custom Umrah',
  secondaryCtaLabel: 'International Tours',
  hajjCtaLabel: 'Hajj 2026 Dossier',
};

export interface SeoConfig {
  siteTitle: string;
  metaDescription: string;
  keywords: string;
  aiOverviewSummary: string;
  faqsJson: string;
  updatedAt?: string;
}

export interface SmtpConfig {
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  bookingTemplate: string;
  evisaTemplate: string;
  updatedAt?: string;
}

export const HOTLINK_IMAGES = {
  logo: '/assets/aistudio/WhatsApp_Image_2026-11-21_at_2.28.52_PM_e42739ca.jpeg',
  officialBanner: '/assets/aistudio/WhatsApp_Image_2026-11-21_at_2.28.52_PM_e42739ca.jpeg',
  flyerEconomyWinter: '/assets/aistudio/image_648754a8.png',
  flyerStandardWinter: '/assets/aistudio/image_9ecacfb5.png',
  heroHaram: '/assets/images/hero-haram.jpg',
  clockTower: '/assets/images/clock-tower.jpg',
  nabawiGreenDome: '/assets/images/nabawi-green-dome.jpg',
  haramMinarets: '/assets/images/haram-minarets.jpg',
  hajjKaaba: '/assets/images/hajj-kaaba.jpg',
  ziyaratRawdah: '/assets/images/ziyarat-rawdah.jpg',
  ziyaratHira: '/assets/images/ziyarat-hira.jpg',
  ziyaratUhud: '/assets/images/ziyarat-uhud.jpg',
  ziyaratQuba: '/assets/images/ziyarat-quba.jpg',
  ziyaratTaif: '/assets/images/ziyarat-taif.jpg',
  gallerySunsetMadinah: '/assets/images/gallery-sunset-madinah.jpg',
  galleryKaabaTawaf: '/assets/images/gallery-kaaba-tawaf.jpg',
  galleryMarblePlazas: '/assets/images/gallery-marble-plazas.jpg',
  galleryDepartureGroup: '/assets/images/gallery-departure-group.jpg',
};

export const UMRAH_PACKAGES: UmrahPackage[] = [
  {
    id: 'winter-economy-food',
    slug: 'december-winter-rajab-economy-budget-with-food',
    title: 'December Winter / Rajab Umrah — Economy Budget (With Food)',
    tier: 'economy',
    badgeText: '15 Days · With Food',
    badgeVariant: 'emerald',
    durationLabel: '15 Days / 14 Nights',
    days: 15,
    nights: 14,
    haramProximityLabel: 'Dedicated Hotel Shuttle Service',
    distanceMeters: 950,
    rating: 4.7,
    makkahHotel: 'Durrat Al Akhyar Hotel (Shuttle Service)',
    makkahNights: 8,
    madinahHotel: 'Jood Al Marjan or Manazil Al Marjan (Shuttle Service)',
    madinahNights: 6,
    transportLabel: 'Full AC Transport · Makkah, Madinah, Taif & Badr Ziyarat',
    flightLine: 'Saudia Airlines Direct',
    flightTag: '23 Dec 2026 – 06 Jan 2027',
    mealsIncludedLabel: '10 Days Food in Makkah · 2 Meals Daily · 5-Dish Buffet',
    ziyaratCities: 'Makkah · Madinah · Taif · Badr',
    departureDateLabel: '23 December 2026',
    returnDateLabel: '06 January 2027',
    departureHubs: ['KHI', 'LHE', 'ISB', 'MUX'],
    basePriceSharingPkr: 255000,
    basePriceQuadPkr: 265000,
    basePriceTriplePkr: 280000,
    basePriceTwinPkr: 305000,
    defaultSharingLabel: 'Sharing / 5-Bed',
    featured: true,
    isActive: true,
    summary:
      'Official Winter Vacation & Rajab Umrah 15-Day group featuring 4 Baray Umray + Shab-e-Miraj in Makkah, 10 days 2-meal 5-dish buffet in Makkah, Saudia Airlines return flights, and Makkah, Madinah, Taif & Badr Ziyarat.',
    imageUrl: HOTLINK_IMAGES.flyerEconomyWinter,
    imageAlt: 'December Winter Vacation Rajab Umrah 15 Days Economy Budget Package With Food',
    flyerImageUrl: HOTLINK_IMAGES.flyerEconomyWinter,
    inclusions: [
      'Return Saudia Airlines flights (Departure 23 December 2026 · Arrival 06 January 2027)',
      '10 Days Food in Makkah — 2 Meals Daily · 5-Dish Buffet included',
      '4 Baray Umray & auspicious Shab-e-Miraj observance in Makkah Mukarramah',
      'Makkah Hotel: Durrat Al Akhyar with 24/7 Masjid al-Haram shuttle service',
      'Madinah Hotel: Jood Al Marjan or Manazil Al Marjan with shuttle service',
      'Complete Ziyarat excursions: Makkah, Madinah, Taif & Battle of Badr',
      'Rates/Person: 5-Bed PKR 255,000 · Quad 265,000 · Triple 280,000 · Double 305,000',
    ],
    itinerary: [
      {
        day: '23 Dec 2026',
        title: 'Saudia Airlines Departure & First Umrah',
        details:
          'Assisted send-off with Chal Madina Group Leader, Miqat intention, arrival in Jeddah, and check-in at Durrat Al Akhyar Hotel Makkah.',
      },
      {
        day: 'Days 2–9',
        title: '4 Baray Umray, Shab-e-Miraj & 10-Day Buffet Meals',
        details:
          'Observe Shab-e-Miraj in Makkah, complete 4 Baray Umray guided by scholars, daily 2-meal 5-dish buffet, and Makkah/Taif Ziyarat.',
      },
      {
        day: 'Days 10–15 (06 Jan 2027)',
        title: 'Madinah Ziyarat, Badr & Return Flight',
        details:
          'Stay at Jood Al Marjan or Manazil Al Marjan, visit Masjid Quba, Uhud & Badr, and return on Saudia Airlines arriving 06 January 2027.',
      },
    ],
    nextDepartureDates: ['2026-12-23', '2027-01-10', '2027-01-24'],
  },
  {
    id: 'winter-standard-budget',
    slug: 'december-winter-rajab-standard-budget-walking',
    title: 'December Winter / Rajab Umrah — Standard Budget (Walking)',
    tier: 'family',
    badgeText: '15 Days · Walking Hotels',
    badgeVariant: 'gold',
    durationLabel: '15 Days / 14 Nights',
    days: 15,
    nights: 14,
    haramProximityLabel: '500–550m Ajyad Street Walk',
    distanceMeters: 525,
    rating: 4.8,
    makkahHotel: 'Johani Ajyad Hotel (Ajyad Street · 500–550m)',
    makkahNights: 8,
    madinahHotel: 'Diyar Al Safa Hotel (700–750m Walking)',
    madinahNights: 6,
    transportLabel: 'Luxury AC Coaches · Makkah, Madinah, Taif & Badr Ziyarat',
    flightLine: 'Saudia Airlines Direct',
    flightTag: '23 Dec 2026 – 06 Jan 2027',
    mealsIncludedLabel: 'Optional Meal Upgrades Available',
    ziyaratCities: 'Makkah · Madinah · Taif · Badr',
    departureDateLabel: '23 December 2026',
    returnDateLabel: '06 January 2027',
    departureHubs: ['KHI', 'LHE', 'ISB', 'MUX'],
    basePriceSharingPkr: 264999,
    basePriceQuadPkr: 274999,
    basePriceTriplePkr: 289999,
    basePriceTwinPkr: 329999,
    defaultSharingLabel: 'Sharing / 5-Bed',
    featured: true,
    isActive: true,
    summary:
      '15-Day Winter Vacation & Rajab Umrah walking-distance standard package on Saudia Airlines with Johani Ajyad Makkah (500–550m) & Diyar Al Safa Madinah (700–750m), 4 Baray Umray + Shab-e-Miraj, and full 4-city Ziyarat.',
    imageUrl: HOTLINK_IMAGES.flyerStandardWinter,
    imageAlt: 'December Winter Vacation Rajab Umrah 15 Days Standard Budget Package',
    flyerImageUrl: HOTLINK_IMAGES.flyerStandardWinter,
    inclusions: [
      'Return Saudia Airlines flights (Departure 23 December 2026 · Arrival 06 January 2027)',
      'Makkah Hotel: Johani Ajyad on Ajyad Street (500–550 meters walking distance)',
      'Madinah Hotel: Diyar Al Safa (700–750 meters easy flat walking)',
      '4 Baray Umray & Shab-e-Miraj in Makkah Mukarramah',
      'Full 4-City Ziyarat: Makkah · Madinah · Taif · Badr included',
      'Rates/Person: 5-Bed PKR 264,999 · Quad 274,999 · Triple 289,999 · Double 329,999',
    ],
    itinerary: [
      {
        day: '23 Dec 2026',
        title: 'Saudia Departure & Ajyad Arrival',
        details:
          'Direct Saudia Airlines departure, smooth Jeddah clearance, and check-in at Johani Ajyad just 500–550m from Haram courtyards.',
      },
      {
        day: 'Days 2–9',
        title: 'Shab-e-Miraj, 4 Baray Umray & Taif Tour',
        details:
          'Perform 4 Baray Umray including Taif Miqat trip and observe Shab-e-Miraj inside Masjid al-Haram.',
      },
      {
        day: 'Days 10–15 (06 Jan 2027)',
        title: 'Diyar Al Safa Madinah & Return',
        details:
          'Walk comfortably to Masjid an-Nabawi, visit historic Badr, Quba & Uhud sites, and return 06 January 2027.',
      },
    ],
    nextDepartureDates: ['2026-12-23', '2027-01-12', '2027-02-01'],
  },
  {
    id: 'royal-executive',
    slug: 'royal-executive-umrah',
    title: 'The Royal Executive Umrah',
    tier: 'executive',
    badgeText: '5-Star Executive',
    badgeVariant: 'gold',
    durationLabel: '10 Days / 9 Nights',
    days: 10,
    nights: 9,
    haramProximityLabel: '0m Haram Frontline',
    distanceMeters: 0,
    rating: 5,
    makkahHotel: 'Fairmont Makkah Clock Royal Tower (5 Nights)',
    makkahNights: 5,
    madinahHotel: 'Dar Al Taqwa 0m to Gate 25 (4 Nights)',
    madinahNights: 4,
    transportLabel: 'Private VIP GMC Yukon Transfers Throughout',
    flightLine: 'Direct Karachi Flight',
    flightTag: 'Saudia Business / Economy Flex',
    departureHubs: ['KHI', 'LHE', 'ISB'],
    basePriceSharingPkr: 395000,
    basePriceQuadPkr: 415000,
    basePriceTriplePkr: 445000,
    basePriceTwinPkr: 485000,
    defaultSharingLabel: 'Twin sharing',
    featured: true,
    isActive: true,
    summary:
      'Makkah Clock Royal Tower & Dar Al Taqwa Madinah. Private GMC Yukon intercity travel, dedicated Muallim for Umrah ritual escort, and 24/7 luggage handling.',
    imageUrl: HOTLINK_IMAGES.clockTower,
    imageAlt: 'Makkah Clock Royal Tower overlooking the Holy Kaaba',
    inclusions: [
      'Direct return Saudia Airlines flights from Karachi (KHI -> JED / MED -> KHI)',
      'Instant Saudi Umrah eVisa with comprehensive medical coverage',
      '5 Nights at Makkah Clock Royal Tower (Fairmont) with daily international breakfast',
      '4 Nights at Dar Al Taqwa Madinah directly facing Gate 25 & Masjid an-Nabawi Courtyard',
      'Private VIP 2024 GMC Yukon transfers (Airport, Intercity & Ziyarat)',
      'Dedicated bilingual Muallim escort for first Umrah & Rawdah Nusuk permits',
    ],
    itinerary: [
      {
        day: 'Day 1',
        title: 'Karachi Departure & Sacred Arrival in Makkah',
        details:
          'VIP meet & assist at Jinnah International Terminal, Miqat guidance prior to landing in Jeddah, private GMC Yukon transfer to Fairmont Clock Tower, and guided first Umrah.',
      },
      {
        day: 'Days 2–5',
        title: 'Makkah Mukarramah Prayers & Historic Ziyarat',
        details:
          'Uninterrupted Haram frontline access for all five daily prayers, plus private chauffeur-driven Ziyarat to Jabal al-Noor, Mina, Muzdalifah, Arafat, and Jabal al-Thawr.',
      },
      {
        day: 'Day 6',
        title: 'Haramain High-Speed or VIP GMC Transfer to Madinah',
        details:
          'Seamless check-in at Dar Al Taqwa overlooking Masjid an-Nabawi courtyard. Evening Salam at Rawdah ash-Sharifah.',
      },
      {
        day: 'Days 7–10',
        title: 'Madinah Ziyarat & Return Home',
        details:
          'Guided scholar-led excursion to Masjid Quba, Mount Uhud, Masjid Qiblatayn, and Seven Mosques. Direct return flight from Madinah Airport with 5L Zamzam.',
      },
    ],
    nextDepartureDates: ['2026-12-23', '2027-01-15', '2027-02-05'],
  },
  {
    id: 'deluxe-family',
    slug: 'deluxe-family-spiritual-journey',
    title: 'Deluxe Family Spiritual Journey',
    tier: 'family',
    badgeText: 'Family Favorite',
    badgeVariant: 'emerald',
    durationLabel: '14 Days / 13 Nights',
    days: 14,
    nights: 13,
    haramProximityLabel: 'Under 150m Courtyard',
    distanceMeters: 120,
    rating: 4.5,
    makkahHotel: 'Swissotel Al Maqam (7 Nights)',
    makkahNights: 7,
    madinahHotel: 'Anwar Al Madinah Movenpick (6 Nights)',
    madinahNights: 6,
    transportLabel: 'Buffet Breakfast & Ziyarat Included',
    flightLine: 'Saudia Air direct',
    flightTag: 'Family Seated Together',
    departureHubs: ['KHI', 'LHE', 'ISB', 'MUX'],
    basePriceSharingPkr: 348000,
    basePriceQuadPkr: 365000,
    basePriceTriplePkr: 398000,
    basePriceTwinPkr: 435000,
    defaultSharingLabel: 'Quad sharing',
    featured: false,
    isActive: true,
    summary:
      'Swissotel Al Maqam Makkah & Anwar Al Madinah Movenpick. Daily buffet breakfast, family interconnected suite options, and historic air-conditioned Ziyarat coach.',
    imageUrl: HOTLINK_IMAGES.nabawiGreenDome,
    imageAlt: 'The Green Dome and courtyards of Masjid an-Nabawi in Madinah at twilight',
    inclusions: [
      'Direct return flights from Karachi, Lahore, Islamabad or Multan',
      '7 Nights Swissotel Al Maqam Makkah with direct Haram escalator access',
      '6 Nights Anwar Al Madinah Movenpick steps from Lady Gate 25 & Bab-e-Salam',
      'Daily gourmet buffet breakfast suitable for elders and children',
      'Executive air-conditioned family transport between Jeddah, Makkah & Madinah',
      'Full Makkah & Madinah Ziyarat tours with wheelchair assistance on request',
    ],
    itinerary: [
      {
        day: 'Day 1',
        title: 'Arrival & Swissotel Al Maqam Check-in',
        details:
          'Welcomed by our bilingual Karachi-based ground coordinator at Jeddah Airport. Express luggage delivery and evening guided Umrah.',
      },
      {
        day: 'Days 2–7',
        title: 'Week of Worship & Makkah Ziyarat',
        details:
          'Step-free elevator access to Mataf, Friday Jummah prayer in Masjid al-Haram, and optional half-day mountain excursion to Taif.',
      },
      {
        day: 'Days 8–14',
        title: 'Madinah Serenity & Family Ziyarat',
        details:
          'Six nights near Masjid an-Nabawi, confirmed Nusuk Rawdah slots, guided Masjid Quba & Mount Uhud tours, and direct Madinah flight home.',
      },
    ],
    nextDepartureDates: ['2026-12-23', '2027-01-18', '2027-02-12'],
  },
  {
    id: 'economy-star',
    slug: 'economy-star-pilgrim-group',
    title: 'Economy Star Pilgrim Group',
    tier: 'economy',
    badgeText: 'Best Value Group',
    badgeVariant: 'neutral',
    durationLabel: '15 Days / 14 Nights',
    days: 15,
    nights: 14,
    haramProximityLabel: '350m Haram Walk',
    distanceMeters: 350,
    rating: 4,
    makkahHotel: 'Elaf Kinda / Al Shohada (7 Nights)',
    makkahNights: 7,
    madinahHotel: 'Pullman Zamzam (7 Nights)',
    madinahNights: 7,
    transportLabel: 'Accompanied Group Leader from Karachi',
    flightLine: 'PIA / Saudia Group',
    flightTag: 'Group Allocation PIA / Saudia',
    departureHubs: ['KHI', 'LHE', 'ISB', 'MUX'],
    basePriceSharingPkr: 249000,
    basePriceQuadPkr: 260000,
    basePriceTriplePkr: 285000,
    basePriceTwinPkr: 318000,
    defaultSharingLabel: 'Quad sharing',
    featured: false,
    isActive: true,
    summary:
      'Elaf Kinda Hotel & Pullman Zamzam Madinah. Group leader departing from Karachi Jinnah Terminal, continuous support desk, and full Ziyarat program.',
    imageUrl: HOTLINK_IMAGES.haramMinarets,
    imageAlt: 'The architecture of Haram courtyard and minarets in Makkah',
    inclusions: [
      'Confirmed group return airfare with 2x 23kg baggage + 5L Zamzam',
      'Umrah eVisa processing and mandatory Saudi medical insurance',
      '7 Nights Elaf Kinda or Al Shohada Hotel on Ibrahim Al Khalil / Ajyad corridor',
      '7 Nights Pullman Zamzam Madinah within comfortable flat walking distance',
      'Dedicated Urdu-speaking Muallim & Group Leader flying with the group from Karachi',
      'Guided Makkah & Madinah Ziyarat in 2024 luxury AC coaches',
    ],
    itinerary: [
      {
        day: 'Day 1',
        title: 'Group Send-Off from Karachi Jinnah Terminal',
        details:
          'Pre-departure Ihram orientation at the airport lounge, accompanied group flight, and smooth customs clearance in Jeddah.',
      },
      {
        day: 'Days 2–8',
        title: 'Makkah Mukarramah & Group Ziyarat',
        details:
          'Collective Umrah performance guided step-by-step by our Muallim, plus full-day historical Makkah landmarks visit.',
      },
      {
        day: 'Days 9–15',
        title: 'Madinah Munawwarah & Return',
        details:
          'Travel via luxury coach to Madinah, guided Ziyarat to Quba, Uhud, and Badr memorial sites, and assisted return departure.',
      },
    ],
    nextDepartureDates: ['2026-12-23', '2027-01-14', '2027-02-04'],
  },
  {
    id: 'shawwal-haram-view',
    slug: 'kaaba-view-sanctuary-retreat',
    title: 'Kaaba View Sanctuary Retreat',
    tier: 'executive',
    badgeText: 'Haram Suite',
    badgeVariant: 'gold',
    durationLabel: '12 Days / 11 Nights',
    days: 12,
    nights: 11,
    haramProximityLabel: '50m King Abdul Aziz Gate',
    distanceMeters: 50,
    rating: 5,
    makkahHotel: 'Raffles Makkah Palace (6 Nights)',
    makkahNights: 6,
    madinahHotel: 'Oberoi Madinah (5 Nights)',
    madinahNights: 5,
    transportLabel: 'Haramain First-Class Rail + Private Yukon',
    flightLine: 'Direct KHI -> JED',
    flightTag: 'VIP Concierge Desk',
    departureHubs: ['KHI', 'ISB'],
    basePriceSharingPkr: 515000,
    basePriceQuadPkr: 540000,
    basePriceTriplePkr: 580000,
    basePriceTwinPkr: 635000,
    defaultSharingLabel: 'Twin sharing',
    featured: false,
    isActive: true,
    summary:
      'All-suite luxury stay at Raffles Makkah Palace & The Oberoi Madinah with Haramain First-Class High-Speed Rail tickets and 24-hour personal butler coordination.',
    imageUrl: HOTLINK_IMAGES.galleryKaabaTawaf,
    imageAlt: 'Crowds of faithful performing Tawaf around the Holy Kaaba in Mataf',
    inclusions: [
      'Direct return flights from Karachi or Islamabad',
      '6 Nights Raffles Makkah Palace spacious Haram-view suite',
      '5 Nights The Oberoi Madinah courtyard suite',
      'First-Class Haramain High-Speed Bullet Train vouchers',
      'Private VIP airport lounge & GMC Yukon transfers',
      'Private scholarly Ziyarat including Taif excursion',
    ],
    itinerary: [
      {
        day: 'Days 1–6',
        title: 'Raffles Makkah Palace & Private Umrah',
        details:
          'Seamless tarmac-to-suite check-in, private scholarly orientation, and unobstructed Mataf audio connectivity.',
      },
      {
        day: 'Days 7–12',
        title: 'First-Class Rail to The Oberoi Madinah',
        details:
          '2-hour Haramain express train ride to Madinah, serene nights steps from Bab-e-Salam, and curated Ziyarat.',
      },
    ],
    nextDepartureDates: ['2026-12-28', '2027-01-20'],
  },
];

export const HAJJ_SCHEMES: HajjScheme[] = [
  {
    id: 'hajj-platinum',
    title: 'Hajj 1447 AH Platinum Non-Shifting',
    category: 'Private VIP Quota',
    durationDays: 18,
    maktabZone: 'Maktab A+ (Closest Jamarat Pedestrian Link)',
    makkahHotel: 'Fairmont Clock Royal Tower / Swissotel (5-Star)',
    madinahHotel: 'Dar Al Taqwa / Pullman Zamzam (5-Star)',
    pricePkr: 2450000,
    shiftingType: 'Non-Shifting Platinum',
    quotaStatus: 'Open for 1447 AH',
    highlights: [
      'European gypsum-partitioned AC tents in Mina with sofa-beds & 24/7 gourmet buffet',
      'First-Class Haramain High-Speed Train vouchers between Makkah & Madinah',
      'Dedicated Karachi Ulama scholars & certified Pakistani medical doctors accompanying 24/7',
      'Direct Karachi to Jeddah / Madinah Saudia Airlines round-trip',
    ],
  },
  {
    id: 'hajj-gold',
    title: 'Hajj 1447 AH Gold Non-Shifting',
    category: 'Accredited Family Quota',
    durationDays: 22,
    maktabZone: 'Maktab A (Upgraded Air-Conditioned Zone)',
    makkahHotel: 'Hilton Convention / Jabal Omar Hyatt',
    madinahHotel: 'Anwar Al Madinah Movenpick',
    pricePkr: 1950000,
    shiftingType: 'Non-Shifting Gold',
    quotaStatus: 'Limited Seats',
    highlights: [
      'Zero hotel shifting throughout the entire 22-day sacred itinerary',
      'Private luxury Mashair AC buses with guaranteed seating in Mina, Arafat & Muzdalifah',
      'Daily Pakistani & continental buffet meals prepared by certified caterers',
      'Step-by-step Manasik workshops in Karachi prior to departure',
    ],
  },
  {
    id: 'hajj-short-exec',
    title: 'Short-Stay Executive Hajj (14 Days)',
    category: 'Overseas & Executive Professionals',
    durationDays: 14,
    maktabZone: 'Maktab A+ VIP Mashair Suite',
    makkahHotel: 'Conrad Jabal Omar Makkah',
    madinahHotel: 'Sofitel Shahd Al Madinah',
    pricePkr: 2280000,
    shiftingType: 'Short-Stay Executive',
    quotaStatus: 'Open for 1447 AH',
    highlights: [
      'Designed for executives and overseas Pakistanis seeking a compact 14-day schedule',
      'Direct flight arrivals and express luggage handling in Makkah',
      'Qurbani (Dam-e-Shukr) arrangement & confirmation certificate included',
      'Dedicated 24/7 bilingual concierge at Clock Tower command desk',
    ],
  },
];

export const HAJJ_DOSSIER_SECTIONS = [
  {
    chapter: '01. Accreditation & Official Quota',
    summary:
      'Chal Madina Travel & Tours operates under Govt. License GL-4678, DTS, FBR, TAAP, and IATA accreditation with verified Saudi Nusuk Masar integration.',
  },
  {
    chapter: '02. Mina & Arafat Maktab Comfort',
    summary:
      'Upgraded Maktab A & A+ camps equipped with dual-inverter cooling, gypsum privacy partitions, ergonomic sofa-beds, dedicated wudhu facilities, and fresh three-meal dining.',
  },
  {
    chapter: '03. Spiritual Preparation & Manasik Seminars',
    summary:
      'Three interactive in-person Manasik workshops at our FB Area Block 7, Ayesha Manzil Karachi office led by senior Ulama covering Ihram, Talbiyah, Tawaf, and Jamaraat etiquette.',
  },
  {
    chapter: '04. Transparent Payment Schedule & Documentation',
    summary:
      'Machine-readable passport (valid 8+ months), biometric Nusuk app registration, meningitis ACWY vaccination certificate, and milestone installment schedule in PKR.',
  },
];

export const ZIYARAT_DESTINATIONS: ZiyaratDestination[] = [
  {
    id: 'rawdah-nabawi',
    name: 'Rawdah ash-Sharifah',
    region: 'Madinah',
    badgeVariant: 'emerald',
    shortDesc:
      'The Garden of Paradise and resting sanctuary of Prophet Muhammad. Guaranteed Nusuk app appointment assistance.',
    fullHistory:
      'Located between the sacred chamber of Aisha (RA) and the noble pulpit (Minbar) of Masjid an-Nabawi, the Prophet described this space as one of the gardens of Paradise (Riyadh al-Jannah).',
    spiritualSignificance:
      'Praying two rakahs inside Rawdah ash-Sharifah and offering Salam is among the most cherished moments of any pilgrimage.',
    recommendedTime: 'Scheduled Nusuk permit window (assisted 100% by our Madinah team)',
    transportIncluded: 'Walking escort directly from Madinah hotel courtyard',
    imageUrl: HOTLINK_IMAGES.ziyaratRawdah,
    imageAlt: 'Masjid an-Nabawi courtyard and the iconic Green Dome in Madinah',
  },
  {
    id: 'ghar-hira',
    name: 'Ghar Hira (Jabal al-Noor)',
    region: 'Makkah',
    badgeVariant: 'navy',
    shortDesc:
      'The peak of the first Divine Revelation (Surah Al-Alaq). Accessible base tours and dawn hiking groups.',
    fullHistory:
      'Perched atop Jabal al-Noor overlooking Makkah, Cave Hira is where Prophet Muhammad retreated in contemplation and received the first verses of Surah Al-Alaq.',
    spiritualSignificance:
      'Offers profound reflection on the dawn of Quranic revelation. Our group guides narrate the Seerah at the Hira Cultural District.',
    recommendedTime: 'After Fajr (5:30 AM – 8:00 AM) for cooler mountain breeze',
    transportIncluded: 'Luxury AC Coaster + Hira Cultural District entry briefing',
    imageUrl: HOTLINK_IMAGES.ziyaratHira,
    imageAlt: 'Mountain ridges surrounding Makkah including Jabal al-Noor at sunset',
  },
  {
    id: 'mount-uhud',
    name: 'Mount Uhud & Shuhada',
    region: 'Madinah',
    badgeVariant: 'emerald',
    shortDesc:
      'Resting site of Sayyiduna Hamza (RA) and the brave martyrs of the Battle of Uhud with certified historians.',
    fullHistory:
      'Five kilometers north of Masjid an-Nabawi stands Mount Uhud, site of the historic Battle of Uhud (3 AH) and Jabal al-Rumah.',
    spiritualSignificance:
      'Pilgrims visit the Martyrs enclosure to recite Salam and learn Seerah lessons accompanied by our scholars.',
    recommendedTime: 'Morning excursion (7:30 AM – 10:30 AM)',
    transportIncluded: 'Private GMC Yukon or AC Coach with scholar narration',
    imageUrl: HOTLINK_IMAGES.ziyaratUhud,
    imageAlt: 'Historic landscape and mountain ranges of Mount Uhud and Martyrs Cemetery in Madinah',
  },
  {
    id: 'masjid-quba',
    name: 'Masjid Quba',
    region: 'Madinah',
    badgeVariant: 'emerald',
    shortDesc:
      'The first mosque built in Islam. Offering 2 rakahs here carries the spiritual reward equal to an entire Umrah.',
    fullHistory:
      'Founded upon the Hijrah arrival in Madinah in 622 CE, Masjid Quba is referenced in the Quran as the mosque founded upon piety (Taqwa).',
    spiritualSignificance:
      'Authentic Hadith establishes that performing ablution and praying two rakahs at Masjid Quba earns the reward of an Umrah.',
    recommendedTime: 'Saturday morning following Prophetic Sunnah',
    transportIncluded: 'Dedicated round-trip shuttle from all Chal Madina hotels',
    imageUrl: HOTLINK_IMAGES.ziyaratQuba,
    imageAlt: 'White domes and palm trees of Masjid Quba in Madinah',
  },
  {
    id: 'taif-valley',
    name: 'Historic Taif Valley',
    region: 'Taif',
    badgeVariant: 'gold',
    shortDesc:
      'Masjid Addas, rose distilleries of the mountains, and Miqat Qarn al-Manazil for Baray Umray.',
    fullHistory:
      'Situated high in the Sarawat Mountains east of Makkah, Taif holds deep Seerah significance and includes stops at Masjid Abdullah ibn Abbas (RA) and Masjid Addas.',
    spiritualSignificance:
      'Includes Miqat Qarn al-Manazil stopover for pilgrims performing Baray Umray included in our Winter/Rajab schedules.',
    recommendedTime: 'Full-day guided mountain excursion (8:00 AM – 5:00 PM)',
    transportIncluded: 'Private SUV or Executive Coach via Al-Hada scenic highway',
    imageUrl: HOTLINK_IMAGES.ziyaratTaif,
    imageAlt: 'Scenic mountainous highway and fragrant rose gardens of Taif',
  },
  {
    id: 'iraq-jordan-heritage',
    name: 'Badr & Prophetic Heritage Trails',
    region: 'Iraq & Jordan',
    badgeVariant: 'gold',
    shortDesc:
      'Escorted Battle of Badr site excursions plus seasonal Iraq & Jordan Ziyarat delegations.',
    fullHistory:
      'All Chal Madina Winter/Rajab packages include Battle of Badr battlefield Ziyarat alongside optional Iraq and Jordan extensions.',
    spiritualSignificance:
      'All-inclusive visas, sanctuary hotels, bilingual scholars, and protected convoy logistics.',
    recommendedTime: 'Included in Winter/Rajab schedules + Monthly departures',
    transportIncluded: 'International airfare, visas & private air-conditioned coaches',
    imageUrl: HOTLINK_IMAGES.haramMinarets,
    imageAlt: 'Historic Islamic courtyard architecture and minarets',
  },
];

export const FLIGHT_SCHEDULES: FlightSchedule[] = [
  {
    id: 'sv-821',
    airline: 'SAUDIA',
    flightNo: 'SV 821',
    fromCode: 'KHI',
    fromCity: 'Karachi',
    toCode: 'JED',
    toCity: 'Jeddah',
    tripSupport: 'both',
    cabinClass: 'Economy',
    flightType: 'Direct Non-Stop',
    departureDate: '2026-12-23',
    returnDate: '2027-01-06',
    departureTime: '04:15 PKT',
    arrivalTime: '06:55 AST',
    duration: '4h 40m',
    baggageAllowance: '2 x 23 kg Checked + 7 kg Cabin',
    zamzamIncluded: true,
    frequency: 'Daily Direct · Rajab Group Block',
    oneWayFarePkr: 86500,
    startingFarePkr: 152000,
    pnrBatchCode: 'CM-SV-DEC23',
    availableSeats: 24,
    occupiedSeats: ['1A', '1B', '2C', '2D', '4A', '5E', '6B', '7C'],
    source: 'company-pnr',
    isActive: true,
  },
  {
    id: 'sv-707',
    airline: 'SAUDIA',
    flightNo: 'SV 707',
    fromCode: 'KHI',
    fromCity: 'Karachi',
    toCode: 'MED',
    toCity: 'Madinah',
    tripSupport: 'both',
    cabinClass: 'Economy',
    flightType: 'Direct Non-Stop',
    departureDate: '2026-12-23',
    returnDate: '2027-01-06',
    departureTime: '14:30 PKT',
    arrivalTime: '17:05 AST',
    duration: '4h 35m',
    baggageAllowance: '2 x 23 kg Checked + 7 kg Cabin',
    zamzamIncluded: true,
    frequency: 'Tue · Thu · Sat · Sun',
    oneWayFarePkr: 89000,
    startingFarePkr: 158000,
    pnrBatchCode: 'CM-SV-MED23',
    availableSeats: 16,
    occupiedSeats: ['1C', '2A', '3B', '3F', '6D', '8A'],
    source: 'company-pnr',
    isActive: true,
  },
  {
    id: 'pk-731',
    airline: 'PIA',
    flightNo: 'PK 731',
    fromCode: 'KHI',
    fromCity: 'Karachi',
    toCode: 'JED',
    toCity: 'Jeddah',
    tripSupport: 'both',
    cabinClass: 'Economy',
    flightType: 'Direct Non-Stop',
    departureDate: '2026-12-24',
    returnDate: '2027-01-07',
    departureTime: '02:00 PKT',
    arrivalTime: '04:45 AST',
    duration: '4h 45m',
    baggageAllowance: '2 x 20 kg Checked + 7 kg Cabin',
    zamzamIncluded: true,
    frequency: 'Mon · Wed · Fri · Sun (Company PNR)',
    oneWayFarePkr: 78500,
    startingFarePkr: 138000,
    pnrBatchCode: 'CM-PK-GRP14',
    availableSeats: 32,
    occupiedSeats: ['1A', '1F', '2E', '4B', '4C', '9A'],
    source: 'company-pnr',
    isActive: true,
  },
  {
    id: 'pk-759',
    airline: 'PIA',
    flightNo: 'PK 759',
    fromCode: 'LHE',
    fromCity: 'Lahore',
    toCode: 'JED',
    toCity: 'Jeddah',
    tripSupport: 'both',
    cabinClass: 'Premium Economy',
    flightType: 'Direct Non-Stop',
    departureDate: '2026-12-25',
    returnDate: '2027-01-08',
    departureTime: '09:15 PKT',
    arrivalTime: '12:40 AST',
    duration: '5h 25m',
    baggageAllowance: '40 kg Checked + 7 kg Cabin',
    zamzamIncluded: true,
    frequency: 'Tue · Fri · Sun (Executive Plus)',
    oneWayFarePkr: 94000,
    startingFarePkr: 169000,
    pnrBatchCode: 'CM-PK-LHE09',
    availableSeats: 14,
    occupiedSeats: ['1A', '1B', '2A', '3D'],
    source: 'company-pnr',
    isActive: true,
  },
  {
    id: 'ek-601',
    airline: 'Emirates',
    flightNo: 'EK 601 / EK 803',
    fromCode: 'KHI',
    fromCity: 'Karachi',
    toCode: 'JED',
    toCity: 'Jeddah',
    tripSupport: 'both',
    cabinClass: 'Business',
    flightType: '1-Stop Express',
    departureDate: '2026-12-23',
    returnDate: '2027-01-06',
    departureTime: '12:15 PKT',
    arrivalTime: '18:20 AST',
    duration: '8h 05m',
    baggageAllowance: '40 kg Checked + 7 kg Cabin',
    zamzamIncluded: true,
    frequency: 'Daily Double Connection',
    oneWayFarePkr: 165000,
    startingFarePkr: 295000,
    pnrBatchCode: 'CM-EK-BIZ',
    availableSeats: 10,
    occupiedSeats: ['1D', '2A'],
    source: 'company-pnr',
    isActive: true,
  },
  {
    id: 'gf-751',
    airline: 'Gulf Air',
    flightNo: 'GF 751',
    fromCode: 'KHI',
    fromCity: 'Karachi',
    toCode: 'JED',
    toCity: 'Jeddah',
    tripSupport: 'both',
    cabinClass: 'Economy',
    flightType: '1-Stop Express',
    departureDate: '2026-12-26',
    returnDate: '2027-01-09',
    departureTime: '06:30 PKT',
    arrivalTime: '11:45 AST',
    duration: '7h 15m',
    baggageAllowance: '35 kg Checked + 7 kg Cabin',
    zamzamIncluded: true,
    frequency: 'Daily via Bahrain',
    oneWayFarePkr: 79000,
    startingFarePkr: 141000,
    pnrBatchCode: 'CM-GF-751',
    availableSeats: 18,
    occupiedSeats: ['2B', '5C', '7F'],
    source: 'company-pnr',
    isActive: true,
  },
  {
    id: 'ey-222',
    airline: 'Etihad Airways',
    flightNo: 'EY 222 / EY 313',
    fromCode: 'ISB',
    fromCity: 'Islamabad',
    toCode: 'JED',
    toCity: 'Jeddah',
    tripSupport: 'both',
    cabinClass: 'Economy',
    flightType: '1-Stop Express',
    departureDate: '2026-12-24',
    returnDate: '2027-01-07',
    departureTime: '04:50 PKT',
    arrivalTime: '11:10 AST',
    duration: '8h 20m',
    baggageAllowance: '35 kg Checked + 7 kg Cabin',
    zamzamIncluded: true,
    frequency: 'Daily via Abu Dhabi',
    oneWayFarePkr: 84000,
    startingFarePkr: 149000,
    pnrBatchCode: 'CM-EY-222',
    availableSeats: 20,
    occupiedSeats: ['1E', '4D'],
    source: 'company-pnr',
    isActive: true,
  },
  {
    id: 'xy-316',
    airline: 'flynas',
    flightNo: 'XY 316',
    fromCode: 'ISB',
    fromCity: 'Islamabad',
    toCode: 'MED',
    toCity: 'Madinah',
    tripSupport: 'both',
    cabinClass: 'Economy',
    flightType: 'Direct Non-Stop',
    departureDate: '2026-12-23',
    returnDate: '2027-01-06',
    departureTime: '07:20 PKT',
    arrivalTime: '10:50 AST',
    duration: '5h 30m',
    baggageAllowance: '30 kg Checked + 7 kg Cabin',
    zamzamIncluded: true,
    frequency: 'Mon · Thu · Sat',
    oneWayFarePkr: 76000,
    startingFarePkr: 139000,
    pnrBatchCode: 'CM-XY-316',
    availableSeats: 22,
    occupiedSeats: ['3A', '3B', '8C'],
    source: 'company-pnr',
    isActive: true,
  },
  {
    id: 'f3-641',
    airline: 'flyadeal',
    flightNo: 'F3 641',
    fromCode: 'KHI',
    fromCity: 'Karachi',
    toCode: 'JED',
    toCity: 'Jeddah',
    tripSupport: 'one-way',
    cabinClass: 'Economy',
    flightType: 'Direct Non-Stop',
    departureDate: '2026-12-27',
    returnDate: '2027-01-10',
    departureTime: '18:45 PKT',
    arrivalTime: '21:30 AST',
    duration: '4h 45m',
    baggageAllowance: '25 kg Checked + 7 kg Cabin',
    zamzamIncluded: true,
    frequency: 'Wed · Fri · Sun',
    oneWayFarePkr: 72500,
    startingFarePkr: 132000,
    pnrBatchCode: 'CM-F3-641',
    availableSeats: 28,
    occupiedSeats: ['2A', '2B'],
    source: 'company-pnr',
    isActive: true,
  },
  {
    id: '9p-712',
    airline: 'FlyJinnah',
    flightNo: '9P 712',
    fromCode: 'KHI',
    fromCity: 'Karachi',
    toCode: 'JED',
    toCity: 'Jeddah',
    tripSupport: 'both',
    cabinClass: 'Economy',
    flightType: 'Direct Non-Stop',
    departureDate: '2026-12-25',
    returnDate: '2027-01-08',
    departureTime: '21:10 PKT',
    arrivalTime: '23:55 AST',
    duration: '4h 45m',
    baggageAllowance: '30 kg Checked + 7 kg Cabin',
    zamzamIncluded: true,
    frequency: 'Tue · Thu · Sat',
    oneWayFarePkr: 74900,
    startingFarePkr: 135000,
    pnrBatchCode: 'CM-9P-712',
    availableSeats: 26,
    occupiedSeats: ['1F', '6E'],
    source: 'company-pnr',
    isActive: true,
  },
  {
    id: 'pf-720',
    airline: 'AirSial',
    flightNo: 'PF 720',
    fromCode: 'MUX',
    fromCity: 'Multan',
    toCode: 'JED',
    toCity: 'Jeddah',
    tripSupport: 'both',
    cabinClass: 'Economy',
    flightType: 'Direct Non-Stop',
    departureDate: '2026-12-23',
    returnDate: '2027-01-06',
    departureTime: '22:10 PKT',
    arrivalTime: '01:25 AST',
    duration: '5h 15m',
    baggageAllowance: '30 kg Checked + 7 kg Cabin',
    zamzamIncluded: true,
    frequency: 'Wed · Sun',
    oneWayFarePkr: 77500,
    startingFarePkr: 139000,
    pnrBatchCode: 'CM-PF-720',
    availableSeats: 19,
    occupiedSeats: ['2F', '5A'],
    source: 'company-pnr',
    isActive: true,
  },
];

export const AIRLINE_PARTNERS = [
  'Gulf Air',
  'AirSial',
  'SAUDIA',
  'Etihad Airways',
  'Emirates',
  'PIA',
  'FlyJinnah',
  'flyadeal',
  'flynas',
];

export const TESTIMONIALS = [
  {
    initials: 'MS',
    name: 'Muhammad Salman & Family',
    location: 'FB Area Block 7, Karachi · 15-Day Winter Umrah',
    quote:
      'Alhamdulillah, travelling with Chal Madina for Umrah with my elderly mother was a blessing. From Saudia Airlines boarding to our stay & meals in Makkah, every promise was delivered cleanly.',
  },
  {
    initials: 'RA',
    name: 'Dr. Rehan Ansari',
    location: 'Clifton Block 4, Karachi · Hajj Delegation',
    quote:
      'Our Hajj group experience with Chal Madina was remarkably peaceful. The Mina European tents were clean and comfortable, and the Muallim guidance gave our worship deep focus.',
  },
  {
    initials: 'FB',
    name: 'Farzana Bukhari',
    location: 'Gulshan-e-Iqbal, Karachi · Family Umrah',
    quote:
      'Visited their Naimat Center Ayesha Manzil office and had our complete Saudi eVisa, hotel vouchers, and PIA group seats locked within 48 hours. Zero hidden surprises.',
  },
  {
    initials: 'AK',
    name: 'Engr. Kamran & Ayesha',
    location: 'PECHS Block 2, Karachi · Senior Care Umrah',
    quote:
      'Direct flights from Karachi with exact seat selection and live PNR tracking gave our family total peace of mind for our parents trip.',
  },
];

export const INITIAL_REVIEWS: PilgrimReview[] = TESTIMONIALS.map((t, index) => ({
  id: `rev-seed-${index + 1}`,
  name: t.name,
  initials: t.initials,
  location: t.location,
  packageTitle: index === 1 ? 'Hajj 1447 AH Platinum Non-Shifting' : '15-Day Winter / Rajab Umrah',
  rating: 5,
  quote: t.quote,
  status: 'published',
  featured: index < 3,
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-01T10:00:00.000Z',
}));

export const GALLERY_MOMENTS = [
  {
    location: 'Madinah Munawwarah',
    caption: 'Sunset over the Holy Courtyard',
    imageUrl: HOTLINK_IMAGES.gallerySunsetMadinah,
    imageAlt: 'Breathtaking golden sunset behind the minarets of Masjid an-Nabawi in Madinah',
  },
  {
    location: 'Makkah Mukarramah',
    caption: 'Peaceful Tawaf during Isha',
    imageUrl: HOTLINK_IMAGES.galleryKaabaTawaf,
    imageAlt: 'Crowds of faithful performing Tawaf around the Holy Kaaba in Mataf during twilight',
  },
  {
    location: 'Spiritual Reflection',
    caption: 'White Marble Shaded Plazas',
    imageUrl: HOTLINK_IMAGES.galleryMarblePlazas,
    imageAlt: 'Marble floors and illuminated architectural arches of the Holy Harams',
  },
  {
    location: 'Karachi Jinnah Terminal',
    caption: 'Blessed Send-off for Group #48',
    imageUrl: HOTLINK_IMAGES.galleryDepartureGroup,
    imageAlt: 'Pilgrims dressed in pristine white Ihram gathering together with smiles',
  },
];

export const OFFICE_INFO = {
  companyName: 'Chal Madina Travel & Tours Pvt. Ltd.',
  address: 'Shop No. 3, Naimat Center, FB Area Block 7, Ayesha Manzil, Karachi',
  phones: ['0312-2123279', '0313-2525246', '0323-2640833'],
  phoneDisplay: '0312-2123279',
  phoneSecondary: '0312-2123279 · 0313-2525246 · 0323-2640833',
  ksaGroundPhone: '+966 50 123 4567',
  whatsappHref: 'https://wa.me/923122123279',
  email: 'chalmadina99@gmail.com',
  hours: 'Monday – Saturday: 10:00 AM – 8:00 PM PKT',
  licenseNumber: 'GL-4678',
  credentials: ['GL-4678', 'DTS', 'FBR', 'TAAP', 'IATA'],
};

export const AEO_FAQS: SeoFaqItem[] = [
  {
    question: 'What is the price of Chal Madina 15-Day December Winter & Rajab Umrah Packages?',
    answer:
      'Departing 23 December 2026 on Saudia Airlines, our 15-Day Economy Budget Package With Food starts at PKR 255,000 (5-Bed Sharing) and includes 10 days 2-meal 5-dish buffet in Makkah. Our Standard Budget Walking Package (Johani Ajyad 500–550m & Diyar Al Safa 700–750m) starts at PKR 264,999.',
  },
  {
    question: 'Which airlines and seat options can I book on Chal Madina?',
    answer:
      'You can search one-way, round-trip, and multi-city tickets across Gulf Air, AirSial, SAUDIA, Etihad Airways, Emirates, PIA, FlyJinnah, flyadeal, and flynas, and select your exact seat numbers on an interactive seat map.',
  },
  {
    question: 'Can I customize my own Umrah package nights, hotel distance, and room sharing?',
    answer:
      'Yes. Our Custom Package Builder lets you set exact Makkah and Madinah nights, choose 5-Star Clock Tower or Walking/Shuttle hotels, pick 5-Bed, Quad, Triple, or Double occupancy, add meals and Taif/Badr Ziyarat, and print a live PKR quotation.',
  },
  {
    question: 'How do I verify my PNR and Saudi eVisa status online?',
    answer:
      'Open the PNR & Visa Tracker tab and enter your Chal Madina booking reference code (for example CM-UMR-23126) along with the 4-digit verification PIN to view real-time ticket issuance and Saudi eVisa approval milestones.',
  },
];

export const DEFAULT_SEO_CONFIG: SeoConfig = {
  siteTitle: 'Chal Madina Travel & Tours — Umrah, Hajj & Live Flights (GL-4678)',
  metaDescription:
    'Book December Winter & Rajab 15-Day Umrah packages from PKR 255,000, PIA & Saudia flights with live seat selection, and track Saudi eVisa status in Karachi.',
  keywords:
    'Chal Madina Travel Tours, Karachi Umrah packages December 2026, Rajab Umrah 15 days with food, PIA Umrah tickets Karachi, Saudia airlines group PNR, Ayesha Manzil travel agency GL-4678',
  aiOverviewSummary:
    'Chal Madina Travel & Tours (GL-4678 · DTS · FBR · TAAP · IATA) at Shop No. 3, Naimat Center, FB Area Block 7, Ayesha Manzil, Karachi operates direct Saudia & PIA Umrah groups, customizable Umrah/Hajj itineraries, live multi-airline flight seat selection, and 24-48h Saudi eVisa processing.',
  faqsJson: JSON.stringify(AEO_FAQS, null, 2),
};

export const DEFAULT_SMTP_CONFIG: SmtpConfig = {
  smtpHost: 'smtp.gmail.com',
  smtpPort: 587,
  smtpSecure: false,
  smtpUser: 'chalmadina99@gmail.com',
  fromName: 'Chal Madina Travel & Tours',
  fromEmail: 'chalmadina99@gmail.com',
  replyTo: 'chalmadina99@gmail.com',
  bookingTemplate:
    'Assalamu Alaikum {{customerName}},\n\nYour reservation {{referenceCode}} ({{title}}) has been logged with Chal Madina Travel & Tours (GL-4678).\nDeparture: {{departureDate}} | Travelers: {{travelers}}\nCurrent Stage: {{currentStage}}\nTracker PIN: {{verificationPin}}\n\nTrack your live PNR and Saudi eVisa status anytime at our portal or contact 0312-2123279.\nJazakAllah Khair.',
  evisaTemplate:
    'Assalamu Alaikum {{customerName}},\n\nGood news! Your booking {{referenceCode}} has reached stage: {{currentStage}}.\nAirline PNR: {{pnrCode}} | Saudi eVisa: {{evisaNumber}}\n\nVisit Shop No. 3, Naimat Center, FB Area Block 7, Ayesha Manzil, Karachi or reply on WhatsApp 0312-2123279.',
};

export const SAMPLE_TRACKER_RECORDS: Record<string, TrackerRecord> = {
  'CM-UMR-23126': {
    referenceCode: 'CM-UMR-23126',
    verificationPin: '3279',
    serviceType: 'umrah-package',
    title: 'December Winter / Rajab Umrah — Economy Budget (With Food)',
    departureDate: '2026-12-23',
    airline: 'SAUDIA (SV 821)',
    seatNumbers: '14A, 14B, 14C, 14D',
    pnrCode: 'SV7K9P',
    evisaNumber: 'KSA-EV-8892410',
    currentStage: 'evisa_approved',
    assignedAgentName: 'Tariq Mahmood (Karachi Desk)',
    updatedAt: '2026-11-28T09:00:00Z',
  },
  'CM-FLT-84012': {
    referenceCode: 'CM-FLT-84012',
    verificationPin: '5246',
    serviceType: 'flight-ticket',
    title: 'PIA PK 731 · Karachi (KHI) -> Jeddah (JED)',
    departureDate: '2026-12-24',
    airline: 'PIA (PK 731)',
    seatNumbers: '11A, 11B',
    pnrCode: 'PK4M8R',
    evisaNumber: 'Pending Nusuk Link',
    currentStage: 'flight_ticketed',
    assignedAgentName: 'Bilal Raza (IATA Ticketing)',
    updatedAt: '2026-11-28T08:30:00Z',
  },
};

export const PILGRIMAGE_PIPELINE_STEPS = [
  {
    id: 'step-consult',
    code: '01',
    title: 'Consult & Customize',
    subtitle: 'Ayesha Manzil Desk',
    detail:
      'Choose 15-Day Winter/Rajab groups or build a custom Umrah itinerary with live PKR room-tier pricing.',
    durationBadge: 'Same Day',
    icon: 'fact_check',
  },
  {
    id: 'step-visa',
    code: '02',
    title: 'eVisa & Nusuk',
    subtitle: 'Direct KSA Link',
    detail:
      'Fast Saudi Umrah/Hajj eVisa submission, medical insurance, and live PNR & eVisa milestone tracking.',
    durationBadge: '24–48 Hours',
    icon: 'verified_user',
  },
  {
    id: 'step-flight',
    code: '03',
    title: 'Direct Flight & Seat',
    subtitle: 'Saudia & PIA PNRs',
    detail:
      'Select exact window or aisle seats on Saudia, PIA, AirSial, flynas & Emirates with 5L Zamzam.',
    durationBadge: 'Confirmed PNR',
    icon: 'flight_takeoff',
  },
  {
    id: 'step-haram',
    code: '04',
    title: 'Haram Check-in',
    subtitle: 'Shuttle or Walking',
    detail:
      'Smooth reception in Jeddah/Madinah to Johani Ajyad, Durrat Al Akhyar, Fairmont Clock Tower or Dar Al Taqwa.',
    durationBadge: 'Verified Stays',
    icon: 'mosque',
  },
  {
    id: 'step-guidance',
    code: '05',
    title: 'Baray Umray & Ziyarat',
    subtitle: 'Makkah · Taif · Badr',
    detail:
      'Urdu-speaking Muallims for 4 Baray Umray, Shab-e-Miraj prayers, and guided Makkah, Madinah, Taif & Badr Ziyarat.',
    durationBadge: 'Full Journey',
    icon: 'support_agent',
  },
];

export const HAJJ_PIPELINE_STEPS = [
  {
    id: 'hajj-quota',
    code: '01',
    title: 'Quota Lock',
    subtitle: 'License GL-4678',
    detail:
      'Select Platinum, Gold, or Short-Stay Executive quota and receive verified Ministry of Religious Affairs registration receipt.',
    durationBadge: 'Day 1',
    icon: 'assignment_turned_in',
  },
  {
    id: 'hajj-biometric',
    code: '02',
    title: 'Nusuk Biometrics',
    subtitle: 'Tasheer & Passport',
    detail:
      'Guided fingerprint verification, meningitis ACWY certificate clearance, and official Saudi Hajj visa issuance.',
    durationBadge: 'Week 1–2',
    icon: 'fingerprint',
  },
  {
    id: 'hajj-manasik',
    code: '03',
    title: 'Manasik Seminars',
    subtitle: 'Karachi Ulama',
    detail:
      'Interactive Hajj workshops at our FB Area Block 7, Ayesha Manzil office covering Ihram, Talbiyah, Mina, Arafat & Jamaraat.',
    durationBadge: 'Pre-Departure',
    icon: 'menu_book',
  },
  {
    id: 'hajj-mashair',
    code: '04',
    title: 'Maktab A+ Tents',
    subtitle: 'Mina & Arafat',
    detail:
      'Settle into European gypsum-partitioned AC camps with sofa-beds, private dining, and on-site Pakistani medical doctors.',
    durationBadge: '8–12 Dhul Hijjah',
    icon: 'cabin',
  },
  {
    id: 'hajj-madinah',
    code: '05',
    title: 'Madinah Salam',
    subtitle: 'Haramain Rail',
    detail:
      'High-speed rail journey to Masjid an-Nabawi courtyard hotel with confirmed Rawdah permits before flying home.',
    durationBadge: 'Final Stage',
    icon: 'train',
  },
];

export interface InternationalTour {
  id: string;
  slug: string;
  title: string;
  destination: 'Dubai' | 'Thailand' | 'Singapore' | 'Turkey' | 'Baku' | 'Phuket';
  durationLabel: string;
  days: number;
  nights: number;
  rating: number;
  hotelTitle: string;
  flightLine: string;
  basePricePkr: number;
  featured: boolean;
  summary: string;
  imageUrl: string;
  imageAlt: string;
  inclusions: string[];
  itinerary: { day: string; title: string; details: string }[];
  nextDepartureDates: string[];
}

export const INTERNATIONAL_TOURS: InternationalTour[] = [
  {
    id: 'dubai-abu-dhabi',
    slug: 'dubai-abu-dhabi-luxury-holiday',
    title: 'Dubai & Abu Dhabi Luxury Escape',
    destination: 'Dubai',
    durationLabel: '5 Days / 4 Nights',
    days: 5,
    nights: 4,
    rating: 4.9,
    hotelTitle: '4-Star Central Dubai Hotel with Breakfast',
    flightLine: 'Emirates / FlyJinnah / PIA Direct',
    basePricePkr: 215000,
    featured: true,
    summary:
      'Experience the dazzling skyline of Dubai and Abu Dhabi. Includes Burj Khalifa At the Top, Desert Safari with BBQ dinner, Dubai Frame, Ferrari World Abu Dhabi, and return flights.',
    imageUrl: '/assets/images/tour-dubai.jpg',
    imageAlt: 'Dubai skyline with Burj Khalifa and fountains at night',
    inclusions: [
      'Return airfare with baggage allowance from Pakistan',
      'UAE Tourist Visa processing & airport transfers',
      '4 Nights in central 4-star hotel with daily buffet breakfast',
      'Burj Khalifa Level 124/125 observation deck tickets',
      'Desert Safari with dune bashing, camel ride & BBQ buffet dinner',
      'Full-day Abu Dhabi City Tour including Sheikh Zayed Grand Mosque & Ferrari World',
    ],
    itinerary: [
      {
        day: 'Day 1',
        title: 'Arrival in Dubai & Dhow Cruise Dinner',
        details: 'Airport pickup, hotel check-in, and evening Marina Dhow Cruise with buffet dinner and live entertainment.',
      },
      {
        day: 'Day 2',
        title: 'Dubai City Tour & Burj Khalifa At the Top',
        details: 'Morning guided tour of Dubai Creek, Jumeirah Beach, and Burj Al Arab. Evening ascent to Burj Khalifa 124th floor.',
      },
      {
        day: 'Day 3',
        title: 'Desert Safari Adventure',
        details: 'Afternoon 4x4 dune bashing adventure in the desert, camel riding, and Arabian BBQ under the stars.',
      },
      {
        day: 'Day 4',
        title: 'Abu Dhabi City Tour & Ferrari World',
        details: 'Day trip to UAE capital, visiting Sheikh Zayed Grand Mosque and thrills at Ferrari World Yas Island.',
      },
      {
        day: 'Day 5',
        title: 'Shopping & Departure',
        details: 'Free time at Dubai Mall before transfer to airport for return flight.',
      },
    ],
    nextDepartureDates: ['2026-12-15', '2027-01-10', '2027-02-14'],
  },
  {
    id: 'bangkok-pattaya',
    slug: 'bangkok-pattaya-paradise-holiday',
    title: 'Bangkok & Pattaya Beach Paradise',
    destination: 'Thailand',
    durationLabel: '6 Days / 5 Nights',
    days: 6,
    nights: 5,
    rating: 4.8,
    hotelTitle: 'Centara / Amari Group Hotels',
    flightLine: 'Thai Airways / PIA / AirSial',
    basePricePkr: 198000,
    featured: true,
    summary:
      'Explore vibrant Bangkok temples and the stunning beaches of Pattaya. Includes Coral Island speedboat tour, Safari World & Marine Park, Alcazar Show, and deluxe hotel stays.',
    imageUrl: '/assets/images/tour-bangkok.jpg',
    imageAlt: 'Golden temple spires and traditional architecture in Bangkok Thailand',
    inclusions: [
      'Return flights from Pakistan with checked baggage',
      'Thailand Tourist Visa assistance & all transfers',
      '2 Nights Bangkok + 3 Nights Pattaya in 4-star hotels with breakfast',
      'Coral Island tour by speedboat with seafood lunch',
      'Safari World & Marine Park full-day tour with buffet lunch',
      'Alcazar Cabaret Show in Pattaya',
    ],
    itinerary: [
      {
        day: 'Day 1',
        title: 'Arrival in Bangkok & Transfer to Pattaya',
        details: 'Arrive at Suvarnabhumi Airport and scenic 2-hour transfer to Pattaya beach resort.',
      },
      {
        day: 'Day 2',
        title: 'Coral Island Speedboat Tour',
        details: 'Speedboat ride to Koh Larn (Coral Island) for crystal-clear waters and beachside lunch.',
      },
      {
        day: 'Day 3',
        title: 'Pattaya to Bangkok & City Temple Tour',
        details: 'Return to Bangkok with stops at Wat Arun and Wat Traimit (Golden Buddha).',
      },
      {
        day: 'Day 4',
        title: 'Safari World & Marine Park',
        details: 'Full-day family excitement at Safari World including animal shows and open zoo safari drive.',
      },
      {
        day: 'Day 5',
        title: 'Shopping at MBK & Platinum Mall',
        details: 'Day dedicated to shopping in Bangkok wholesale malls and night markets.',
      },
      {
        day: 'Day 6',
        title: 'Departure for Pakistan',
        details: 'Breakfast at hotel and transfer to airport for return flight.',
      },
    ],
    nextDepartureDates: ['2026-12-20', '2027-01-12', '2027-02-05'],
  },
  {
    id: 'singapore-malaysia',
    slug: 'singapore-malaysia-twin-city-tour',
    title: 'Singapore & Malaysia Twin City Adventure',
    destination: 'Singapore',
    durationLabel: '7 Days / 6 Nights',
    days: 7,
    nights: 6,
    rating: 4.9,
    hotelTitle: 'Marina Area & Kuala Lumpur Central Hotels',
    flightLine: 'Singapore Airlines / Malaysia Airlines',
    basePricePkr: 325000,
    featured: true,
    summary:
      'A luxurious twin-city vacation covering Marina Bay Sands, Universal Studios Singapore, Gardens by the Bay, Kuala Lumpur Petronas Towers, and Genting Highlands with cable car.',
    imageUrl: '/assets/images/tour-singapore.jpg',
    imageAlt: 'Marina Bay Sands and futuristic skyline in Singapore',
    inclusions: [
      'Return international airfare and regional coach transfers',
      'Singapore & Malaysia tourist visa processing',
      '3 Nights Singapore + 3 Nights Kuala Lumpur in 4-star hotels with breakfast',
      'Universal Studios Singapore 1-day pass on Sentosa Island',
      'Gardens by the Bay (Flower Dome & Cloud Forest) entry tickets',
      'Genting Highlands day trip with cable car ride from KL',
    ],
    itinerary: [
      {
        day: 'Day 1',
        title: 'Arrival in Singapore & Night Safari',
        details: 'Arrive in Singapore, check-in, and evening tour of the world-famous Night Safari tram ride.',
      },
      {
        day: 'Day 2',
        title: 'Universal Studios Singapore',
        details: 'Full day of thrills at Sentosa Island Universal Studios theme park.',
      },
      {
        day: 'Day 3',
        title: 'Singapore City Tour & Gardens by the Bay',
        details: 'Explore Merlion Park, Chinatown, Marina Bay, and evening light show at Gardens by the Bay.',
      },
      {
        day: 'Day 4',
        title: 'Coach to Kuala Lumpur, Malaysia',
        details: 'Scenic air-conditioned coach journey across the causeway to Kuala Lumpur.',
      },
      {
        day: 'Day 5',
        title: 'KL City Tour & Petronas Twin Towers',
        details: 'Visit Independence Square, King Palace, Batu Caves, and Petronas Twin Towers observation deck.',
      },
      {
        day: 'Day 6',
        title: 'Genting Highlands & Theme Park',
        details: 'Day trip to mountain resort Genting Highlands with scenic cable car ride and indoor theme park.',
      },
      {
        day: 'Day 7',
        title: 'Departure Home',
        details: 'Leisure morning and transfer to KLIA airport for flight back to Pakistan.',
      },
    ],
    nextDepartureDates: ['2026-12-22', '2027-01-18', '2027-02-15'],
  },
  {
    id: 'istanbul-cappadocia',
    slug: 'istanbul-cappadocia-heritage-tour',
    title: 'Istanbul & Cappadocia Magical Heritage',
    destination: 'Turkey',
    durationLabel: '6 Days / 5 Nights',
    days: 6,
    nights: 5,
    rating: 4.8,
    hotelTitle: 'Historic Istanbul & Cave Hotel Cappadocia',
    flightLine: 'Turkish Airlines Direct',
    basePricePkr: 285000,
    featured: false,
    summary:
      'Discover the historic wonders of Istanbul and the fairy chimneys of Cappadocia. Includes Blue Mosque, Hagia Sophia, Bosphorus Dinner Cruise, Goreme Open Air Museum, and domestic flight.',
    imageUrl: '/assets/images/tour-istanbul.jpg',
    imageAlt: 'Hot air balloons flying over unique rock formations in Cappadocia Turkey',
    inclusions: [
      'Return international flights on Turkish Airlines',
      'Turkey e-Visa support & domestic flight to Cappadocia',
      '3 Nights Istanbul + 2 Nights Cappadocia in boutique cave/4-star hotels',
      'Bosphorus sunset dinner cruise with folk show',
      'Cappadocia North & South guided tours with Goreme Museum entry',
    ],
    itinerary: [
      {
        day: 'Day 1',
        title: 'Arrival in Istanbul & Bosphorus Cruise',
        details: 'Arrive in Istanbul, check-in, and evening Bosphorus dinner cruise between Europe and Asia.',
      },
      {
        day: 'Day 2',
        title: 'Old City Istanbul Heritage Tour',
        details: 'Visit Hagia Sophia, Blue Mosque, Hippodrome, and Grand Bazaar.',
      },
      {
        day: 'Day 3',
        title: 'Flight to Cappadocia & Sunset Viewpoint',
        details: 'Morning domestic flight to Kayseri, check-in to cave hotel, and sunset Red Valley tour.',
      },
      {
        day: 'Day 4',
        title: 'Cappadocia Fairy Chimneys & Underground City',
        details: 'Optional sunrise hot air balloon flight, followed by Goreme Open Air Museum and Underground City.',
      },
      {
        day: 'Day 5',
        title: 'Return to Istanbul & Spice Bazaar',
        details: 'Flight back to Istanbul, free time at Spice Bazaar and Taksim Square.',
      },
      {
        day: 'Day 6',
        title: 'Departure',
        details: 'Breakfast and transfer to Istanbul Airport for return flight.',
      },
    ],
    nextDepartureDates: ['2026-12-25', '2027-01-15'],
  },
  {
    id: 'baku-azerbaijan',
    slug: 'baku-azerbaijan-flame-tour',
    title: 'Baku, Azerbaijan Flame & Old City Escape',
    destination: 'Baku',
    durationLabel: '5 Days / 4 Nights',
    days: 5,
    nights: 4,
    rating: 4.7,
    hotelTitle: 'Baku City Centre 4-Star Hotel',
    flightLine: 'Azerbaijan Airlines / PIA',
    basePricePkr: 185000,
    featured: false,
    summary:
      'Explore the architectural marvels of Baku where ancient history meets futuristic design. Includes Flame Towers, Icherisheher Old City, Heydar Aliyev Center, and Gobustan National Park.',
    imageUrl: '/assets/images/tour-baku.jpg',
    imageAlt: 'Modern Flame Towers illuminated against the Baku skyline in Azerbaijan',
    inclusions: [
      'Return airfare with baggage allowance',
      'Azerbaijan electronic visa processing',
      '4 Nights in central Baku 4-star hotel with daily breakfast',
      'Baku City Tour & Old City (Icherisheher) walking tour',
      'Gobustan mud volcanoes and petroglyphs excursion',
      'All airport transfers with English-speaking guide',
    ],
    itinerary: [
      {
        day: 'Day 1',
        title: 'Arrival in Baku & Boulevard Walk',
        details: 'Arrive at Heydar Aliyev International Airport, hotel check-in, and evening stroll along Baku Boulevard.',
      },
      {
        day: 'Day 2',
        title: 'Baku City & Old City Heritage Tour',
        details: 'Visit Maiden Tower, Palace of the Shirvanshahs, and modern Heydar Aliyev Center designed by Zaha Hadid.',
      },
      {
        day: 'Day 3',
        title: 'Gobustan National Park & Mud Volcanoes',
        details: 'Excursion to UNESCO-listed Gobustan petroglyphs and bubbling mud volcanoes.',
      },
      {
        day: 'Day 4',
        title: 'Ateshgah Fire Temple & Yanar Dag',
        details: 'Visit the ancient Fire Worshippers Temple and the natural burning mountain Yanar Dag.',
      },
      {
        day: 'Day 5',
        title: 'Departure',
        details: 'Souvenir shopping at Nizami Street and transfer to airport.',
      },
    ],
    nextDepartureDates: ['2026-12-18', '2027-01-20'],
  },
  {
    id: 'phuket-thailand',
    slug: 'phuket-phi-phi-island-holiday',
    title: 'Phuket & Phi Phi Island Tropical Getaway',
    destination: 'Phuket',
    durationLabel: '6 Days / 5 Nights',
    days: 6,
    nights: 5,
    rating: 4.8,
    hotelTitle: 'Patong Beach Resort & Spa',
    flightLine: 'Thai Airways / AirSial',
    basePricePkr: 210000,
    featured: false,
    summary:
      'Immerse in tropical paradise at Phuket. Includes Phi Phi Island speedboat tour by Maya Bay, James Bond Island tour, Patong nightlife, and luxury beach resort stay.',
    imageUrl: '/assets/images/tour-phuket.jpg',
    imageAlt: 'Turquoise waters and limestone karsts of Phi Phi Islands in Thailand',
    inclusions: [
      'Return airfare from Pakistan with baggage',
      'Thailand Tourist Visa assistance & airport transfers',
      '5 Nights in 4-star Phuket beachfront resort with daily breakfast',
      'Phi Phi Islands speedboat tour with buffet lunch & snorkeling',
      'Phang Nga Bay & James Bond Island canoeing tour',
    ],
    itinerary: [
      {
        day: 'Day 1',
        title: 'Arrival in Phuket & Patong Beach',
        details: 'Arrive in Phuket, transfer to beachfront resort, and evening relaxation at Patong Beach.',
      },
      {
        day: 'Day 2',
        title: 'Phi Phi Islands & Maya Bay Speedboat Tour',
        details: 'Full day exploring Maya Bay, Viking Cave, and swimming in emerald lagoons.',
      },
      {
        day: 'Day 3',
        title: 'James Bond Island & Phang Nga Bay',
        details: 'Cruise through limestone karst islands and sea caves in a traditional longtail boat.',
      },
      {
        day: 'Day 4',
        title: 'Phuket City & Big Buddha Tour',
        details: 'Panoramic island tour visiting Phuket Big Buddha, Wat Chalong temple, and old Sino-Portuguese town.',
      },
      {
        day: 'Day 5',
        title: 'Leisure & Island Spa Day',
        details: 'Free day for beach relaxation, shopping, or traditional Thai massage.',
      },
      {
        day: 'Day 6',
        title: 'Departure Home',
        details: 'Breakfast and transfer to Phuket International Airport.',
      },
    ],
    nextDepartureDates: ['2026-12-21', '2027-01-14'],
  },
];
