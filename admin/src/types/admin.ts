export type UserRole = 'superadmin' | 'editor';
export type ContentStatus = 'draft' | 'published';

export interface ImageRef {
  url: string;
  publicId: string;
  alt: string;
}

export interface AuthUser {
  _id: string;
  id?: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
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

export interface DashboardOverview {
  counts: {
    inquiries: {
      total: number;
      byStatus: {
        New: number;
        Contacted: number;
        Confirmed: number;
        Closed: number;
      };
    };
    packages: {
      total: number;
      published: number;
      byCategory: Record<string, number>;
    };
    media: number;
    hotels: number;
    services: number;
    faqs: number;
  };
  last30DaysChart: Array<{
    date: string;
    inquiries: number;
    bookings: number;
    total: number;
  }>;
  recentInquiries: Array<{
    _id: string;
    referenceCode: string;
    type: 'inquiry' | 'booking';
    status: 'New' | 'Contacted' | 'Confirmed' | 'Closed';
    name: string;
    phone: string;
    packageSnapshot?: { title?: string };
    createdAt: string;
  }>;
  recentActivity: Array<{
    _id: string;
    userEmail: string;
    userRole: string;
    action: string;
    entity: string;
    summary: string;
    createdAt: string;
  }>;
  calendar: DualCalendar;
}

export interface NavLinkItem {
  label: string;
  href: string;
  order: number;
  isExternal: boolean;
}

export interface FooterLinkItem {
  group: string;
  label: string;
  href: string;
  order: number;
  isExternal: boolean;
}

export interface SiteSettings {
  _id?: string;
  logo: ImageRef;
  favicon: ImageRef;
  brandName: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  mapLink: string;
  licenseNumber: string;
  socials: {
    facebook: string;
    instagram: string;
    youtube: string;
    twitter: string;
    tiktok: string;
    linkedin: string;
  };
  themeColors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    text: string;
  };
  navbarLinks: NavLinkItem[];
  footerLinks: FooterLinkItem[];
  footerText: string;
  defaultSeo: {
    title: string;
    metaDescription: string;
    ogImage: ImageRef;
  };
  status: ContentStatus;
}

export interface PageStatItem {
  label: string;
  value: string;
  suffix: string;
  icon: string;
}

export interface PageTeamMember {
  name: string;
  role: string;
  bio: string;
  image: ImageRef;
  order: number;
}

export interface PageSectionItem {
  sectionKey: string;
  title: string;
  subtitle: string;
  content: string;
  ctaLabel: string;
  ctaHref: string;
  media: ImageRef;
  items: Array<Record<string, unknown>>;
  order: number;
  isVisible: boolean;
}

export interface PageContent {
  _id?: string;
  key: string;
  title: string;
  hero: {
    title: string;
    subtitle: string;
    ctaLabel: string;
    ctaHref: string;
    secondaryCtaLabel: string;
    secondaryCtaHref: string;
    media: ImageRef;
  };
  stats: PageStatItem[];
  aboutText: string;
  mission: string;
  vision: string;
  team: PageTeamMember[];
  sections: PageSectionItem[];
  seoTitle: string;
  metaDescription: string;
  ogImage: ImageRef;
  status: ContentStatus;
  isActive: boolean;
  updatedAt?: string;
}

export type PackageCategory = 'umrah' | 'hajj' | 'ziyarat' | 'flights' | 'visa';

export interface PackageHotelItem {
  hotel?: string | { _id: string; name: string } | null;
  name: string;
  city: string;
  nights: number;
  distanceFromHaram: string;
  stars: number;
}

export interface PackageItineraryDay {
  day: number;
  title: string;
  description: string;
  city: string;
}

export interface PackageDepartureDate {
  date: string;
  returnDate?: string | null;
  seatsTotal: number;
  seatsAvailable: number;
  status: 'Open' | 'Filling Fast' | 'Closed';
  notes: string;
}

export interface PackageRecord {
  _id: string;
  title: string;
  slug: string;
  category: PackageCategory;
  shortDescription: string;
  description: string;
  price: number;
  currency: string;
  duration: {
    days: number;
    nights: number;
    label: string;
  };
  hotels: PackageHotelItem[];
  inclusions: string[];
  exclusions: string[];
  itinerary: PackageItineraryDay[];
  departureDates: PackageDepartureDate[];
  images: ImageRef[];
  featured: boolean;
  isActive: boolean;
  status: ContentStatus;
  order: number;
  seoTitle?: string;
  metaDescription?: string;
  ogImage?: ImageRef;
  updatedAt?: string;
}

export type HotelCity = 'Makkah' | 'Madinah' | 'Karbala' | 'Najaf' | 'Jerusalem' | 'Jeddah' | 'Other';

export interface HotelRecord {
  _id: string;
  name: string;
  slug: string;
  city: HotelCity;
  starRating: number;
  distanceFromHaram: string;
  description: string;
  amenities: string[];
  images: ImageRef[];
  featured: boolean;
  isActive: boolean;
  status: ContentStatus;
  order: number;
}

export interface ServiceRecord {
  _id: string;
  title: string;
  slug: string;
  icon: string;
  shortDescription: string;
  description: string;
  features: string[];
  image: ImageRef;
  featured: boolean;
  isActive: boolean;
  status: ContentStatus;
  order: number;
}

export interface GalleryRecord {
  _id: string;
  title: string;
  category: 'umrah' | 'hajj' | 'ziyarat' | 'hotels' | 'events';
  caption: string;
  image: ImageRef;
  featured: boolean;
  isActive: boolean;
  status: ContentStatus;
  order: number;
}

export interface TestimonialRecord {
  _id: string;
  pilgrimName: string;
  location: string;
  packageTitle: string;
  rating: number;
  quote: string;
  travelMonth: string;
  avatar: ImageRef;
  featured: boolean;
  isActive: boolean;
  status: ContentStatus;
  order: number;
}

export interface FaqRecord {
  _id: string;
  question: string;
  answer: string;
  category: 'umrah' | 'hajj' | 'ziyarat' | 'visa' | 'flights' | 'general';
  isActive: boolean;
  status: ContentStatus;
  order: number;
}

export interface MediaAsset {
  _id: string;
  url: string;
  publicId: string;
  thumbnailUrl?: string;
  thumbnailPublicId?: string;
  storage: 'local' | 'cloudinary';
  folder: string;
  originalName: string;
  filename: string;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  alt: string;
  createdAt: string;
}

export type InquiryStatus = 'New' | 'Contacted' | 'Confirmed' | 'Closed';

export interface InquiryRecord {
  _id: string;
  referenceCode: string;
  type: 'inquiry' | 'booking';
  status: InquiryStatus;
  name: string;
  email: string;
  phone: string;
  whatsapp: string;
  travelersCount: number;
  preferredDepartureDate?: string | null;
  message: string;
  packageId?: { _id: string; title: string; slug: string; category: string; price: number; currency: string } | null;
  packageSnapshot?: {
    title?: string;
    slug?: string;
    category?: string;
    price?: number;
    currency?: string;
  };
  whatsappLink?: string;
  notes: Array<{
    _id?: string;
    text: string;
    authorEmail: string;
    createdAt: string;
  }>;
  sourcePage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLogRecord {
  _id: string;
  userEmail: string;
  userRole: string;
  action: string;
  entity: string;
  entityId?: string;
  summary: string;
  ip?: string;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
