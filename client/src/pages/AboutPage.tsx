import { usePageContent, useSiteSettings } from '../hooks/usePublicData';
import { SeoHead } from '../components/common/SeoHead';
import { SafeMedia } from '../components/common/SafeMedia';
import { Reveal } from '../components/common/Reveal';
import { CountUpNumber } from '../components/common/CountUpNumber';
import { ErrorBanner, PageSkeleton } from '../components/common/States';

export function AboutPage() {
  const { data: settingsData } = useSiteSettings();
  const { data: page, isLoading, error, refetch } = usePageContent('about');

  if (isLoading) return <PageSkeleton />;
  if (error || !page) return <ErrorBanner message={error?.message} onRetry={() => refetch()} />;

  return (
    <div className="relative z-10 pt-28 pb-16 max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
      <SeoHead
        title={page.seo?.title || `About Us | ${settingsData?.settings?.brandName || 'Madina Travel'}`}
        description={page.seo?.metaDescription}
        ogImage={page.seo?.ogImage?.url}
        jsonLd={page.jsonLd}
      />

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-10 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15 items-stretch">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-xs font-semibold text-[#0F5132]">Our Amanah &amp; Mission</p>
          <h1 className="font-serif-display text-3xl sm:text-5xl font-bold text-slate-900">
            {page.hero?.title || 'Serving the Guests of Ar-Rahman with Integrity'}
          </h1>
          <p className="text-slate-700 leading-relaxed">{page.hero?.subtitle}</p>
          <p className="text-slate-700 leading-relaxed pt-2">{page.aboutText}</p>
        </div>
        <div className="lg:col-span-5 aspect-[4/3] lg:aspect-auto rounded-xl overflow-hidden min-h-[260px]">
          <SafeMedia
            src={page.hero?.media?.url}
            alt={page.hero?.media?.alt || 'Masjid an-Nabawi Green Dome'}
            hint="nabawi green dome"
          />
        </div>
      </section>

      <Reveal>
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-8 rounded-2xl bg-[#0F5132]/95 text-[#FAF8F3] border border-[#C9A227]/35 space-y-2">
            <h2 className="font-serif-display text-2xl font-bold text-[#FDE68A]">Our Mission</h2>
            <p className="text-sm sm:text-base text-white/90 leading-relaxed">{page.mission}</p>
          </div>
          <div className="p-8 rounded-2xl bg-[#0B1736]/95 text-[#FAF8F3] border border-[#C9A227]/35 space-y-2">
            <h2 className="font-serif-display text-2xl font-bold text-[#FDE68A]">Our Vision</h2>
            <p className="text-sm sm:text-base text-white/90 leading-relaxed">{page.vision}</p>
          </div>
        </section>
      </Reveal>

      {page.stats && page.stats.length > 0 ? (
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-6 rounded-2xl bg-[#FAF8F3]/95 border border-[#0F5132]/15">
          {page.stats.map((s) => (
            <div key={s.label}>
              <p className="font-serif-display text-3xl font-bold text-[#0F5132]">
                <CountUpNumber value={s.value} suffix={s.suffix} />
              </p>
              <p className="text-xs text-slate-600">{s.label}</p>
            </div>
          ))}
        </section>
      ) : null}

      {page.team && page.team.length > 0 ? (
        <Reveal>
          <section id="leadership" className="p-6 sm:p-10 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15 space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#0F5132]">Guidance &amp; Operations</p>
              <h2 className="font-serif-display text-3xl font-bold text-slate-900 mt-1">
                Leadership &amp; Scholar Team
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[...page.team]
                .sort((a, b) => (a.order || 0) - (b.order || 0))
                .map((member) => (
                  <article key={member.name} className="p-5 rounded-xl bg-white border border-slate-200 space-y-3">
                    <div className="aspect-[4/3] rounded-lg overflow-hidden">
                      <SafeMedia
                        src={member.image?.url}
                        alt={member.image?.alt || member.name}
                        hint="courtyard"
                      />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#0F5132]">{member.role}</p>
                      <h3 className="font-serif-display text-xl font-bold text-slate-900">{member.name}</h3>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">{member.bio}</p>
                    </div>
                  </article>
                ))}
            </div>
          </section>
        </Reveal>
      ) : null}
    </div>
  );
}
