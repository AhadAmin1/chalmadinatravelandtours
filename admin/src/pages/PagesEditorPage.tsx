import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import { useToast } from '../context/ToastContext';
import { useUnsavedChangesWarning } from '../hooks/useUnsavedChangesWarning';
import { ImageUploader } from '../components/media/ImageUploader';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { ImageRef, PageContent, PageSectionItem } from '../types/admin';

const PAGE_KEYS = [
  { key: 'home', label: 'Home' },
  { key: 'about', label: 'About Us' },
  { key: 'contact', label: 'Contact' },
  { key: 'umrah', label: 'Umrah Page' },
  { key: 'hajj', label: 'Hajj Page' },
  { key: 'ziyarat', label: 'Ziyarat Page' },
  { key: 'flights', label: 'Flights Page' },
  { key: 'visa', label: 'Visa Page' },
];

const EMPTY_IMAGE: ImageRef = { url: '', publicId: '', alt: '' };

function createEmptyPage(key: string): PageContent {
  return {
    key,
    title: key.charAt(0).toUpperCase() + key.slice(1),
    hero: {
      title: '',
      subtitle: '',
      ctaLabel: '',
      ctaHref: '/packages',
      secondaryCtaLabel: '',
      secondaryCtaHref: '/contact',
      media: { ...EMPTY_IMAGE },
    },
    stats: [],
    aboutText: '',
    mission: '',
    vision: '',
    team: [],
    sections: [],
    seoTitle: '',
    metaDescription: '',
    ogImage: { ...EMPTY_IMAGE },
    status: 'published',
    isActive: true,
  };
}

export function PagesEditorPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [selectedKey, setSelectedKey] = useState('home');
  const [draft, setDraft] = useState<PageContent>(createEmptyPage('home'));
  const [isDirty, setIsDirty] = useState(false);
  const [resetTarget, setResetTarget] = useState<string | null>(null);

  useUnsavedChangesWarning(isDirty);

  const { data: pageData, isLoading } = useQuery({
    queryKey: ['admin', 'page', selectedKey],
    queryFn: () => apiFetch<PageContent>(`/api/admin/pages/${selectedKey}`),
    retry: false,
  });

  useEffect(() => {
    if (pageData) {
      setDraft({
        ...createEmptyPage(selectedKey),
        ...pageData,
        hero: { ...createEmptyPage(selectedKey).hero, ...(pageData.hero || {}) },
        ogImage: pageData.ogImage || { ...EMPTY_IMAGE },
        stats: pageData.stats || [],
        team: pageData.team || [],
        sections: pageData.sections || [],
      });
      setIsDirty(false);
    }
  }, [pageData, selectedKey]);

  const updateDraft = (updater: (prev: PageContent) => PageContent) => {
    setDraft((prev) => updater(prev));
    setIsDirty(true);
  };

  const saveMutation = useMutation({
    mutationFn: (payload: PageContent) =>
      apiFetch<PageContent>(`/api/admin/pages/${selectedKey}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: (saved) => {
      queryClient.setQueryData(['admin', 'page', selectedKey], saved);
      setIsDirty(false);
      notify(`Page '${selectedKey}' saved (${saved.status})`, 'success');
    },
    onError: (err) => {
      notify(err instanceof Error ? err.message : 'Failed to save page', 'error');
    },
  });

  const resetMutation = useMutation({
    mutationFn: (section?: string) =>
      apiFetch<PageContent>(`/api/admin/pages/${selectedKey}/reset`, {
        method: 'POST',
        body: JSON.stringify(section && section !== 'all' ? { section } : {}),
      }),
    onSuccess: (restored) => {
      queryClient.setQueryData(['admin', 'page', selectedKey], restored);
      setResetTarget(null);
      setIsDirty(false);
      notify(`Page '${selectedKey}' restored to default template`, 'success');
    },
    onError: (err) => {
      notify(err instanceof Error ? err.message : 'Reset failed', 'error');
      setResetTarget(null);
    },
  });

  // Helper to get or upsert a named special section on home (hero-video, flight-story)
  const getNamedSection = (sectionKey: string): PageSectionItem | undefined =>
    draft.sections.find((s) => s.sectionKey === sectionKey);

  const upsertNamedSection = (sectionKey: string, patch: Partial<PageSectionItem>) => {
    updateDraft((prev) => {
      const idx = prev.sections.findIndex((s) => s.sectionKey === sectionKey);
      const base: PageSectionItem =
        idx >= 0
          ? prev.sections[idx]
          : {
              sectionKey,
              title: '',
              subtitle: '',
              content: '',
              ctaLabel: '',
              ctaHref: '',
              media: { ...EMPTY_IMAGE },
              items: [],
              order: prev.sections.length + 1,
              isVisible: true,
            };
      const updatedSection = { ...base, ...patch };
      const nextSections = [...prev.sections];
      if (idx >= 0) nextSections[idx] = updatedSection;
      else nextSections.push(updatedSection);
      return { ...prev, sections: nextSections };
    });
  };

  const heroVideoSection = getNamedSection('hero-video');
  const flightStorySection = getNamedSection('flight-story');
  const flightConfig = ((flightStorySection?.items?.[0] as Record<string, string>) || {}) as Record<
    string,
    string
  >;

  const publicUrl = import.meta.env.VITE_PUBLIC_SITE_URL || 'http://localhost:3000';
  const previewPath =
    selectedKey === 'home'
      ? '/'
      : selectedKey === 'about' || selectedKey === 'contact'
        ? `/${selectedKey}`
        : `/packages?category=${selectedKey}`;

  const handleSelectPage = (nextKey: string) => {
    if (isDirty && !window.confirm('Discard unsaved edits on this page?')) return;
    setSelectedKey(nextKey);
  };

  return (
    <div className="space-y-6">
      {/* Page Selector & Top Actions */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {PAGE_KEYS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelectPage(item.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                selectedKey === item.key
                  ? 'bg-[#0F5132] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={draft.status}
            onChange={(e) =>
              updateDraft((p) => ({ ...p, status: e.target.value as 'draft' | 'published' }))
            }
            aria-label="Publication status"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>

          <a
            href={`${publicUrl}${previewPath}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Live Preview
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={() => setResetTarget('all')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold hover:bg-amber-50 dark:hover:bg-amber-950/30"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Default
          </button>

          <button
            type="button"
            onClick={() => saveMutation.mutate(draft)}
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs font-semibold disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saveMutation.isPending ? 'Saving...' : 'Save Page'}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="h-96 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
      ) : (
        <div className="space-y-6">
          {/* Hero Section */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Hero Banner &amp; Headline
              </h2>
              <button
                type="button"
                onClick={() => setResetTarget('hero')}
                className="text-xs text-slate-500 hover:text-amber-700 inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset Hero
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Page Title</label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => updateDraft((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Hero Title</label>
                <input
                  type="text"
                  value={draft.hero.title}
                  onChange={(e) =>
                    updateDraft((p) => ({ ...p, hero: { ...p.hero, title: e.target.value } }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Hero Subtitle</label>
              <textarea
                rows={2}
                value={draft.hero.subtitle}
                onChange={(e) =>
                  updateDraft((p) => ({ ...p, hero: { ...p.hero, subtitle: e.target.value } }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Primary CTA Label</label>
                <input
                  type="text"
                  value={draft.hero.ctaLabel}
                  onChange={(e) =>
                    updateDraft((p) => ({ ...p, hero: { ...p.hero, ctaLabel: e.target.value } }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Primary CTA Link</label>
                <input
                  type="text"
                  value={draft.hero.ctaHref}
                  onChange={(e) =>
                    updateDraft((p) => ({ ...p, hero: { ...p.hero, ctaHref: e.target.value } }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Secondary CTA Label</label>
                <input
                  type="text"
                  value={draft.hero.secondaryCtaLabel}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      hero: { ...p.hero, secondaryCtaLabel: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Secondary CTA Link</label>
                <input
                  type="text"
                  value={draft.hero.secondaryCtaHref}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      hero: { ...p.hero, secondaryCtaHref: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>

            <ImageUploader
              label="Hero Backdrop Image (Poster)"
              folder="pages"
              value={draft.hero.media}
              onChange={(media) => updateDraft((p) => ({ ...p, hero: { ...p.hero, media } }))}
            />
          </section>

          {/* Home-only Hero Video & Scroll Flight Story Config */}
          {selectedKey === 'home' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold">Optional Hero Background Video</h2>
                    <p className="text-xs text-slate-500">
                      Muted, looping MP4/WebM (&le; 3 MB). Uses Hero Poster as fallback.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={heroVideoSection?.isVisible ?? false}
                      onChange={(e) =>
                        upsertNamedSection('hero-video', { isVisible: e.target.checked })
                      }
                    />
                    Active
                  </label>
                </div>

                <ImageUploader
                  label="Hero Video File"
                  mode="video"
                  value={heroVideoSection?.media || EMPTY_IMAGE}
                  onChange={(media) =>
                    upsertNamedSection('hero-video', {
                      media,
                      isVisible: Boolean(media.url),
                    })
                  }
                />
              </section>

              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold">Scroll Flight Story HUD</h2>
                    <p className="text-xs text-slate-500">
                      Controls origin, destination &amp; flight label on the scroll airliner scene.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={flightStorySection?.isVisible ?? true}
                      onChange={(e) =>
                        upsertNamedSection('flight-story', { isVisible: e.target.checked })
                      }
                    />
                    Visible
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Origin Airport Code</label>
                    <input
                      type="text"
                      value={flightConfig.originCode || 'KHI'}
                      onChange={(e) =>
                        upsertNamedSection('flight-story', {
                          items: [{ ...flightConfig, originCode: e.target.value }],
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Origin City</label>
                    <input
                      type="text"
                      value={flightConfig.originCity || 'Karachi'}
                      onChange={(e) =>
                        upsertNamedSection('flight-story', {
                          items: [{ ...flightConfig, originCity: e.target.value }],
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Destination Code</label>
                    <input
                      type="text"
                      value={flightConfig.destinationCode || 'MED'}
                      onChange={(e) =>
                        upsertNamedSection('flight-story', {
                          items: [{ ...flightConfig, destinationCode: e.target.value }],
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Destination City</label>
                    <input
                      type="text"
                      value={flightConfig.destinationCity || 'Madinah'}
                      onChange={(e) =>
                        upsertNamedSection('flight-story', {
                          items: [{ ...flightConfig, destinationCity: e.target.value }],
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Cruise Altitude</label>
                    <input
                      type="text"
                      value={flightConfig.cruiseAltitude || '36,000 ft'}
                      onChange={(e) =>
                        upsertNamedSection('flight-story', {
                          items: [{ ...flightConfig, cruiseAltitude: e.target.value }],
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Flight Label</label>
                    <input
                      type="text"
                      value={flightConfig.flightLabel || 'Sacred Journey'}
                      onChange={(e) =>
                        upsertNamedSection('flight-story', {
                          items: [{ ...flightConfig, flightLabel: e.target.value }],
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>
              </section>
            </div>
          ) : null}

          {/* Stats Builder */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Key Metrics &amp; Stats</h2>
              <button
                type="button"
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    stats: [...p.stats, { label: 'Metric', value: '100', suffix: '+', icon: 'star' }],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Stat
              </button>
            </div>
            {draft.stats.length === 0 ? (
              <p className="text-xs text-slate-500">No stats configured for this page.</p>
            ) : (
              <div className="space-y-2.5">
                {draft.stats.map((st, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Label"
                      value={st.label}
                      onChange={(e) => {
                        const copy = [...draft.stats];
                        copy[idx] = { ...copy[idx], label: e.target.value };
                        updateDraft((p) => ({ ...p, stats: copy }));
                      }}
                      className="col-span-5 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      placeholder="Value"
                      value={st.value}
                      onChange={(e) => {
                        const copy = [...draft.stats];
                        copy[idx] = { ...copy[idx], value: e.target.value };
                        updateDraft((p) => ({ ...p, stats: copy }));
                      }}
                      className="col-span-3 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      placeholder="Suffix"
                      value={st.suffix}
                      onChange={(e) => {
                        const copy = [...draft.stats];
                        copy[idx] = { ...copy[idx], suffix: e.target.value };
                        updateDraft((p) => ({ ...p, stats: copy }));
                      }}
                      className="col-span-3 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      aria-label="Delete stat"
                      onClick={() =>
                        updateDraft((p) => ({ ...p, stats: p.stats.filter((_, i) => i !== idx) }))
                      }
                      className="col-span-1 p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg justify-self-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Narrative, Mission, Vision */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="text-sm font-bold">Narrative, Mission &amp; Vision</h2>
            <div>
              <label className="block text-xs font-semibold mb-1">About / Overview Narrative</label>
              <textarea
                rows={4}
                value={draft.aboutText}
                onChange={(e) => updateDraft((p) => ({ ...p, aboutText: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Mission Statement</label>
                <textarea
                  rows={3}
                  value={draft.mission}
                  onChange={(e) => updateDraft((p) => ({ ...p, mission: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Vision Statement</label>
                <textarea
                  rows={3}
                  value={draft.vision}
                  onChange={(e) => updateDraft((p) => ({ ...p, vision: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>
          </section>

          {/* Team Members */}
          {selectedKey === 'about' || draft.team.length > 0 ? (
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Leadership &amp; Scholars Team</h2>
                <button
                  type="button"
                  onClick={() =>
                    updateDraft((p) => ({
                      ...p,
                      team: [
                        ...p.team,
                        { name: '', role: '', bio: '', image: { ...EMPTY_IMAGE }, order: p.team.length + 1 },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Member
                </button>
              </div>
              <div className="space-y-4">
                {draft.team.map((member, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-500">Member #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((p) => ({ ...p, team: p.team.filter((_, i) => i !== idx) }))
                        }
                        className="text-xs text-rose-600 hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder="Full name"
                        value={member.name}
                        onChange={(e) => {
                          const copy = [...draft.team];
                          copy[idx] = { ...copy[idx], name: e.target.value };
                          updateDraft((p) => ({ ...p, team: copy }));
                        }}
                        className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      />
                      <input
                        type="text"
                        placeholder="Role / Title"
                        value={member.role}
                        onChange={(e) => {
                          const copy = [...draft.team];
                          copy[idx] = { ...copy[idx], role: e.target.value };
                          updateDraft((p) => ({ ...p, team: copy }));
                        }}
                        className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      />
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Short biography..."
                      value={member.bio}
                      onChange={(e) => {
                        const copy = [...draft.team];
                        copy[idx] = { ...copy[idx], bio: e.target.value };
                        updateDraft((p) => ({ ...p, team: copy }));
                      }}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <ImageUploader
                      label="Portrait"
                      folder="team"
                      value={member.image}
                      onChange={(img) => {
                        const copy = [...draft.team];
                        copy[idx] = { ...copy[idx], image: img };
                        updateDraft((p) => ({ ...p, team: copy }));
                      }}
                    />
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Flexible Sections */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Content Sections ({draft.sections.length})</h2>
              <button
                type="button"
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    sections: [
                      ...p.sections,
                      {
                        sectionKey: `section-${p.sections.length + 1}`,
                        title: '',
                        subtitle: '',
                        content: '',
                        ctaLabel: '',
                        ctaHref: '',
                        media: { ...EMPTY_IMAGE },
                        items: [],
                        order: p.sections.length + 1,
                        isVisible: true,
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Section
              </button>
            </div>
            <div className="space-y-4">
              {draft.sections
                .filter((sec) => sec.sectionKey !== 'hero-video' && sec.sectionKey !== 'flight-story')
                .map((sec) => {
                  const idx = draft.sections.findIndex((s) => s.sectionKey === sec.sectionKey);
                  return (
                    <div
                      key={sec.sectionKey}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#0F5132] dark:text-emerald-400">
                          {sec.sectionKey}
                        </span>
                        <div className="flex items-center gap-3">
                          <label className="inline-flex items-center gap-1.5 text-xs">
                            <input
                              type="checkbox"
                              checked={sec.isVisible}
                              onChange={(e) => {
                                const copy = [...draft.sections];
                                copy[idx] = { ...copy[idx], isVisible: e.target.checked };
                                updateDraft((p) => ({ ...p, sections: copy }));
                              }}
                            />
                            Visible
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                sections: p.sections.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-xs text-rose-600 hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <input
                          type="text"
                          placeholder="Section Title"
                          value={sec.title}
                          onChange={(e) => {
                            const copy = [...draft.sections];
                            copy[idx] = { ...copy[idx], title: e.target.value };
                            updateDraft((p) => ({ ...p, sections: copy }));
                          }}
                          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                        <input
                          type="text"
                          placeholder="Section Subtitle"
                          value={sec.subtitle}
                          onChange={(e) => {
                            const copy = [...draft.sections];
                            copy[idx] = { ...copy[idx], subtitle: e.target.value };
                            updateDraft((p) => ({ ...p, sections: copy }));
                          }}
                          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Section body content..."
                        value={sec.content}
                        onChange={(e) => {
                          const copy = [...draft.sections];
                          copy[idx] = { ...copy[idx], content: e.target.value };
                          updateDraft((p) => ({ ...p, sections: copy }));
                        }}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      />
                      <ImageUploader
                        label="Section Image"
                        folder="pages"
                        value={sec.media}
                        onChange={(media) => {
                          const copy = [...draft.sections];
                          copy[idx] = { ...copy[idx], media };
                          updateDraft((p) => ({ ...p, sections: copy }));
                        }}
                      />
                    </div>
                  );
                })}
            </div>
          </section>

          {/* SEO Settings */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Page SEO Metadata</h2>
              <button
                type="button"
                onClick={() => setResetTarget('seo')}
                className="text-xs text-slate-500 hover:text-amber-700 inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset SEO
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">SEO Title</label>
              <input
                type="text"
                value={draft.seoTitle}
                onChange={(e) => updateDraft((p) => ({ ...p, seoTitle: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Meta Description</label>
              <textarea
                rows={2}
                value={draft.metaDescription}
                onChange={(e) => updateDraft((p) => ({ ...p, metaDescription: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <ImageUploader
              label="Open Graph Share Image"
              folder="seo"
              value={draft.ogImage}
              onChange={(ogImage) => updateDraft((p) => ({ ...p, ogImage }))}
            />
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(resetTarget)}
        title="Restore Default Page Content?"
        description={
          resetTarget === 'all'
            ? `This will overwrite all sections on '${selectedKey}' with the seeded Madina Travel template.`
            : `This will reset the '${resetTarget}' section on '${selectedKey}' back to default.`
        }
        confirmLabel="Restore Default"
        tone="primary"
        isPending={resetMutation.isPending}
        onCancel={() => setResetTarget(null)}
        onConfirm={() => resetMutation.mutate(resetTarget || 'all')}
      />
    </div>
  );
}
