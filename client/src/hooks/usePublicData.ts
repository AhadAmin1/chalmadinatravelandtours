import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch, resolveMediaUrl } from '../lib/api';
import type {
  FaqItem,
  GalleryItem,
  HotelItem,
  PackageItem,
  PageContent,
  PaginatedResult,
  ServiceItem,
  SiteSettingsPayload,
  TestimonialItem,
} from '../types/api';

export function useSiteSettings() {
  const query = useQuery({
    queryKey: ['public', 'settings'],
    queryFn: () => apiFetch<SiteSettingsPayload>('/api/public/settings'),
    staleTime: 60_000,
  });

  // Dynamically apply theme colors & favicon pushed from admin SiteSettings
  useEffect(() => {
    const settings = query.data?.settings;
    if (!settings) return;

    const root = document.documentElement;
    const colors = settings.themeColors;
    if (colors?.primary) root.style.setProperty('--brand-primary', colors.primary);
    if (colors?.secondary) root.style.setProperty('--brand-secondary', colors.secondary);
    if (colors?.accent) root.style.setProperty('--brand-accent', colors.accent);
    if (colors?.background) root.style.setProperty('--brand-background', colors.background);
    if (colors?.surface) root.style.setProperty('--brand-surface', colors.surface);
    if (colors?.text) root.style.setProperty('--brand-text', colors.text);

    if (settings.favicon?.url) {
      const iconLink =
        document.querySelector<HTMLLinkElement>('link[rel="icon"]') || document.createElement('link');
      iconLink.rel = 'icon';
      iconLink.href = resolveMediaUrl(settings.favicon.url, 'favicon');
      if (!iconLink.parentNode) document.head.appendChild(iconLink);
    }
  }, [query.data]);

  return query;
}

export function usePageContent(key: string) {
  return useQuery({
    queryKey: ['public', 'page', key],
    queryFn: () => apiFetch<PageContent>(`/api/public/pages/${encodeURIComponent(key)}`),
    staleTime: 60_000,
  });
}

export function usePackages(params: {
  category?: string;
  featured?: boolean;
  search?: string;
  page?: number;
  limit?: number;
  sort?: string;
} = {}) {
  const qs = new URLSearchParams();
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.featured !== undefined) qs.set('featured', String(params.featured));
  if (params.search) qs.set('search', params.search);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.sort) qs.set('sort', params.sort);

  const queryString = qs.toString();
  return useQuery({
    queryKey: ['public', 'packages', queryString],
    queryFn: () =>
      apiFetch<PaginatedResult<PackageItem>>(`/api/public/packages${queryString ? `?${queryString}` : ''}`),
    staleTime: 60_000,
  });
}

export function usePackageDetail(slug?: string) {
  return useQuery({
    queryKey: ['public', 'package', slug],
    enabled: Boolean(slug),
    queryFn: () => apiFetch<PackageItem>(`/api/public/packages/${encodeURIComponent(slug || '')}`),
    staleTime: 60_000,
  });
}

export function useHotels(params: { city?: string; featured?: boolean; search?: string } = {}) {
  const qs = new URLSearchParams();
  if (params.city && params.city !== 'all') qs.set('city', params.city);
  if (params.featured !== undefined) qs.set('featured', String(params.featured));
  if (params.search) qs.set('search', params.search);

  const queryString = qs.toString();
  return useQuery({
    queryKey: ['public', 'hotels', queryString],
    queryFn: () =>
      apiFetch<PaginatedResult<HotelItem>>(`/api/public/hotels${queryString ? `?${queryString}` : ''}`),
    staleTime: 60_000,
  });
}

export function useServices() {
  return useQuery({
    queryKey: ['public', 'services'],
    queryFn: () => apiFetch<PaginatedResult<ServiceItem>>('/api/public/services?limit=24'),
    staleTime: 60_000,
  });
}

export function useGallery(params: { category?: string; page?: number; limit?: number } = {}) {
  const qs = new URLSearchParams();
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.page) qs.set('page', String(params.page));
  qs.set('limit', String(params.limit || 24));

  const queryString = qs.toString();
  return useQuery({
    queryKey: ['public', 'gallery', queryString],
    queryFn: () =>
      apiFetch<PaginatedResult<GalleryItem>>(`/api/public/gallery?${queryString}`),
    staleTime: 60_000,
  });
}

export function useTestimonials() {
  return useQuery({
    queryKey: ['public', 'testimonials'],
    queryFn: () => apiFetch<PaginatedResult<TestimonialItem>>('/api/public/testimonials?limit=24'),
    staleTime: 60_000,
  });
}

export function useFaqs(params: { category?: string; search?: string } = {}) {
  const qs = new URLSearchParams();
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.search) qs.set('search', params.search);
  qs.set('limit', '50');

  const queryString = qs.toString();
  return useQuery({
    queryKey: ['public', 'faqs', queryString],
    queryFn: () => apiFetch<PaginatedResult<FaqItem>>(`/api/public/faqs?${queryString}`),
    staleTime: 60_000,
  });
}
