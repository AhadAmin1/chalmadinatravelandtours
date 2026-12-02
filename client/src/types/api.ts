export interface ImageRef {
  url: string;
  publicId: string;
  alt: string;
}

export interface DualCalendar {
  iso: string;
  gregorian: {
    formatted: string;
    year: number;
    month: number;
    day: number;
  };
  hijri: {
    formatted: string;
    year: number | null;
    month: number | null;
    day: number | null;
    calendar: string;
  };
}

export interface NavLinkItem {
  label: string;
  href: string;
  order: number;
  isExternal?: boolean;
}

export interface FooterLinkItem {
  group: string;
  label: string;
  href: string;
  order: number;
  isExternal?: boolean;
}

export interface SiteSettings {
  _id?: string;
  logo?: ImageRef;
  favicon?: ImageRef;
  brandName: string;
  tagline?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  mapLink?: string;
  licenseNumber?: string;
  socials?: {
    facebook?: string;
    instagram?: string;
    youtube?: string;
    twitter?: string;
    tiktok?: string;
    linkedin?: string;
  };
  themeColors?: {
    primary?: string;
    secondary?: string;
    accent?: string;
    background?: string;
    surface?: string;
    text?: string;
  };
  navbarLinks?: NavLinkItem[];
  footerLinks?: FooterLinkItem[];
  footerText?: string;
  defaultSeo?: {
    title?: string;
    metaDescription?: string;
    ogImage?: ImageRef;
  };
}

export interface SiteSettingsPayload {
  settings: SiteSettings | null;
  calendar: DualCalendar;
  jsonLd?: Record<string, unknown>;
}

export interface PageSection {
  sectionKey: string;
  title?: string;
  subtitle?: string;
  content?: string;
  ctaLabel?: string;
  ctaHref?: string;
  media?: ImageRef;
  items?: Array<Record<string, unknown>>;
  order?: number;
  isVisible?: boolean;
}

export interface PageContent {
  _id: string;
  key: string;
  title: string;
  hero?: {
    title?: string;
    subtitle?: string;
    ctaLabel?: string;
    ctaHref?: string;
    secondaryCtaLabel?: string;
    secondaryCtaHref?: string;
    media?: ImageRef;
  };
  stats?: Array<{
    label: string;
    value: string;
    suffix?: string;
    icon?: string;
  }>;
  aboutText?: string;
  mission?: string;
  vision?: string;
  team?: Array<{
    name: string;
    role: string;
    bio?: string;
    image?: ImageRef;
    order?: number;
  }>;
  sections?: PageSection[];
  seo?: {
    title: string;
    metaDescription: string;
    ogImage?: ImageRef | null;
  };
  jsonLd?: Record<string, unknown>;
}

export interface DepartureDateItem {
  date: string;
  returnDate?: string | null;
  seatsTotal: number;
  seatsAvailable: number;
  status: 'Open' | 'Filling Fast' | 'Closed';
  isPast?: boolean;
  notes?: string;
}

export interface PackageHotelItem {
  hotel?: {
    _id: string;
    name: string;
    slug: string;
    city: string;
    starRating: number;
    distanceFromHaram?: string;
    amenities?: string[];
    images?: ImageRef[];
  } | null;
  name: string;
  city?: string;
  nights?: number;
  distanceFromHaram?: string;
  stars?: number;
}

export type PackageCategory = 'umrah' | 'hajj' | 'ziyarat' | 'flights' | 'visa';

export interface PackageItem {
  _id: string;
  title: string;
  slug: string;
  category: PackageCategory;
  shortDescription?: string;
  description?: string;
  price: number;
  currency: string;
  duration?: {
    days: number;
    nights: number;
    label?: string;
  };
  hotels?: PackageHotelItem[];
  inclusions?: string[];
  exclusions?: string[];
  itinerary?: Array<{
    day: number;
    title: string;
    description?: string;
    city?: string;
  }>;
  departureDates?: DepartureDateItem[];
  images?: ImageRef[];
  featured?: boolean;
  seo?: {
    title?: string;
    metaDescription?: string;
    ogImage?: ImageRef | null;
  };
  jsonLd?: Array<Record<string, unknown>>;
}

export interface HotelItem {
  _id: string;
  name: string;
  slug: string;
  city: string;
  starRating: number;
  distanceFromHaram?: string;
  description?: string;
  amenities?: string[];
  images?: ImageRef[];
  featured?: boolean;
}

export interface ServiceItem {
  _id: string;
  title: string;
  slug: string;
  icon?: string;
  shortDescription?: string;
  description?: string;
  features?: string[];
  image?: ImageRef;
  featured?: boolean;
}

export interface GalleryItem {
  _id: string;
  title: string;
  category: 'umrah' | 'hajj' | 'ziyarat' | 'hotels' | 'events';
  caption?: string;
  image: ImageRef;
  featured?: boolean;
}

export interface TestimonialItem {
  _id: string;
  pilgrimName: string;
  location?: string;
  packageTitle?: string;
  rating: number;
  quote: string;
  travelMonth?: string;
  avatar?: ImageRef;
  featured?: boolean;
}

export interface FaqItem {
  _id: string;
  question: string;
  answer: string;
  category: string;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
