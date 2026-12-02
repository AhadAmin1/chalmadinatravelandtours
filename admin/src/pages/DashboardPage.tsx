import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, Image as ImageIcon, Inbox, Package, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import type { DashboardOverview } from '../types/admin';

const STATUS_BADGE: Record<string, string> = {
  New: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  Contacted: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  Confirmed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  Closed: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function DashboardPage() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => apiFetch<DashboardOverview>('/api/admin/dashboard'),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 p-6 text-center">
        <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
          {error instanceof Error ? error.message : 'Unable to load dashboard overview.'}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 px-4 py-2 rounded-lg bg-[#0F5132] text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const chart = data.last30DaysChart || [];
  const maxVal = Math.max(1, ...chart.map((d) => Math.max(d.inquiries, d.bookings, d.total)));
  const activePoint = hoveredIdx !== null ? chart[hoveredIdx] : null;

  const kpis = [
    {
      label: 'Total Inquiries',
      value: data.counts.inquiries.total,
      sub: `${data.counts.inquiries.byStatus.New} new awaiting reply`,
      icon: <Inbox className="w-5 h-5 text-[#0F5132] dark:text-emerald-400" />,
      to: '/inquiries',
    },
    {
      label: 'Published Packages',
      value: data.counts.packages.published,
      sub: `${data.counts.packages.total} total packages`,
      icon: <Package className="w-5 h-5 text-[#C9A227]" />,
      to: '/packages',
    },
    {
      label: 'Confirmed Bookings',
      value: data.counts.inquiries.byStatus.Confirmed,
      sub: `${data.counts.inquiries.byStatus.Contacted} currently contacted`,
      icon: <Sparkles className="w-5 h-5 text-sky-600 dark:text-sky-400" />,
      to: '/inquiries?status=Confirmed',
    },
    {
      label: 'Media & Hotels',
      value: data.counts.media,
      sub: `${data.counts.hotels} partner hotels · ${data.counts.faqs} FAQs`,
      icon: <ImageIcon className="w-5 h-5 text-violet-600 dark:text-violet-400" />,
      to: '/media',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Dual Calendar Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-5 py-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Agency Operations Overview
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live pilgrimage inquiries, package readiness, and editorial activity.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 tabular-nums">
          <Calendar className="w-4 h-4 text-[#C9A227] shrink-0" />
          <span>{data.calendar.gregorian.formatted}</span>
          <span className="opacity-40">|</span>
          <span>{data.calendar.hijri.formatted}</span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            to={kpi.to}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 hover:border-[#0F5132]/50 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {kpi.label}
              </span>
              {kpi.icon}
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{kpi.sub}</p>
          </Link>
        ))}
      </div>

      {/* 30-Day Inquiries & Bookings Chart */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              30-Day Inquiry &amp; Booking Volume
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hover over any day to inspect daily inquiry vs booking submissions.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0F5132]" />
              Inquiries
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#C9A227]" />
              Bookings
            </span>
          </div>
        </div>

        <div className="h-8 mb-1 flex items-center text-xs text-slate-600 dark:text-slate-300 tabular-nums">
          {activePoint ? (
            <span>
              <strong className="text-slate-900 dark:text-white">{activePoint.date}</strong>: {activePoint.inquiries} inquiries, {activePoint.bookings} bookings ({activePoint.total} total)
            </span>
          ) : (
            <span className="text-slate-400">Last 30 days daily trend</span>
          )}
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[540px] h-48 flex items-end gap-1 pt-4 border-b border-slate-200 dark:border-slate-800">
            {chart.map((point, idx) => {
              const inqH = Math.round((point.inquiries / maxVal) * 140);
              const bookH = Math.round((point.bookings / maxVal) * 140);
              return (
                <div
                  key={point.date}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer"
                >
                  <div className="w-full flex items-end justify-center gap-0.5 px-0.5">
                    <div
                      style={{ height: `${Math.max(point.inquiries > 0 ? 6 : 2, inqH)}px` }}
                      className={`w-1.5 sm:w-2 rounded-t-xs transition-opacity ${
                        point.inquiries > 0 ? 'bg-[#0F5132]' : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                    <div
                      style={{ height: `${Math.max(point.bookings > 0 ? 6 : 2, bookH)}px` }}
                      className={`w-1.5 sm:w-2 rounded-t-xs transition-opacity ${
                        point.bookings > 0 ? 'bg-[#C9A227]' : 'bg-slate-100 dark:bg-slate-800/60'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="min-w-[540px] flex justify-between text-[11px] text-slate-400 mt-1.5 tabular-nums">
            <span>{chart[0]?.date}</span>
            <span>{chart[Math.floor(chart.length / 2)]?.date}</span>
            <span>{chart[chart.length - 1]?.date}</span>
          </div>
        </div>
      </div>

      {/* Bottom 2-Column Activity + Recent Inquiries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Recent Inquiries &amp; Bookings
            </h3>
            <Link to="/inquiries" className="text-xs font-semibold text-[#0F5132] dark:text-emerald-400 hover:underline">
              View All
            </Link>
          </div>
          {data.recentInquiries.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No inquiries submitted yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Ref</th>
                    <th className="py-2 pr-3 font-semibold">Pilgrim</th>
                    <th className="py-2 pr-3 font-semibold">Package</th>
                    <th className="py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.recentInquiries.map((inq) => (
                    <tr key={inq._id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {inq.referenceCode}
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{inq.name}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">{inq.phone}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                        {inq.packageSnapshot?.title || 'General Inquiry'}
                      </td>
                      <td className="py-2.5">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${STATUS_BADGE[inq.status] || ''}`}>
                          {inq.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Recent Editorial Activity
            </h3>
            <Link to="/activity-logs" className="text-xs font-semibold text-[#0F5132] dark:text-emerald-400 hover:underline">
              Audit Log
            </Link>
          </div>
          {data.recentActivity.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No activity logged yet.</p>
          ) : (
            <div className="space-y-3">
              {data.recentActivity.slice(0, 7).map((act) => (
                <div key={act._id} className="flex items-start justify-between gap-3 text-xs border-b border-slate-100 dark:border-slate-800 pb-2.5 last:border-b-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800 dark:text-slate-200 leading-snug">
                      {act.summary}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {act.userEmail} &middot; {act.entity}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                    {new Date(act.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
