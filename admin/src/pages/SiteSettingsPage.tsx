import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, ShieldAlert, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useUnsavedChangesWarning } from '../hooks/useUnsavedChangesWarning';
import { ImageUploader } from '../components/media/ImageUploader';
import type { SiteSettings } from '../types/admin';

const EMPTY_SETTINGS: SiteSettings = {
  logo: { url: '', publicId: '', alt: '' },
  favicon: { url: '', publicId: '', alt: '' },
  brandName: 'Madina Travel and Tours',
  tagline: '',
  phone: '',
  whatsapp: '',
  email: '',
  address: '',
  mapLink: '',
  licenseNumber: '',
  socials: {
    facebook: '',
    instagram: '',
    youtube: '',
    twitter: '',
    tiktok: '',
    linkedin: '',
  },
  themeColors: {
    primary: '#0F5132',
    secondary: '#0B1736',
    accent: '#C9A227',
    background: '#FAF8F3',
    surface: '#FFFFFF',
    text: '#111827',
  },
  navbarLinks: [],
  footerLinks: [],
  footerText: '',
  defaultSeo: {
    title: '',
    metaDescription: '',
    ogImage: { url: '', publicId: '', alt: '' },
  },
  status: 'published',
};

export function SiteSettingsPage() {
  const { isSuperAdmin } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<SiteSettings>(EMPTY_SETTINGS);
  const [isDirty, setIsDirty] = useState(false);

  useUnsavedChangesWarning(isDirty);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => apiFetch<SiteSettings>('/api/admin/settings'),
  });

  useEffect(() => {
    if (data) {
      setDraft({
        ...EMPTY_SETTINGS,
        ...data,
        socials: { ...EMPTY_SETTINGS.socials, ...(data.socials || {}) },
        themeColors: { ...EMPTY_SETTINGS.themeColors, ...(data.themeColors || {}) },
        defaultSeo: { ...EMPTY_SETTINGS.defaultSeo, ...(data.defaultSeo || {}) },
        navbarLinks: data.navbarLinks || [],
        footerLinks: data.footerLinks || [],
      });
      setIsDirty(false);
    }
  }, [data]);

  const update = (fn: (prev: SiteSettings) => SiteSettings) => {
    setDraft((prev) => fn(prev));
    setIsDirty(true);
  };

  const saveMutation = useMutation({
    mutationFn: (payload: SiteSettings) =>
      apiFetch<SiteSettings>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: (saved) => {
      queryClient.setQueryData(['admin', 'settings'], saved);
      setIsDirty(false);
      notify('Site settings saved and public cache cleared', 'success');
    },
    onError: (err) => {
      notify(err instanceof Error ? err.message : 'Unable to update settings', 'error');
    },
  });

  if (isLoading) {
    return <div className="h-96 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">Global Site Settings</h2>
          <p className="text-xs text-slate-500">
            Controls branding, WhatsApp contact, theme palette, navbar &amp; footer links, and default SEO.
          </p>
        </div>
        {isSuperAdmin ? (
          <button
            type="button"
            onClick={() => saveMutation.mutate(draft)}
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs font-semibold disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saveMutation.isPending ? 'Saving...' : 'Save Settings'}
          </button>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 text-xs font-medium">
            <ShieldAlert className="w-4 h-4" />
            Read-only (Superadmin role required to save)
          </div>
        )}
      </div>

      {/* Identity & Contact */}
      <fieldset disabled={!isSuperAdmin} className="space-y-6 disabled:opacity-80">
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="text-sm font-bold">Brand Identity &amp; Assets</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Brand Name</label>
              <input
                type="text"
                value={draft.brandName}
                onChange={(e) => update((p) => ({ ...p, brandName: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Tagline</label>
              <input
                type="text"
                value={draft.tagline}
                onChange={(e) => update((p) => ({ ...p, tagline: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ImageUploader
              label="Primary Logo"
              folder="brand"
              value={draft.logo}
              onChange={(logo) => update((p) => ({ ...p, logo }))}
            />
            <ImageUploader
              label="Browser Favicon"
              folder="brand"
              value={draft.favicon}
              onChange={(favicon) => update((p) => ({ ...p, favicon }))}
            />
          </div>
        </section>

        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="text-sm font-bold">Contact, Office &amp; Licensing</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Phone Number</label>
              <input
                type="text"
                value={draft.phone}
                onChange={(e) => update((p) => ({ ...p, phone: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">WhatsApp Number</label>
              <input
                type="text"
                value={draft.whatsapp}
                onChange={(e) => update((p) => ({ ...p, whatsapp: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Contact Email</label>
              <input
                type="email"
                value={draft.email}
                onChange={(e) => update((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Ministry / IATA License #</label>
              <input
                type="text"
                value={draft.licenseNumber}
                onChange={(e) => update((p) => ({ ...p, licenseNumber: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Map Link</label>
              <input
                type="text"
                value={draft.mapLink}
                onChange={(e) => update((p) => ({ ...p, mapLink: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Office Address</label>
            <input
              type="text"
              value={draft.address}
              onChange={(e) => update((p) => ({ ...p, address: e.target.value }))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
        </section>

        {/* Theme Colors */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="text-sm font-bold">Public Site Theme Colors</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {(['primary', 'secondary', 'accent', 'background', 'surface', 'text'] as const).map(
              (token) => (
                <div key={token} className="space-y-1.5">
                  <label className="block text-xs font-semibold capitalize">{token}</label>
                  <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5">
                    <input
                      type="color"
                      value={draft.themeColors[token] || '#0F5132'}
                      onChange={(e) =>
                        update((p) => ({
                          ...p,
                          themeColors: { ...p.themeColors, [token]: e.target.value },
                        }))
                      }
                      className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                    />
                    <input
                      type="text"
                      value={draft.themeColors[token] || ''}
                      onChange={(e) =>
                        update((p) => ({
                          ...p,
                          themeColors: { ...p.themeColors, [token]: e.target.value },
                        }))
                      }
                      className="w-full min-w-0 bg-transparent text-xs font-mono"
                    />
                  </div>
                </div>
              )
            )}
          </div>
        </section>

        {/* Socials */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="text-sm font-bold">Social Channels</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(['facebook', 'instagram', 'youtube', 'twitter', 'tiktok', 'linkedin'] as const).map(
              (network) => (
                <div key={network}>
                  <label className="block text-xs font-semibold capitalize mb-1">{network}</label>
                  <input
                    type="url"
                    placeholder={`https://${network}.com/...`}
                    value={draft.socials[network] || ''}
                    onChange={(e) =>
                      update((p) => ({
                        ...p,
                        socials: { ...p.socials, [network]: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              )
            )}
          </div>
        </section>

        {/* Navbar & Footer Link Builders */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Navbar Links</h3>
              <button
                type="button"
                onClick={() =>
                  update((p) => ({
                    ...p,
                    navbarLinks: [
                      ...p.navbarLinks,
                      { label: 'New Link', href: '/packages', order: p.navbarLinks.length + 1, isExternal: false },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            {draft.navbarLinks.map((lnk, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={lnk.label}
                  onChange={(e) => {
                    const copy = [...draft.navbarLinks];
                    copy[idx] = { ...copy[idx], label: e.target.value };
                    update((p) => ({ ...p, navbarLinks: copy }));
                  }}
                  placeholder="Label"
                  className="col-span-5 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={lnk.href}
                  onChange={(e) => {
                    const copy = [...draft.navbarLinks];
                    copy[idx] = { ...copy[idx], href: e.target.value };
                    update((p) => ({ ...p, navbarLinks: copy }));
                  }}
                  placeholder="/packages"
                  className="col-span-5 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="number"
                  value={lnk.order}
                  onChange={(e) => {
                    const copy = [...draft.navbarLinks];
                    copy[idx] = { ...copy[idx], order: Number(e.target.value) };
                    update((p) => ({ ...p, navbarLinks: copy }));
                  }}
                  className="col-span-1 px-1.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button
                  type="button"
                  aria-label="Remove nav link"
                  onClick={() =>
                    update((p) => ({
                      ...p,
                      navbarLinks: p.navbarLinks.filter((_, i) => i !== idx),
                    }))
                  }
                  className="col-span-1 text-rose-600 p-1 justify-self-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </section>

          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Footer Links</h3>
              <button
                type="button"
                onClick={() =>
                  update((p) => ({
                    ...p,
                    footerLinks: [
                      ...p.footerLinks,
                      {
                        group: 'Quick Links',
                        label: 'Link',
                        href: '/faq',
                        order: p.footerLinks.length + 1,
                        isExternal: false,
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            {draft.footerLinks.map((lnk, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={lnk.group}
                  onChange={(e) => {
                    const copy = [...draft.footerLinks];
                    copy[idx] = { ...copy[idx], group: e.target.value };
                    update((p) => ({ ...p, footerLinks: copy }));
                  }}
                  placeholder="Group"
                  className="col-span-3 px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={lnk.label}
                  onChange={(e) => {
                    const copy = [...draft.footerLinks];
                    copy[idx] = { ...copy[idx], label: e.target.value };
                    update((p) => ({ ...p, footerLinks: copy }));
                  }}
                  placeholder="Label"
                  className="col-span-4 px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={lnk.href}
                  onChange={(e) => {
                    const copy = [...draft.footerLinks];
                    copy[idx] = { ...copy[idx], href: e.target.value };
                    update((p) => ({ ...p, footerLinks: copy }));
                  }}
                  placeholder="/faq"
                  className="col-span-4 px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button
                  type="button"
                  aria-label="Remove footer link"
                  onClick={() =>
                    update((p) => ({
                      ...p,
                      footerLinks: p.footerLinks.filter((_, i) => i !== idx),
                    }))
                  }
                  className="col-span-1 text-rose-600 p-1 justify-self-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <div className="pt-2">
              <label className="block text-xs font-semibold mb-1">Footer Mission Text</label>
              <textarea
                rows={2}
                value={draft.footerText}
                onChange={(e) => update((p) => ({ ...p, footerText: e.target.value }))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
          </section>
        </div>

        {/* Default SEO */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="text-sm font-bold">Default Site-Wide SEO</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Default SEO Title</label>
              <input
                type="text"
                value={draft.defaultSeo.title}
                onChange={(e) =>
                  update((p) => ({
                    ...p,
                    defaultSeo: { ...p.defaultSeo, title: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Default Meta Description</label>
              <input
                type="text"
                value={draft.defaultSeo.metaDescription}
                onChange={(e) =>
                  update((p) => ({
                    ...p,
                    defaultSeo: { ...p.defaultSeo, metaDescription: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
          </div>
          <ImageUploader
            label="Default OG Share Image"
            folder="seo"
            value={draft.defaultSeo.ogImage}
            onChange={(ogImage) =>
              update((p) => ({ ...p, defaultSeo: { ...p.defaultSeo, ogImage } }))
            }
          />
        </section>
      </fieldset>
    </div>
  );
}
