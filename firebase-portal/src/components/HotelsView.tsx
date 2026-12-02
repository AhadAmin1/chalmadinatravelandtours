import { useMemo, useState, type FormEvent } from 'react';
import { OFFICE_INFO } from '../data/pilgrimageData';
import { HOTEL_INVENTORY, type HotelListing } from '../data/sastaticketData';
import { createBookingAndTracker } from '../services/firestoreService';
import {
  applyPromoCode,
  extractVerificationPin,
  filterHotels,
  formatPkr,
  generateBookingReference,
  validateInquiryForm,
} from '../utils/pilgrimageLogic';
import type { SavedInquiryRecord } from './Modals';
import { SafeImage } from './SafeImage';

interface HotelsViewProps {
  initialCity?: string;
  onSaveInquiry: (record: SavedInquiryRecord) => void;
}

const HOTEL_CITIES = ['ALL', 'Makkah', 'Madinah', 'Karachi', 'Lahore', 'Islamabad', 'Skardu', 'Dubai'];

export function HotelsView({ initialCity = 'ALL', onSaveInquiry }: HotelsViewProps) {
  const [city, setCity] = useState(initialCity);
  const [minStars, setMinStars] = useState<0 | 3 | 4 | 5>(0);
  const [maxPricePkr, setMaxPricePkr] = useState<number>(80000);
  const [breakfastOnly, setBreakfastOnly] = useState(false);
  const [freeCancellationOnly, setFreeCancellationOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [nights, setNights] = useState(3);
  const [rooms, setRooms] = useState(1);
  const [checkInDate, setCheckInDate] = useState('2026-12-23');

  // Booking drawer/modal state
  const [selectedHotel, setSelectedHotel] = useState<HotelListing | null>(null);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<ReturnType<typeof applyPromoCode> | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [bookedRef, setBookedRef] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      filterHotels(HOTEL_INVENTORY, {
        city,
        minStars,
        maxPricePkr,
        breakfastOnly,
        freeCancellationOnly,
        searchQuery,
      }),
    [city, minStars, maxPricePkr, breakfastOnly, freeCancellationOnly, searchQuery]
  );

  const subtotalPkr = selectedHotel ? selectedHotel.pricePerNightPkr * nights * rooms : 0;
  const activeDiscount = promoFeedback?.valid ? promoFeedback.discountPkr : 0;
  const finalTotalPkr = Math.max(0, subtotalPkr - activeDiscount);

  const handleApplyPromo = () => {
    setPromoFeedback(applyPromoCode(promoCode, subtotalPkr, 'hotels'));
  };

  const handleBookHotel = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedHotel || submitting) return;
    const validation = validateInquiryForm({
      fullName: guestName,
      phone: guestPhone,
      email: guestEmail,
      category: 'hotels',
      departureHub: selectedHotel.city,
      departureDate: checkInDate,
      travelers: rooms,
    });
    if (!validation.valid) {
      setFormErrors(validation.errors as Record<string, string>);
      return;
    }

    setFormErrors({});
    setSubmitting(true);
    const ref = generateBookingReference('CON').replace('CM-CON-', 'CM-HTL-');
    const pin = extractVerificationPin(guestPhone);
    try {
      await createBookingAndTracker({
        booking: {
          id: ref,
          referenceCode: ref,
          verificationPin: pin,
          serviceType: 'custom-package',
          title: `${selectedHotel.name} (${nights} Nights, ${rooms} Room${rooms > 1 ? 's' : ''})`,
          customerName: guestName.trim(),
          phone: guestPhone.trim(),
          email: guestEmail.trim(),
          departureDate: checkInDate,
          travelers: rooms,
          totalAmountPkr: finalTotalPkr,
          selectedSeatsSummary: `${nights} Nights · ${rooms} Room(s)`,
          pnrCode: 'Hotel Voucher Hold',
          evisaNumber: 'Stay Reservation',
          paymentMethod: 'office_cash',
          paidAmountPkr: 0,
          notes: promoFeedback?.valid
            ? `City: ${selectedHotel.city} | Promo ${promoFeedback.deal?.code} applied`
            : `City: ${selectedHotel.city}`,
        },
        airline: selectedHotel.city,
      }).catch(() => {});

      onSaveInquiry({
        id: ref,
        type: 'Hotel Stay',
        title: `${selectedHotel.name} · ${nights}N`,
        customerName: guestName.trim(),
        phone: guestPhone.trim(),
        date: checkInDate,
        travelers: rooms,
      });
      setBookedRef(ref);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col w-full bg-white text-slate-900">
      {/* Header Banner */}
      <section className="w-full bg-slate-50 border-b border-slate-200 py-12 lg:py-14">
        <div className="max-w-7xl mx-auto px-gutter flex flex-col gap-3">
          <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
            Pakistan, Makkah, Madinah &amp; Dubai Stays · Instant Room Hold
          </span>
          <h1 className="font-display-lg text-3xl sm:text-5xl text-slate-900 font-extrabold max-w-4xl tracking-tight text-balance">
            Verified Hotels &amp; Haram-Front Stays
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
            Compare Clock Tower 5-star Haram-view suites, Karachi, Lahore, Islamabad, Skardu &amp;
            Dubai hotels with transparent PKR nightly rates and free cancellation options.
          </p>
        </div>
      </section>

      {/* Search & Filters */}
      <section className="max-w-7xl mx-auto px-gutter w-full pt-8">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-1.5">
            {HOTEL_CITIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCity(c)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  city === c
                    ? 'bg-secondary text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {c === 'ALL' ? 'All Cities' : c}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-3 flex flex-col gap-1">
              <label htmlFor="htl-search" className="text-xs font-semibold text-slate-600">
                Search Hotel or Landmark
              </label>
              <input
                id="htl-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Swissôtel, Serena, Burj Khalifa..."
                className="w-full h-11 bg-slate-50 border border-slate-200 px-3.5 rounded-xl text-sm"
              />
            </div>

            <div className="lg:col-span-2 flex flex-col gap-1">
              <label htmlFor="htl-checkin" className="text-xs font-semibold text-slate-600">
                Check-In Date
              </label>
              <input
                id="htl-checkin"
                type="date"
                value={checkInDate}
                onChange={(e) => setCheckInDate(e.target.value)}
                className="w-full h-11 bg-slate-50 border border-slate-200 px-3 rounded-xl text-xs tabular-nums"
              />
            </div>

            <div className="lg:col-span-2 flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600">Nights &amp; Rooms</span>
              <div className="h-11 flex items-center justify-between bg-slate-50 border border-slate-200 px-2.5 rounded-xl text-xs">
                <button
                  type="button"
                  onClick={() => setNights((n) => Math.max(1, n - 1))}
                  className="w-7 h-7 rounded bg-white border border-slate-200 font-bold cursor-pointer"
                >
                  -
                </button>
                <span className="font-bold tabular-nums">{nights}N</span>
                <button
                  type="button"
                  onClick={() => setNights((n) => Math.min(30, n + 1))}
                  className="w-7 h-7 rounded bg-white border border-slate-200 font-bold cursor-pointer"
                >
                  +
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setRooms((r) => Math.max(1, r - 1))}
                  className="w-7 h-7 rounded bg-white border border-slate-200 font-bold cursor-pointer"
                >
                  -
                </button>
                <span className="font-bold tabular-nums">{rooms}R</span>
                <button
                  type="button"
                  onClick={() => setRooms((r) => Math.min(10, r + 1))}
                  className="w-7 h-7 rounded bg-white border border-slate-200 font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div className="lg:col-span-2 flex flex-col gap-1">
              <label htmlFor="htl-stars" className="text-xs font-semibold text-slate-600">
                Star Rating
              </label>
              <select
                id="htl-stars"
                value={minStars}
                onChange={(e) => setMinStars(Number(e.target.value) as 0 | 3 | 4 | 5)}
                className="w-full h-11 bg-slate-50 border border-slate-200 px-3 rounded-xl text-sm"
              >
                <option value={0}>All Ratings</option>
                <option value={5}>5-Star Luxury</option>
                <option value={4}>4-Star &amp; Above</option>
                <option value={3}>3-Star &amp; Above</option>
              </select>
            </div>

            <div className="lg:col-span-3 flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="htl-budget" className="font-semibold text-slate-600">
                  Max Nightly Rate
                </label>
                <span className="font-bold text-secondary tabular-nums">{formatPkr(maxPricePkr)}</span>
              </div>
              <input
                id="htl-budget"
                type="range"
                min={20000}
                max={80000}
                step={2500}
                value={maxPricePkr}
                onChange={(e) => setMaxPricePkr(Number(e.target.value))}
                className="w-full h-2.5 accent-secondary cursor-pointer my-2"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={breakfastOnly}
                  onChange={(e) => setBreakfastOnly(e.target.checked)}
                  className="accent-secondary w-4 h-4"
                />
                <span>Breakfast Included</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={freeCancellationOnly}
                  onChange={(e) => setFreeCancellationOnly(e.target.checked)}
                  className="accent-secondary w-4 h-4"
                />
                <span>Free Cancellation</span>
              </label>
            </div>
            <span className="text-slate-500 font-semibold tabular-nums">
              {filtered.length} hotel(s) found
            </span>
          </div>
        </div>
      </section>

      {/* Hotel Grid */}
      <section className="max-w-7xl mx-auto px-gutter w-full py-10">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 p-10 text-center flex flex-col items-center gap-3">
            <span className="material-symbols-outlined text-[40px] text-secondary">hotel</span>
            <h2 className="text-lg font-bold text-slate-900">No Hotels Match Your Filters</h2>
            <button
              type="button"
              onClick={() => {
                setCity('ALL');
                setMinStars(0);
                setMaxPricePkr(80000);
                setBreakfastOnly(false);
                setFreeCancellationOnly(false);
                setSearchQuery('');
              }}
              className="px-5 py-2.5 rounded-xl bg-secondary text-white text-xs font-semibold cursor-pointer"
            >
              Reset Hotel Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((hotel) => {
              const stayTotal = hotel.pricePerNightPkr * nights * rooms;
              return (
                <article
                  key={hotel.id}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-48 w-full bg-slate-100 overflow-hidden">
                      <SafeImage
                        src={hotel.imageUrl}
                        alt={hotel.imageAlt}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/95 text-[#142454] text-xs font-bold">
                        {hotel.city} · {'★'.repeat(hotel.stars)}
                      </span>
                      {hotel.freeCancellation && (
                        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-bold">
                          Free Cancellation
                        </span>
                      )}
                    </div>

                    <div className="p-5 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base sm:text-lg font-extrabold text-[#142454] leading-snug">
                          {hotel.name}
                        </h2>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-secondary text-xs font-bold shrink-0 tabular-nums">
                          {hotel.rating.toFixed(1)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[15px] text-secondary">
                          location_on
                        </span>
                        <span>{hotel.distanceLabel}</span>
                      </p>

                      <div className="flex flex-wrap gap-1.5">
                        {hotel.amenities.map((am) => (
                          <span
                            key={am}
                            className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-medium text-slate-700"
                          >
                            {am}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="p-5 pt-3 border-t border-slate-100 flex items-end justify-between gap-3">
                    <div>
                      {hotel.originalPricePkr && (
                        <span className="text-xs text-slate-400 line-through block tabular-nums">
                          {formatPkr(hotel.originalPricePkr)} / night
                        </span>
                      )}
                      <span className="text-lg font-extrabold text-secondary tabular-nums">
                        {formatPkr(hotel.pricePerNightPkr)}
                      </span>
                      <span className="text-xs text-slate-500"> / night</span>
                      <div className="text-[11px] font-semibold text-slate-600 mt-0.5 tabular-nums">
                        {nights}N · {rooms}R Total: <strong>{formatPkr(stayTotal)}</strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedHotel(hotel);
                        setBookedRef(null);
                        setPromoFeedback(null);
                        setFormErrors({});
                      }}
                      className="px-4 py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      Reserve Stay
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Hotel Reservation Modal */}
      {selectedHotel && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Reserve ${selectedHotel.name}`}
        >
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-bold uppercase text-secondary">
                  {selectedHotel.city} · {nights} Night(s) · {rooms} Room(s)
                </span>
                <h3 className="text-lg font-extrabold text-[#142454] mt-0.5">
                  {selectedHotel.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHotel(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {bookedRef ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-5 flex flex-col gap-3 text-sm">
                <div className="font-bold text-secondary text-base">
                  Room Hold Logged — {bookedRef}
                </div>
                <p className="text-slate-700">
                  Estimated stay total: <strong className="tabular-nums">{formatPkr(finalTotalPkr)}</strong>.
                  Saved to your quotes &amp; PNR Tracker.
                </p>
                <a
                  href={`${OFFICE_INFO.whatsappHref}?text=${encodeURIComponent(
                    `Salam Chal Madina, please confirm Hotel Hold ${bookedRef} for ${selectedHotel.name} (${nights} nights, ${rooms} room(s), check-in ${checkInDate}, Total ${formatPkr(finalTotalPkr)}).`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-4 rounded-xl bg-secondary text-white font-bold text-center text-xs"
                >
                  Confirm Instantly on WhatsApp
                </a>
              </div>
            ) : (
              <form onSubmit={handleBookHotel} className="flex flex-col gap-3" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      Guest Full Name
                    </label>
                    <input
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Muhammad Usman"
                      className="w-full h-10 bg-slate-50 border border-slate-200 px-3 rounded-lg text-sm"
                    />
                    {formErrors.fullName && (
                      <span className="text-xs text-red-600">{formErrors.fullName}</span>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      WhatsApp / Phone
                    </label>
                    <input
                      type="tel"
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="0312-2123279"
                      className="w-full h-10 bg-slate-50 border border-slate-200 px-3 rounded-lg text-sm"
                    />
                    {formErrors.phone && (
                      <span className="text-xs text-red-600">{formErrors.phone}</span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="guest@example.com"
                    className="w-full h-10 bg-slate-50 border border-slate-200 px-3 rounded-lg text-sm"
                  />
                  {formErrors.email && (
                    <span className="text-xs text-red-600">{formErrors.email}</span>
                  )}
                </div>

                {/* Promo Code */}
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Promo Code (Try: MEEZAN5 or FAMILY10K)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                      placeholder="MEEZAN5"
                      className="flex-1 h-9 bg-white border border-slate-200 px-3 rounded-lg text-xs font-bold uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="px-3.5 h-9 rounded-lg bg-[#142454] text-white text-xs font-semibold cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  {promoFeedback && (
                    <span
                      className={`text-xs font-semibold ${
                        promoFeedback.valid ? 'text-secondary' : 'text-red-600'
                      }`}
                    >
                      {promoFeedback.message}
                    </span>
                  )}
                </div>

                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 flex items-center justify-between text-sm">
                  <span className="font-semibold text-slate-700">Payable Stay Total</span>
                  <strong className="text-lg font-extrabold text-secondary tabular-nums">
                    {formatPkr(finalTotalPkr)}
                  </strong>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer disabled:opacity-70"
                >
                  {submitting ? 'Reserving Room...' : 'Hold Room & Generate Voucher'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
