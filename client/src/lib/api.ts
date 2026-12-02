const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message: string;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  const payload = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || !payload || !payload.success) {
    throw new Error(payload?.message || `Request failed (${res.status})`);
  }

  return payload.data;
}

export function isSafeHref(href?: string): boolean {
  if (!href) return false;
  const trimmed = href.trim();
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const LOCAL_ASSET_MAP: Record<string, string> = {
  kaaba: '/images/hero-kaaba-dawn.webp',
  umrah: '/images/hero-kaaba-dawn.webp',
  home: '/images/hero-kaaba-dawn.webp',
  nabawi: '/images/nabawi-green-dome.webp',
  madinah: '/images/nabawi-green-dome.webp',
  about: '/images/nabawi-green-dome.webp',
  hajj: '/images/makkah-minarets-sky.webp',
  swissotel: '/images/makkah-minarets-sky.webp',
  hilton: '/images/makkah-minarets-sky.webp',
  ziyarat: '/images/madinah-desert-sunset.webp',
  desert: '/images/madinah-desert-sunset.webp',
  visa: '/images/nabawi-courtyard-umbrellas.webp',
  courtyard: '/images/nabawi-courtyard-umbrellas.webp',
};

export function resolveMediaUrl(rawUrl?: string, hint = ''): string {
  if (rawUrl && typeof rawUrl === 'string') {
    const trimmed = rawUrl.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    if (trimmed.startsWith('/uploads/') && API_BASE) {
      return `${API_BASE}${trimmed}`;
    }
    if (trimmed.startsWith('/')) {
      return trimmed;
    }
  }

  const lower = `${rawUrl || ''} ${hint}`.toLowerCase();
  for (const [key, fallback] of Object.entries(LOCAL_ASSET_MAP)) {
    if (lower.includes(key)) return fallback;
  }
  return '/images/hero-kaaba-dawn.webp';
}

export function getFallbackAssetForHint(hint = ''): string {
  const lower = hint.toLowerCase();
  for (const [key, fallback] of Object.entries(LOCAL_ASSET_MAP)) {
    if (lower.includes(key)) return fallback;
  }
  return '/images/nabawi-green-dome.webp';
}
