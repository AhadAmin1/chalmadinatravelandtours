import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Check, MapPin, X } from 'lucide-react';
import { usePackageDetail } from '../hooks/usePublicData';
import { SeoHead } from '../components/common/SeoHead';
import { SafeMedia } from '../components/common/SafeMedia';
import { InquiryForm } from '../components/widgets/InquiryForm';
import { ErrorBanner, PageSkeleton } from '../components/common/States';

export function PackageDetailPage() {
  const { slug } = useParams();
  const { data: pkg, isLoading, error, refetch } = usePackageDetail(slug);

  if (isLoading) return <PageSkeleton />;
  if (error || !pkg) return <ErrorBanner message={error?.message} onRetry={() => refetch()} />;

  const heroImg = pkg.images?.[0];
  const durationLabel = pkg.duration?.label || `${pkg.duration?.nights || 0} Nights / ${pkg.duration?.days || 1} Days`;

  return (
    <div className="relative z-10 pt-28 pb-16 max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
      <SeoHead
        title={pkg.seo?.title || pkg.title}
        description={pkg.seo?.metaDescription || pkg.shortDescription}
        ogImage={pkg.seo?.ogImage?.url || heroImg?.url}
        jsonLd={pkg.jsonLd}
      />

      <Link
        to="/packages"
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FAF8F3]/95 text-[#0F5132] text-sm font-medium border border-[#0F5132]/15"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to All Packages
      </Link>

      {/* Top Overview Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-10 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15 items-stretch">
        <div className="lg:col-span-6 aspect-[4/3] lg:aspect-auto min-h-[280px] rounded-xl overflow-hidden">
          <SafeMedia
            src={heroImg?.url}
            alt={heroImg?.alt || pkg.title}
            hint={`${pkg.category} ${pkg.title}`}
          />
        </div>

        <div className="lg:col-span-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-semibold text-[#0F5132] tracking-wide">
              {pkg.category.toUpperCase()} · {durationLabel}
            </p>
            <h1 className="font-serif-display text-3xl sm:text-4xl font-bold text-slate-900 leading-tight">
              {pkg.title}
            </h1>
            <p className="text-slate-700 leading-relaxed">{pkg.description || pkg.shortDescription}</p>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-end justify-between">
            <div>
              <span className="block text-xs text-slate-500">Package Tariff (Starting)</span>
              <span className="font-serif-display text-4xl font-bold text-[#0F5132] tabular-nums">
                {pkg.currency} {pkg.price.toLocaleString('en-US')}
              </span>
            </div>
            <a
              href="#reserve-package"
              className="px-5 py-3 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-sm font-semibold transition-colors"
            >
              Reserve Seat
            </a>
          </div>
        </div>
      </div>

      {/* Departure Dates Table */}
      {pkg.departureDates && pkg.departureDates.length > 0 ? (
        <section className="p-6 sm:p-8 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15 space-y-4">
          <h2 className="font-serif-display text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#0F5132]" />
            Scheduled Departures
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4">Departure</th>
                  <th className="py-2.5 pr-4">Return</th>
                  <th className="py-2.5 pr-4">Seats Remaining</th>
                  <th className="py-2.5 pr-4">Availability</th>
                  <th className="py-2.5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {pkg.departureDates.map((dep, idx) => (
                  <tr key={idx}>
                    <td className="py-3 pr-4 font-mono-hud text-slate-900">
                      {new Date(dep.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td className="py-3 pr-4 font-mono-hud text-slate-600">
                      {dep.returnDate
                        ? new Date(dep.returnDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                        : 'Flexible'}
                    </td>
                    <td className="py-3 pr-4 tabular-nums text-slate-700">
                      {dep.seatsAvailable} / {dep.seatsTotal}
                    </td>
                    <td className="py-3 pr-4 font-semibold">
                      <span
                        className={
                          dep.status === 'Closed'
                            ? 'text-red-600'
                            : dep.status === 'Filling Fast'
                              ? 'text-amber-700'
                              : 'text-[#0F5132]'
                        }
                      >
                        {dep.status}
                      </span>
                    </td>
                    <td className="py-3 text-slate-600">{dep.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Hotels, Inclusions / Exclusions & Itinerary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-8">
          {pkg.hotels && pkg.hotels.length > 0 ? (
            <section className="p-6 sm:p-8 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15 space-y-4">
              <h2 className="font-serif-display text-2xl font-bold text-slate-900">Accommodations</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {pkg.hotels.map((h, i) => (
                  <div key={i} className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
                    <p className="text-xs font-semibold text-[#0F5132]">
                      {h.city} · {h.nights || 0} Nights · {h.stars || 5}-Star
                    </p>
                    <h3 className="font-serif-display text-lg font-bold text-slate-900">{h.name}</h3>
                    {h.distanceFromHaram ? (
                      <p className="text-xs text-slate-600 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#C9A227]" />
                        {h.distanceFromHaram}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {pkg.itinerary && pkg.itinerary.length > 0 ? (
            <section className="p-6 sm:p-8 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15 space-y-5">
              <h2 className="font-serif-display text-2xl font-bold text-slate-900">Day-by-Day Itinerary</h2>
              <ol className="space-y-4">
                {pkg.itinerary.map((step) => (
                  <li key={step.day} className="p-4 rounded-xl bg-white border border-slate-200">
                    <p className="text-xs font-semibold text-[#0F5132]">
                      Day {String(step.day).padStart(2, '0')} {step.city ? `· ${step.city}` : ''}
                    </p>
                    <h3 className="font-serif-display text-lg font-bold text-slate-900 mt-0.5">{step.title}</h3>
                    <p className="text-sm text-slate-600 mt-1">{step.description}</p>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-6 sm:p-8 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15">
            <div>
              <h2 className="font-serif-display text-xl font-bold text-[#0F5132] mb-3">Included</h2>
              <ul className="space-y-2 text-sm text-slate-700">
                {(pkg.inclusions || []).map((inc, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
                    <span>{inc}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="font-serif-display text-xl font-bold text-slate-900 mb-3">Excluded</h2>
              <ul className="space-y-2 text-sm text-slate-600">
                {(pkg.exclusions || []).map((exc, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <X className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>{exc}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        <div id="reserve-package" className="lg:col-span-5">
          <div className="sticky top-24">
            <InquiryForm
              defaultType="booking"
              packageId={pkg._id}
              packageTitle={pkg.title}
              sourcePage={`/packages/${pkg.slug}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
