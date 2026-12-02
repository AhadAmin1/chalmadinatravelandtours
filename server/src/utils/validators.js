const { z } = require('zod');
const { isSafeUrl } = require('../utils/sanitize');

const safeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((val) => !val || isSafeUrl(val), { message: 'URL must use http, https, or relative path' });

const imageRefSchema = z.object({
  url: safeUrlSchema.default(''),
  publicId: z.string().trim().max(300).default(''),
  alt: z.string().trim().max(200).default(''),
});

const objectIdParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid resource ID'),
});

const statusEnum = z.enum(['draft', 'published']);

const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  sort: z.string().trim().max(60).optional(),
  status: statusEnum.optional(),
  category: z.string().trim().max(60).optional(),
  featured: z.enum(['true', 'false']).optional(),
  isActive: z.enum(['true', 'false']).optional(),
  city: z.string().trim().max(60).optional(),
  hidePast: z.enum(['true', 'false']).optional(),
});

// Auth schemas
const loginSchema = z.object({
  email: z.string().trim().email().max(180),
  password: z.string().min(1).max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Must contain an uppercase letter')
    .regex(/[0-9]/, 'Must contain a number'),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(180),
});

const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Must contain an uppercase letter')
    .regex(/[0-9]/, 'Must contain a number'),
});

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  password: z.string().min(8).max(128),
  role: z.enum(['superadmin', 'editor']).default('editor'),
  isActive: z.boolean().default(true),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(['superadmin', 'editor']).optional(),
  isActive: z.boolean().optional(),
});

// Site Settings
const siteSettingsSchema = z.object({
  logo: imageRefSchema.optional(),
  favicon: imageRefSchema.optional(),
  brandName: z.string().trim().min(2).max(140).optional(),
  tagline: z.string().trim().max(240).optional(),
  phone: z.string().trim().max(40).optional(),
  whatsapp: z.string().trim().max(40).optional(),
  email: z.string().trim().email().or(z.literal('')).optional(),
  address: z.string().trim().max(300).optional(),
  mapLink: safeUrlSchema.optional(),
  licenseNumber: z.string().trim().max(80).optional(),
  socials: z
    .object({
      facebook: safeUrlSchema.optional(),
      instagram: safeUrlSchema.optional(),
      youtube: safeUrlSchema.optional(),
      twitter: safeUrlSchema.optional(),
      tiktok: safeUrlSchema.optional(),
      linkedin: safeUrlSchema.optional(),
    })
    .optional(),
  themeColors: z
    .object({
      primary: z.string().trim().max(30).optional(),
      secondary: z.string().trim().max(30).optional(),
      accent: z.string().trim().max(30).optional(),
      background: z.string().trim().max(30).optional(),
      surface: z.string().trim().max(30).optional(),
      text: z.string().trim().max(30).optional(),
    })
    .optional(),
  navbarLinks: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(60),
        href: safeUrlSchema,
        order: z.number().int().min(0).default(0),
        isExternal: z.boolean().default(false),
      })
    )
    .optional(),
  footerLinks: z
    .array(
      z.object({
        group: z.string().trim().max(60).default('Quick Links'),
        label: z.string().trim().min(1).max(60),
        href: safeUrlSchema,
        order: z.number().int().min(0).default(0),
        isExternal: z.boolean().default(false),
      })
    )
    .optional(),
  footerText: z.string().trim().max(300).optional(),
  defaultSeo: z
    .object({
      title: z.string().trim().max(160).optional(),
      metaDescription: z.string().trim().max(320).optional(),
      ogImage: imageRefSchema.optional(),
    })
    .optional(),
  status: statusEnum.optional(),
});

// Page Content
const pageContentSchema = z.object({
  key: z.string().trim().min(2).max(60).optional(),
  title: z.string().trim().min(2).max(160),
  hero: z
    .object({
      title: z.string().trim().max(200).default(''),
      subtitle: z.string().trim().max(500).default(''),
      ctaLabel: z.string().trim().max(80).default(''),
      ctaHref: safeUrlSchema.default(''),
      secondaryCtaLabel: z.string().trim().max(80).default(''),
      secondaryCtaHref: safeUrlSchema.default(''),
      media: imageRefSchema.optional(),
    })
    .optional(),
  stats: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(80),
        value: z.string().trim().min(1).max(40),
        suffix: z.string().trim().max(20).default(''),
        icon: z.string().trim().max(50).default(''),
      })
    )
    .optional(),
  aboutText: z.string().trim().max(8000).optional(),
  mission: z.string().trim().max(4000).optional(),
  vision: z.string().trim().max(4000).optional(),
  team: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        role: z.string().trim().min(1).max(120),
        bio: z.string().trim().max(1000).default(''),
        image: imageRefSchema.optional(),
        order: z.number().int().min(0).default(0),
      })
    )
    .optional(),
  sections: z
    .array(
      z.object({
        sectionKey: z.string().trim().min(1).max(80),
        title: z.string().trim().max(200).default(''),
        subtitle: z.string().trim().max(500).default(''),
        content: z.string().trim().max(10000).default(''),
        ctaLabel: z.string().trim().max(80).default(''),
        ctaHref: safeUrlSchema.default(''),
        media: imageRefSchema.optional(),
        items: z.array(z.any()).default([]),
        order: z.number().int().min(0).default(0),
        isVisible: z.boolean().default(true),
      })
    )
    .optional(),
  seoTitle: z.string().trim().max(160).optional(),
  metaDescription: z.string().trim().max(320).optional(),
  ogImage: imageRefSchema.optional(),
  status: statusEnum.optional(),
  isActive: z.boolean().optional(),
});

// Package
const packageSchema = z.object({
  title: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(180).optional(),
  category: z.enum(['umrah', 'hajj', 'ziyarat', 'flights', 'visa']),
  shortDescription: z.string().trim().max(400).optional(),
  description: z.string().trim().max(12000).optional(),
  price: z.coerce.number().min(0),
  currency: z.string().trim().min(3).max(5).default('USD'),
  duration: z
    .object({
      days: z.coerce.number().int().min(1).default(14),
      nights: z.coerce.number().int().min(0).default(13),
      label: z.string().trim().max(60).default(''),
    })
    .optional(),
  hotels: z
    .array(
      z.object({
        hotel: z.string().regex(/^[a-f\d]{24}$/i).nullable().optional(),
        name: z.string().trim().min(1).max(160),
        city: z.string().trim().max(60).default(''),
        nights: z.coerce.number().int().min(0).default(0),
        distanceFromHaram: z.string().trim().max(80).default(''),
        stars: z.coerce.number().int().min(1).max(5).default(5),
      })
    )
    .optional(),
  inclusions: z.array(z.string().trim().max(240)).optional(),
  exclusions: z.array(z.string().trim().max(240)).optional(),
  itinerary: z
    .array(
      z.object({
        day: z.coerce.number().int().min(1),
        title: z.string().trim().min(1).max(180),
        description: z.string().trim().max(2000).default(''),
        city: z.string().trim().max(60).default(''),
      })
    )
    .optional(),
  departureDates: z
    .array(
      z.object({
        date: z.coerce.date(),
        returnDate: z.coerce.date().nullable().optional(),
        seatsTotal: z.coerce.number().int().min(0).default(40),
        seatsAvailable: z.coerce.number().int().min(0).default(40),
        status: z.enum(['Open', 'Filling Fast', 'Closed']).default('Open'),
        notes: z.string().trim().max(240).default(''),
      })
    )
    .optional(),
  images: z.array(imageRefSchema).optional(),
  featured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  status: statusEnum.optional(),
  order: z.coerce.number().int().min(0).optional(),
  seoTitle: z.string().trim().max(160).optional(),
  metaDescription: z.string().trim().max(320).optional(),
  ogImage: imageRefSchema.optional(),
});

// Hotel
const hotelSchema = z.object({
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(180).optional(),
  city: z.enum(['Makkah', 'Madinah', 'Karbala', 'Najaf', 'Jerusalem', 'Jeddah', 'Other']),
  starRating: z.coerce.number().int().min(1).max(5).default(5),
  distanceFromHaram: z.string().trim().max(100).optional(),
  description: z.string().trim().max(4000).optional(),
  amenities: z.array(z.string().trim().max(80)).optional(),
  images: z.array(imageRefSchema).optional(),
  featured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  status: statusEnum.optional(),
  order: z.coerce.number().int().min(0).optional(),
});

// Service
const serviceSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(160).optional(),
  icon: z.string().trim().max(60).optional(),
  shortDescription: z.string().trim().max(300).optional(),
  description: z.string().trim().max(4000).optional(),
  features: z.array(z.string().trim().max(180)).optional(),
  image: imageRefSchema.optional(),
  featured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  status: statusEnum.optional(),
  order: z.coerce.number().int().min(0).optional(),
});

// Gallery
const gallerySchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.enum(['umrah', 'hajj', 'ziyarat', 'hotels', 'events']).default('umrah'),
  caption: z.string().trim().max(400).optional(),
  image: imageRefSchema,
  featured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  status: statusEnum.optional(),
  order: z.coerce.number().int().min(0).optional(),
});

// Testimonial
const testimonialSchema = z.object({
  pilgrimName: z.string().trim().min(2).max(120),
  location: z.string().trim().max(120).optional(),
  packageTitle: z.string().trim().max(160).optional(),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  quote: z.string().trim().min(5).max(1500),
  travelMonth: z.string().trim().max(60).optional(),
  avatar: imageRefSchema.optional(),
  featured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  status: statusEnum.optional(),
  order: z.coerce.number().int().min(0).optional(),
});

// FAQ
const faqSchema = z.object({
  question: z.string().trim().min(4).max(400),
  answer: z.string().trim().min(4).max(4000),
  category: z.enum(['umrah', 'hajj', 'ziyarat', 'visa', 'flights', 'general']).default('general'),
  isActive: z.boolean().optional(),
  status: statusEnum.optional(),
  order: z.coerce.number().int().min(0).optional(),
});

// Public Inquiry / Booking
const publicInquirySchema = z.object({
  type: z.enum(['inquiry', 'booking']).default('inquiry'),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().min(6).max(30),
  whatsapp: z.string().trim().max(30).optional(),
  travelersCount: z.coerce.number().int().min(1).max(100).default(1),
  preferredDepartureDate: z.coerce.date().nullable().optional(),
  message: z.string().trim().max(3000).optional(),
  packageId: z.string().regex(/^[a-f\d]{24}$/i).nullable().optional(),
  sourcePage: z.string().trim().max(120).optional(),
  // Honeypot anti-bot field (must remain empty)
  website: z.string().max(120).optional(),
  _hp: z.string().max(120).optional(),
});

const reorderSchema = z.object({
  ids: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(200),
});

const bulkDeleteSchema = z.object({
  ids: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(200),
});

module.exports = {
  objectIdParamSchema,
  paginationQuerySchema,
  loginSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  createUserSchema,
  updateUserSchema,
  siteSettingsSchema,
  pageContentSchema,
  packageSchema,
  hotelSchema,
  serviceSchema,
  gallerySchema,
  testimonialSchema,
  faqSchema,
  publicInquirySchema,
  reorderSchema,
  bulkDeleteSchema,
};
