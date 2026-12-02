import { useLocale } from '../../context/LocaleContext';
import type { DualCalendar } from '../../types/api';

interface PrayerTimesWidgetProps {
  calendar?: DualCalendar;
}

export function PrayerTimesWidget({ calendar }: PrayerTimesWidgetProps) {
  const { t } = useLocale();
  const prayers = [
    { name: 'Fajr', makkah: '05:14', madinah: '05:16' },
    { name: 'Dhuhr', makkah: '12:22', madinah: '12:24' },
    { name: 'Asr', makkah: '15:35', madinah: '15:33' },
    { name: 'Maghrib', makkah: '17:52', madinah: '17:50' },
    { name: 'Isha', makkah: '19:22', madinah: '19:20' },
  ];

  return (
    <div className="p-6 rounded-xl bg-white/90 backdrop-blur-md border border-[#0F5132]/15 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
        <h3 className="font-serif-display text-xl font-bold text-[#0F5132]">{t.prayerTimesHeading}</h3>
        {calendar ? (
          <p className="text-xs font-mono-hud text-slate-600">
            {calendar.gregorian.formatted} · {calendar.hijri.formatted}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-5 gap-2 pt-4 text-center">
        {prayers.map((p) => (
          <div key={p.name} className="p-2.5 rounded-lg bg-[#FAF8F3] border border-[#0F5132]/10">
            <p className="text-xs font-semibold text-slate-700">{p.name}</p>
            <p className="text-sm font-mono-hud font-semibold text-[#0F5132] mt-1">{p.makkah}</p>
            <p className="text-[11px] font-mono-hud text-slate-500">MED {p.madinah}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
