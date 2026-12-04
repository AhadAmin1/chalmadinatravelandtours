import { motion, useReducedMotion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import {
  FLIGHT_SCHEDULES,
  type FlightSchedule,
  type PaymentMethod,
  type RoomSharing,
  type UmrahPackage,
} from '../data/pilgrimageData';
import { createBookingAndTracker } from '../services/firestoreService';
import { auth } from '../lib/firebase';
import {
  calculateCustomPackagePricing,
  calculateSeatSurcharge,
  extractVerificationPin,
  formatPaymentMethodLabel,
  formatPkr,
  generateBookingReference,
  validateInquiryForm,
  validatePaymentSubmission,
} from '../utils/pilgrimageLogic';
import type { SavedInquiryRecord } from './Modals';
import { OnlinePaymentSelector } from './OnlinePaymentSelector';
import { SeatMapSelector } from './SeatMapSelector';
import { ReceiptPrinter } from './ui/receipt-printer';

interface CustomPackageBuilderViewProps {
  packages: UmrahPackage[];
  flights: FlightSchedule[];
  initialPresetPackage?: UmrahPackage | null;
  onSaveInquiry: (record: SavedInquiryRecord) => void;
}

export function CustomPackageBuilderView({
  flights,
  initialPresetPackage,
  onSaveInquiry,
}: CustomPackageBuilderViewProps) {
  const prefersReduced = useReducedMotion();

  const [makkahNights, setMakkahNights] = useState(initialPresetPackage?.makkahNights ?? 8);
  const [madinahNights, setMadinahNights] = useState(initialPresetPackage?.madinahNights ?? 6);
  const [hotelTier, setHotelTier] = useState<'economy-shuttle' | 'standard-walking' | '5-star-frontline'>(
    initialPresetPackage?.tier === 'executive'
      ? '5-star-frontline'
      : initialPresetPackage?.tier === 'family'
        ? 'standard-walking'
        : 'economy-shuttle'
  );
  const [sharing, setSharing] = useState<RoomSharing>('sharing');
  const [mealPlan, setMealPlan] = useState<'room-only' | 'breakfast' | 'two-meals-buffet'>(
    initialPresetPackage?.id === 'winter-economy-food' ? 'two-meals-buffet' : 'breakfast'
  );
  const [transportType, setTransportType] = useState<'shared-coach' | 'haramain-rail' | 'vip-gmc'>(
    'shared-coach'
  );
  const [includeTaifZiyarat, setIncludeTaifZiyarat] = useState(true);
  const [includeBadrZiyarat, setIncludeBadrZiyarat] = useState(true);
  const [includeFlight, setIncludeFlight] = useState(true);
  const [selectedFlightId, setSelectedFlightId] = useState(
    (flights[0] ?? FLIGHT_SCHEDULES[0]).id
  );
  const [travelers, setTravelers] = useState(2);
  const [departureDate, setDepartureDate] = useState('2026-12-23');
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [showSeatPicker, setShowSeatPicker] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('office_cash');
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [submittedPin, setSubmittedPin] = useState<string>('3279');
  const [submitting, setSubmitting] = useState(false);

  const availableFlights = flights.length > 0 ? flights : FLIGHT_SCHEDULES;
  const activeFlight =
    availableFlights.find((f) => f.id === selectedFlightId) ?? availableFlights[0];

  const seatSurcharge = includeFlight ? calculateSeatSurcharge(selectedSeats) : 0;

  const pricing = calculateCustomPackagePricing({
    makkahNights,
    madinahNights,
    hotelTier,
    sharing,
    mealPlan,
    transportType,
    includeTaifZiyarat,
    includeBadrZiyarat,
    includeFlight,
    flightBaseFarePkr: activeFlight.startingFarePkr,
    travelers,
    seatSurchargeTotalPkr: seatSurcharge,
  });

  const hotelLabelMap = {
    'economy-shuttle': 'Economy Shuttle (Durrat Al Akhyar / Jood Al Marjan)',
    'standard-walking': 'Standard Walking (Johani Ajyad / Diyar Al Safa)',
    '5-star-frontline': '5-Star Haram Frontline (Fairmont Clock Tower / Dar Al Taqwa)',
  } as const;

  const mealLabelMap = {
    'room-only': 'Room Only (No Meals)',
    breakfast: 'Daily Continental & Pakistani Breakfast',
    'two-meals-buffet': '2 Meals Daily · 5-Dish Buffet',
  } as const;

  const transportLabelMap = {
    'shared-coach': 'AC Luxury Group Coach',
    'haramain-rail': 'Haramain High-Speed Rail + Transfers',
    'vip-gmc': 'Private VIP GMC Yukon',
  } as const;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateInquiryForm({
      fullName,
      phone,
      email,
      category: 'Custom Umrah Builder',
      departureHub: activeFlight.fromCode,
      departureDate,
      travelers,
    });
    const payCheck = validatePaymentSubmission({
      method: paymentMethod,
      amountPkr: pricing.totalPkr,
      transactionRef: paymentRef,
    });
    if (!check.valid || !payCheck.valid) {
      setErrors(check.errors as Record<string, string>);
      setPaymentError(payCheck.valid ? null : payCheck.error || 'Check payment selection.');
      return;
    }

    setErrors({});
    setPaymentError(null);
    setSubmitting(true);
    const ref = generateBookingReference('CUS');
    const pin = extractVerificationPin(phone);
    const title = `Custom ${pricing.totalDays}D Umrah (${makkahNights}N MKH + ${madinahNights}N MED · ${sharing.toUpperCase()})`;

    try {
      await createBookingAndTracker({
        booking: {
          id: ref,
          referenceCode: ref,
          verificationPin: pin,
          serviceType: 'custom-package',
          title,
          customerName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          departureDate,
          travelers,
          totalAmountPkr: pricing.totalPkr,
          selectedSeatsSummary:
            selectedSeats.length > 0
              ? `${activeFlight.flightNo}: ${selectedSeats.join(', ')}`
              : `${activeFlight.flightNo}: Standard Group Block`,
          pnrCode: activeFlight.pnrBatchCode || 'Pending PNR',
          evisaNumber: 'Queued for Tasheer / Nusuk',
          paymentMethod,
          paymentReference: paymentRef.trim() || undefined,
          paidAmountPkr: paymentMethod === 'office_cash' ? 0 : pricing.totalPkr,
          notes: `${hotelLabelMap[hotelTier]} | ${mealLabelMap[mealPlan]} | ${transportLabelMap[transportType]} | Payment: ${formatPaymentMethodLabel(paymentMethod)}. ${notes}`,
        },
        airline: includeFlight ? `${activeFlight.airline} (${activeFlight.flightNo})` : 'Land Only',
      });

      // Fire best-effort booking email alert via backend configurable SMTP
      const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : '';
      void fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          toEmail: email.trim(),
          subject: `Chal Madina Custom Umrah Quote ${ref}`,
          messageText: `Assalamu Alaikum ${fullName.trim()},\n\nYour custom Umrah booking request ${ref} has been logged.\nItinerary: ${title}\nDeparture: ${departureDate} (${travelers} pilgrim(s))\nPayment Method: ${formatPaymentMethodLabel(paymentMethod)}\nEstimated Total: ${formatPkr(pricing.totalPkr)}\nTracker Verification PIN: ${pin}\n\nOur Ayesha Manzil Karachi desk will reach out shortly on WhatsApp ${phone.trim()}.`,
        }),
      }).catch(() => {});

      onSaveInquiry({
        id: ref,
        type: 'Custom Umrah',
        title,
        customerName: fullName.trim(),
        phone: phone.trim(),
        date: departureDate,
        travelers,
      });

      setSubmittedPin(pin);
      setSubmittedRef(ref);
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Unable to save custom booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col w-full bg-white text-slate-900">
      <section className="w-full bg-slate-50 border-b border-slate-200 py-12 lg:py-14">
        <div className="max-w-7xl mx-auto px-gutter flex flex-col gap-3">
          <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
            Live Dynamic Calculator · Custom Umrah Designer
          </span>
          <h1 className="font-display-lg text-3xl sm:text-5xl text-slate-900 font-extrabold max-w-3xl tracking-tight text-balance">
            Build Your Custom Umrah Package
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
            Tailor exact Makkah and Madinah nights, hotel walking distance, 5-Bed/Quad/Triple/Double
            sharing, buffet meals, Haramain rail or GMC transfers, and exact airline seats in real
            time.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-gutter w-full py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Customizer Controls */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Nights & Pilgrims */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col gap-5">
            <h2 className="font-headline-sm text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary">calendar_month</span>
              1. Stay Duration, Departure &amp; Group Size
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col gap-2">
                <span className="text-xs font-semibold text-slate-600">Makkah Nights</span>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setMakkahNights((n) => Math.max(2, n - 1))}
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 font-bold cursor-pointer"
                  >
                    -
                  </button>
                  <span className="text-base font-extrabold tabular-nums">{makkahNights} N</span>
                  <button
                    type="button"
                    onClick={() => setMakkahNights((n) => Math.min(20, n + 1))}
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col gap-2">
                <span className="text-xs font-semibold text-slate-600">Madinah Nights</span>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setMadinahNights((n) => Math.max(2, n - 1))}
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 font-bold cursor-pointer"
                  >
                    -
                  </button>
                  <span className="text-base font-extrabold tabular-nums">{madinahNights} N</span>
                  <button
                    type="button"
                    onClick={() => setMadinahNights((n) => Math.min(20, n + 1))}
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col gap-2">
                <span className="text-xs font-semibold text-slate-600">Pilgrims Count</span>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.max(1, travelers - 1);
                      setTravelers(next);
                      setSelectedSeats((prev) => prev.slice(0, next));
                    }}
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 font-bold cursor-pointer"
                  >
                    -
                  </button>
                  <span className="text-base font-extrabold tabular-nums">{travelers} Pax</span>
                  <button
                    type="button"
                    onClick={() => setTravelers((n) => Math.min(25, n + 1))}
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="builder-date" className="text-xs font-semibold text-slate-600 block mb-1">
                Target Departure Date
              </label>
              <input
                id="builder-date"
                type="date"
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="w-full sm:w-64 bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm font-medium tabular-nums"
              />
            </div>
          </div>

          {/* Hotel Tier & Occupancy */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col gap-5">
            <h2 className="font-headline-sm text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary">hotel</span>
              2. Makkah &amp; Madinah Hotel Tier &amp; Occupancy
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(
                [
                  {
                    id: 'economy-shuttle',
                    title: 'Economy Shuttle',
                    sub: 'Durrat Al Akhyar & Jood Al Marjan',
                    rate: 'PKR 6,200 / night base',
                  },
                  {
                    id: 'standard-walking',
                    title: 'Standard Walking',
                    sub: 'Johani Ajyad 500m & Diyar Al Safa',
                    rate: 'PKR 9,800 / night base',
                  },
                  {
                    id: '5-star-frontline',
                    title: '5-Star Haram Front',
                    sub: 'Clock Tower & Dar Al Taqwa',
                    rate: 'PKR 22,500 / night base',
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setHotelTier(opt.id)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    hotelTier === opt.id
                      ? 'border-secondary bg-emerald-50/70 ring-1 ring-secondary/40'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <div className="text-sm font-bold text-slate-900">{opt.title}</div>
                  <div className="text-xs text-slate-600 mt-0.5">{opt.sub}</div>
                  <div className="text-[11px] font-semibold text-secondary mt-2 tabular-nums">
                    {opt.rate}
                  </div>
                </button>
              ))}
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-600 block mb-2">
                Room Occupancy Sharing
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'sharing', label: 'Sharing / 5-Bed' },
                    { id: 'quad', label: 'Quad / 4-Bed' },
                    { id: 'triple', label: 'Triple / 3-Bed' },
                    { id: 'twin', label: 'Double / 2-Bed' },
                  ] as { id: RoomSharing; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSharing(opt.id)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      sharing === opt.id
                        ? 'bg-secondary text-white border-secondary'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Meals, Transport & Ziyarat */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col gap-5">
            <h2 className="font-headline-sm text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary">restaurant</span>
              3. Meals, Intercity Transport &amp; Ziyarat
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="builder-meals" className="text-xs font-semibold text-slate-600 block mb-1.5">
                  Dining / Buffet Plan
                </label>
                <select
                  id="builder-meals"
                  value={mealPlan}
                  onChange={(e) =>
                    setMealPlan(e.target.value as 'room-only' | 'breakfast' | 'two-meals-buffet')
                  }
                  className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm text-slate-900"
                >
                  <option value="two-meals-buffet">2 Meals Daily · 5-Dish Buffet</option>
                  <option value="breakfast">Daily Buffet Breakfast</option>
                  <option value="room-only">Room Only (No Meals)</option>
                </select>
              </div>

              <div>
                <label htmlFor="builder-transport" className="text-xs font-semibold text-slate-600 block mb-1.5">
                  Saudi Intercity Transport
                </label>
                <select
                  id="builder-transport"
                  value={transportType}
                  onChange={(e) =>
                    setTransportType(
                      e.target.value as 'shared-coach' | 'haramain-rail' | 'vip-gmc'
                    )
                  }
                  className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm text-slate-900"
                >
                  <option value="shared-coach">AC Luxury Group Coach (Included Base)</option>
                  <option value="haramain-rail">Haramain High-Speed Bullet Train</option>
                  <option value="vip-gmc">Private Chauffeur VIP GMC Yukon</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeTaifZiyarat}
                  onChange={(e) => setIncludeTaifZiyarat(e.target.checked)}
                  className="accent-secondary w-4 h-4"
                />
                Include Historic Taif Valley + Miqat Qarn al-Manazil
              </label>

              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeBadrZiyarat}
                  onChange={(e) => setIncludeBadrZiyarat(e.target.checked)}
                  className="accent-secondary w-4 h-4"
                />
                Include Battle of Badr &amp; Ohud Excursions
              </label>
            </div>
          </div>

          {/* Flight & Seat Selection */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline-sm text-lg font-bold text-slate-900 flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary">flight_takeoff</span>
                4. Airline Ticket &amp; Exact Seat Selection
              </h2>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeFlight}
                  onChange={(e) => setIncludeFlight(e.target.checked)}
                  className="accent-secondary w-4 h-4"
                />
                Include Return Ticket
              </label>
            </div>

            {includeFlight && (
              <>
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                  <div className="flex-1">
                    <label htmlFor="builder-flight" className="text-xs font-semibold text-slate-600 block mb-1">
                      Select Airline &amp; Group PNR Route
                    </label>
                    <select
                      id="builder-flight"
                      value={selectedFlightId}
                      onChange={(e) => {
                        setSelectedFlightId(e.target.value);
                        setSelectedSeats([]);
                      }}
                      className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm text-slate-900"
                    >
                      {availableFlights.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.airline} {f.flightNo} ({f.fromCode} → {f.toCode}) — {formatPkr(f.startingFarePkr)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSeatPicker((s) => !s)}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    {showSeatPicker ? 'Hide Cabin Seat Map' : 'Choose Exact Seats'}
                  </button>
                </div>

                {showSeatPicker && (
                  <SeatMapSelector
                    compact
                    flight={activeFlight}
                    passengersCount={travelers}
                    selectedSeats={selectedSeats}
                    onChangeSeats={setSelectedSeats}
                  />
                )}
              </>
            )}
          </div>
        </div>

        {/* Right: Live Price Summary + Thermal Voucher + Save Booking */}
        <div className="lg:col-span-5 flex flex-col gap-6 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-secondary">
                Instant Custom Estimate
              </span>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {pricing.totalDays} Days / {makkahNights + madinahNights} Nights
              </span>
            </div>

            <div className="flex items-baseline justify-between border-b border-slate-200 pb-3">
              <div>
                <div
                  data-testid="custom-builder-total"
                  className="font-headline-lg text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums"
                >
                  {formatPkr(pricing.totalPkr)}
                </div>
                <div className="text-xs text-slate-600 tabular-nums mt-0.5">
                  {formatPkr(pricing.perPersonPkr)} per person × {travelers} pilgrim(s)
                  {seatSurcharge > 0 ? ` + ${formatPkr(seatSurcharge)} seat upgrade` : ''}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs text-slate-700">
              <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                <span className="text-slate-500 block">Saudi eVisa &amp; Insurance</span>
                <strong className="tabular-nums">{formatPkr(pricing.visaAndGroundPkr)} / pax</strong>
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                <span className="text-slate-500 block">Meals &amp; Ziyarat</span>
                <strong className="tabular-nums">
                  {formatPkr(pricing.mealsTotalPerPerson + pricing.ziyaratPerPerson)} / pax
                </strong>
              </div>
            </div>

            {submittedRef ? (
              <div role="status" className="flex flex-col gap-3">
                <div className="p-4 rounded-xl bg-secondary text-white">
                  <div className="font-bold text-base">Custom Umrah Logged ({submittedRef})</div>
                  <p className="text-xs text-emerald-100 mt-1">
                    Save Reference <strong>{submittedRef}</strong> and PIN{' '}
                    <strong>{submittedPin}</strong> to track PNR &amp; eVisa milestones live.
                  </p>
                </div>
                <ReceiptPrinter
                  compact
                  title={`Custom ${pricing.totalDays}D Umrah`}
                  subtitle={`${makkahNights}N Makkah + ${madinahNights}N Madinah`}
                  referenceCode={submittedRef}
                  customerName={fullName || 'Pilgrim Guest'}
                  items={[
                    { label: 'Hotel Tier', value: hotelTier },
                    { label: 'Occupancy', value: `${sharing.toUpperCase()} (${travelers} Pax)` },
                    { label: 'Meals', value: mealLabelMap[mealPlan] },
                    { label: 'Transport', value: transportLabelMap[transportType] },
                    {
                      label: 'Flight / Seats',
                      value: includeFlight
                        ? `${activeFlight.flightNo} (${selectedSeats.join(', ') || 'Group'})`
                        : 'Land Only',
                    },
                    { label: 'Payment', value: formatPaymentMethodLabel(paymentMethod) },
                  ]}
                  totalLabel={`TOTAL (${travelers} PAX)`}
                  totalAmount={formatPkr(pricing.totalPkr)}
                  footerNote={`Tracker PIN: ${submittedPin} · Chal Madina GL-4678`}
                  printTriggerKey={submittedRef}
                />
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-2.5" noValidate>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Lead Pilgrim Full Name"
                  className="w-full bg-white border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm"
                />
                {errors.fullName && <span className="text-xs text-red-600">{errors.fullName}</span>}

                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="WhatsApp / Mobile (e.g., 0312-2123279)"
                  className="w-full bg-white border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm"
                />
                {errors.phone && <span className="text-xs text-red-600">{errors.phone}</span>}

                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address for Quotation & eVisa Alerts"
                  className="w-full bg-white border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm"
                />
                {errors.email && <span className="text-xs text-red-600">{errors.email}</span>}

                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Special requests (wheelchair, interconnecting rooms, infant)"
                  className="w-full bg-white border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                />

                <OnlinePaymentSelector
                  totalAmountPkr={pricing.totalPkr}
                  method={paymentMethod}
                  transactionRef={paymentRef}
                  onChangeMethod={(m) => {
                    setPaymentMethod(m);
                    setPaymentError(null);
                  }}
                  onChangeTransactionRef={(r) => {
                    setPaymentRef(r);
                    setPaymentError(null);
                  }}
                  error={paymentError || undefined}
                />

                <motion.button
                  type="submit"
                  disabled={submitting}
                  whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                  className="btn-shimmer w-full py-3 rounded-xl bg-secondary hover:bg-on-secondary-fixed-variant text-white text-sm font-semibold cursor-pointer disabled:opacity-70"
                >
                  {submitting ? 'Processing Custom Itinerary...' : 'Lock Custom Package & Get Receipt'}
                </motion.button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
