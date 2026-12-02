import { useState } from 'react';
import {
  PILGRIMAGE_PIPELINE_STEPS,
  UMRAH_PACKAGES,
  type DepartureHub,
  type PackageTier,
  type UmrahPackage,
} from '../data/pilgrimageData';
import { filterUmrahPackages, formatPkr, type PackageSortBy } from '../utils/pilgrimageLogic';
import { PackageCard } from './PackageCard';
import { FadeInView } from './ui/motion-primitives';
import { Pipeline } from './ui/pipeline';

interface UmrahPackagesViewProps {
  packages?: UmrahPackage[];
  initialTier: PackageTier;
  initialHub: DepartureHub;
  initialTravelers: number;
  onViewPackage: (pkg: UmrahPackage) => void;
  onCustomizePackage: (pkg: UmrahPackage) => void;
  onRequestCustomPackage: () => void;
}

const TIER_TABS: { value: PackageTier; label: string }[] = [
  { value: 'all', label: 'All Tiers' },
  { value: 'economy', label: 'Economy With Food' },
  { value: 'family', label: 'Standard & Family' },
  { value: 'executive', label: '5-Star Executive' },
];

const MAX_BUDGET_LIMIT = 550000;
const MIN_BUDGET_LIMIT = 245000;

export function UmrahPackagesView({
  packages = UMRAH_PACKAGES,
  initialTier,
  initialHub,
  initialTravelers,
  onViewPackage,
  onCustomizePackage,
  onRequestCustomPackage,
}: UmrahPackagesViewProps) {
  const [tier, setTier] = useState<PackageTier>(initialTier);
  const [departureHub, setDepartureHub] = useState<DepartureHub>(initialHub);
  const [sortBy, setSortBy] = useState<PackageSortBy>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [maxBudget, setMaxBudget] = useState<number>(MAX_BUDGET_LIMIT);
  const [groupSize, setGroupSize] = useState<number>(Math.max(1, initialTravelers || 2));

  const filtered = filterUmrahPackages(packages, {
    tier,
    departureHub,
    sortBy,
    searchQuery,
    maxPricePkr: maxBudget,
  });

  const handleReset = () => {
    setTier('all');
    setDepartureHub('ALL');
    setSortBy('featured');
    setSearchQuery('');
    setMaxBudget(MAX_BUDGET_LIMIT);
    setGroupSize(2);
  };

  return (
    <div className="flex flex-col w-full bg-white text-slate-900">
      {/* Page Banner */}
      <section className="w-full bg-slate-50 border-b border-slate-200 py-12 lg:py-14">
        <div className="max-w-7xl mx-auto px-gutter flex flex-col gap-3">
          <span className="text-xs font-[Arial] font-bold not-italic text-left text-[#1e6600] uppercase tracking-widest">
            December Winter / Rajab Departures · Direct Saudi eVisa
          </span>
          <h1 className="font-display-lg text-3xl sm:text-5xl text-slate-900 font-extrabold max-w-3xl tracking-tight text-balance">
            Umrah Packages From Pakistan
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
            Compare 15-Day Winter Vacation / Rajab Economy With Food (PKR 255,000), Standard Walking
            (PKR 264,999), and 5-Star Haram-Front packages—or build your own custom nights.
          </p>
          <p className="text-xs sm:text-sm text-secondary font-semibold pt-1">
            23 Dec 2026 – 06 Jan 2027 Saudia Direct · 4 Baray Umray + Shab-e-Miraj in Makkah ·
            Makkah, Madinah, Taif &amp; Badr Ziyarat
          </p>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="max-w-7xl mx-auto px-gutter w-full pt-8 relative z-10">
        <div className="bg-white rounded-2xl p-5 sm:p-6 flex flex-col gap-5 border border-slate-200 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl"
              role="group"
              aria-label="Filter by package tier"
            >
              {TIER_TABS.map((tab) => {
                const isActive = tier === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setTier(tab.value)}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-white text-secondary shadow-xs border border-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-space-sm font-label-sm text-on-surface-variant tabular-nums">
              <span data-testid="umrah-filter-count">
                Showing <strong className="text-on-surface">{filtered.length}</strong> of{' '}
                {packages.length} curated packages
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Est. for <strong className="text-secondary">{groupSize}</strong> pilgrim(s)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-space-md items-end">
            <div className="md:col-span-3 flex flex-col gap-1">
              <label htmlFor="umrah-search" className="font-label-sm text-on-surface-variant">
                Search Hotel or Package
              </label>
              <input
                id="umrah-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g., Durrat, Johani Ajyad, Clock Tower..."
                className="w-full bg-surface-container-low px-3.5 py-2.5 rounded-lg font-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/50"
              />
            </div>

            <div className="md:col-span-3 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="umrah-budget-slider" className="font-label-sm text-on-surface-variant">
                  Max Quad Budget
                </label>
                <span
                  data-testid="umrah-budget-value"
                  className="font-label-sm text-secondary font-bold tabular-nums"
                >
                  {formatPkr(maxBudget)}
                </span>
              </div>
              <input
                id="umrah-budget-slider"
                type="range"
                min={MIN_BUDGET_LIMIT}
                max={MAX_BUDGET_LIMIT}
                step={10000}
                value={maxBudget}
                onChange={(e) => setMaxBudget(Number(e.target.value))}
                className="w-full h-2.5 rounded-lg appearance-none cursor-pointer accent-secondary bg-surface-container-high my-2"
              />
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="umrah-group-slider" className="font-label-sm text-on-surface-variant">
                  Pilgrims
                </label>
                <span className="font-label-sm text-secondary font-bold tabular-nums">
                  {groupSize} Pax
                </span>
              </div>
              <input
                id="umrah-group-slider"
                type="range"
                min={1}
                max={15}
                step={1}
                value={groupSize}
                onChange={(e) => setGroupSize(Number(e.target.value))}
                className="w-full h-2.5 rounded-lg appearance-none cursor-pointer accent-secondary bg-surface-container-high my-2"
              />
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="umrah-hub" className="font-label-sm text-on-surface-variant">
                Departure Hub
              </label>
              <select
                id="umrah-hub"
                value={departureHub}
                onChange={(e) => setDepartureHub(e.target.value as DepartureHub)}
                className="w-full bg-surface-container-low px-3 py-2.5 rounded-lg font-body-md text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/50"
              >
                <option value="ALL">All Hubs</option>
                <option value="KHI">Karachi (KHI)</option>
                <option value="LHE">Lahore (LHE)</option>
                <option value="ISB">Islamabad (ISB)</option>
                <option value="MUX">Multan (MUX)</option>
              </select>
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="umrah-sort" className="font-label-sm text-on-surface-variant">
                Sort &amp; Reset
              </label>
              <div className="flex items-center gap-1.5">
                <select
                  id="umrah-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as PackageSortBy)}
                  className="flex-1 min-w-0 bg-surface-container-low px-2.5 py-2.5 rounded-lg font-body-md text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/50"
                >
                  <option value="featured">Featured</option>
                  <option value="proximity">Haram Proximity</option>
                  <option value="price-asc">Low to High</option>
                  <option value="price-desc">High to Low</option>
                </select>
                <button
                  type="button"
                  onClick={handleReset}
                  className="py-2.5 px-3 rounded-lg bg-surface-container-high hover:bg-surface-container text-on-surface font-label-sm transition-colors cursor-pointer shrink-0"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Packages Grid */}
      <section className="max-w-7xl mx-auto px-gutter w-full py-space-xl">
        {filtered.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-2xl p-space-xl text-center flex flex-col items-center gap-space-sm border border-surface-container-high">
            <span className="material-symbols-outlined text-[40px] text-secondary">
              travel_explore
            </span>
            <h2 className="font-headline-sm text-on-surface font-bold">
              No Packages Match These Filters
            </h2>
            <p className="font-body-md text-on-surface-variant max-w-md">
              Try raising your budget slider or selecting &ldquo;All Hubs&rdquo;, or build your
              custom Umrah itinerary.
            </p>
            <div className="flex flex-wrap gap-space-sm pt-space-xs">
              <button
                type="button"
                onClick={handleReset}
                className="px-5 py-2.5 rounded-lg bg-secondary text-on-secondary font-label-lg cursor-pointer"
              >
                Show All Packages
              </button>
              <button
                type="button"
                onClick={onRequestCustomPackage}
                className="px-5 py-2.5 rounded-lg bg-surface-container text-on-surface font-label-lg cursor-pointer"
              >
                Open Custom Package Builder
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-lg">
            {filtered.map((pkg) => (
              <PackageCard
                key={pkg.id}
                pkg={pkg}
                onViewDetails={onViewPackage}
                onCustomize={onCustomizePackage}
              />
            ))}
          </div>
        )}
      </section>

      {/* Comparison Matrix (including 5-Bed Sharing) */}
      <FadeInView className="max-w-7xl mx-auto px-gutter w-full pb-space-xl">
        <div className="bg-surface-container-lowest rounded-2xl p-space-lg lg:p-space-xl shadow-sm border border-surface-container-high">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-sm mb-space-md">
            <div>
              <h2 className="font-headline-md text-on-surface font-bold">
                Quick Room-Sharing Comparison
              </h2>
              <p className="font-body-md text-on-surface-variant">
                Transparent rates across 5-Bed Sharing, Quad, Triple, and Double occupancy.
              </p>
            </div>
            <button
              type="button"
              onClick={onRequestCustomPackage}
              className="text-secondary font-label-lg hover:underline cursor-pointer w-fit"
            >
              Build custom dates &amp; nights →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[720px]">
              <thead>
                <tr className="border-b border-surface-container-high font-label-sm text-on-surface-variant uppercase">
                  <th className="py-3 pr-4">Package</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4 text-right">5-Bed</th>
                  <th className="py-3 px-4 text-right">Quad</th>
                  <th className="py-3 px-4 text-right">Triple</th>
                  <th className="py-3 pl-4 text-right">Double</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container font-body-md">
                {packages.map((pkg) => (
                  <tr key={pkg.id} className="hover:bg-surface-container-low/50 transition-colors">
                    <td className="py-3.5 pr-4 font-semibold text-on-surface">
                      <button
                        type="button"
                        onClick={() => onViewPackage(pkg)}
                        className="hover:text-secondary transition-colors text-left cursor-pointer"
                      >
                        {pkg.title}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-on-surface-variant tabular-nums">
                      {pkg.durationLabel}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold tabular-nums">
                      {formatPkr((pkg.basePriceSharingPkr ?? pkg.basePriceQuadPkr) * groupSize)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold tabular-nums">
                      {formatPkr(pkg.basePriceQuadPkr * groupSize)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold tabular-nums">
                      {formatPkr(pkg.basePriceTriplePkr * groupSize)}
                    </td>
                    <td className="py-3.5 pl-4 text-right font-semibold text-secondary tabular-nums">
                      {formatPkr(pkg.basePriceTwinPkr * groupSize)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-on-surface-variant mt-3 tabular-nums">
            Showing estimated totals above for <strong>{groupSize}</strong> pilgrim(s).
          </p>
        </div>

        <Pipeline steps={PILGRIMAGE_PIPELINE_STEPS} className="mt-space-xl" />
      </FadeInView>
    </div>
  );
}
