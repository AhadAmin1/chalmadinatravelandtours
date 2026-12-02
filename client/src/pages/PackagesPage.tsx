import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { usePackages, usePageContent, useSiteSettings } from '../hooks/usePublicData';
import { SeoHead } from '../components/common/SeoHead';
import { PackageCard } from '../components/packages/PackageCard';
import { ErrorBanner, PageSkeleton } from '../components/common/States';

const CATEGORIES = [
  { id: 'all', label: 'All Programs' },
  { id: 'umrah', label: 'Umrah' },
  { id: 'hajj', label: 'Hajj' },
  { id: 'ziyarat', label: 'Ziyarat' },
  { id: 'flights', label: 'Flights' },
  { id: 'visa', label: 'Visa' },
];

export function PackagesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCat = searchParams.get('category') || 'all';
  const [category, setCategory] = useState(initialCat);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('order -createdAt');
  const [page, setPage] = useState(1);

  const { data: settingsData } = useSiteSettings();
  const pageKey = ['umrah', 'hajj', 'ziyarat', 'flights', 'visa'].includes(category) ? category : 'umrah';
  const { data: pageContent } = usePageContent(pageKey);
  const { data, isLoading, error, refetch } = usePackages({
    category,
    search: search.trim() || undefined,
    sort,
    page,
    limit: 9,
  });

  const handleCategoryChange = (cat: string) => {
    setCategory(cat);
    setPage(1);
    if (cat === 'all') {
      searchParams.delete('category');
    } else {
      searchParams.set('category', cat);
    }
    setSearchParams(searchParams);
  };

  return (
    <div className="relative z-10 pt-28 pb-16 max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
      <SeoHead
        title={pageContent?.seo?.title || `Pilgrimage Packages | ${settingsData?.settings?.brandName || 'Madina Travel'}`}
        description={pageContent?.seo?.metaDescription}
        jsonLd={pageContent?.jsonLd}
      />

      <div className="p-8 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15 space-y-6">
        <div>
          <p className="text-xs font-semibold text-[#0F5132]">Verified Sacred Departures</p>
          <h1 className="font-serif-display text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
            {pageContent?.hero?.title || 'Umrah, Hajj & Ziyarat Packages'}
          </h1>
          {pageContent?.hero?.subtitle ? (
            <p className="text-slate-600 mt-2 max-w-2xl">{pageContent.hero.subtitle}</p>
          ) : null}
        </div>

        {/* Category Tabs + Search + Sort */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white rounded-xl border border-slate-200">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleCategoryChange(c.id)}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                  category === c.id
                    ? 'bg-[#0F5132] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search packages..."
                className="pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 w-52"
              />
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort packages"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              <option value="order -createdAt">Recommended</option>
              <option value="price">Price: Low to High</option>
              <option value="-price">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorBanner message={error.message} onRetry={() => refetch()} />
      ) : (data?.items || []).length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#FAF8F3]/95 text-center border border-[#0F5132]/15">
          <h2 className="font-serif-display text-2xl font-bold text-slate-900">No Matching Packages</h2>
          <p className="text-sm text-slate-600 mt-2">
            Try clearing your search filter or switch to another pilgrimage category.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data!.items.map((pkg) => (
              <PackageCard key={pkg._id} pkg={pkg} />
            ))}
          </div>

          {data!.pagination.totalPages > 1 ? (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-4 py-2 rounded-lg bg-white border border-slate-300 text-sm disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-sm text-white font-medium bg-[#0B1736]/75 px-3 py-1.5 rounded-lg tabular-nums">
                Page {page} of {data!.pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= data!.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-4 py-2 rounded-lg bg-white border border-slate-300 text-sm disabled:opacity-50"
              >
                Next
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
