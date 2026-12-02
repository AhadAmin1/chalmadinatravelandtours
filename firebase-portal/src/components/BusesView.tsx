import { useMemo, useState, type FormEvent } from 'react';
import { OFFICE_INFO } from '../data/pilgrimageData';
import { BUS_SCHEDULES, type BusSchedule } from '../data/sastaticketData';
import { createBookingAndTracker } from '../services/firestoreService';
import {
  applyPromoCode,
  extractVerificationPin,
  filterBuses,
  formatPkr,
  generateBookingReference,
  validateInquiryForm,
} from '../utils/pilgrimageLogic';
import type { SavedInquiryRecord } from './Modals';

interface BusesViewProps {
  initialFromCity?: string;
  initialToCity?: string;
  onSaveInquiry: (record: SavedInquiryRecord) => void;
}

const BUS_CITIES = ['ALL', 'Karachi', 'Lahore', 'Islamabad', 'Multan', 'Faisalabad', 'Peshawar'];
const BUS_OPERATORS = [
  'ALL',
  'Daewoo Express',
  'Faisal Movers',
  'Niazi Express',
  'Bilal Travels',
  'Skyways',
];

const BUS_ROWS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const LEFT_COLS = ['A', 'B'];
const RIGHT_COLS = ['C', 'D'];

export function BusesView({
  initialFromCity = 'ALL',
  initialToCity = 'ALL',
  onSaveInquiry,
}: BusesViewProps) {
  const [fromCity, setFromCity] = useState(initialFromCity);
  const [toCity, setToCity] = useState(initialToCity);
  const [operator, setOperator] = useState('ALL');
  const [travelDate, setTravelDate] = useState('2026-12-23');
  const [seatsByBus, setSeatsByBus] = useState<Record<string, string[]>>({});
  const [openBusId, setOpenBusId] = useState<string | null>(BUS_SCHEDULES[0]?.id || null);

  // Booking drawer
  const [bookingBus, setBookingBus] = useState<BusSchedule | null>(null);
  const [passengerName, setPassengerName] = useState('');
  const [passengerPhone, setPassengerPhone] = useState('');
  const [passengerEmail, setPassengerEmail] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<ReturnType<typeof applyPromoCode> | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [ticketRef, setTicketRef] = useState<string | null>(null);

  const filtered = useMemo(
    () => filterBuses(BUS_SCHEDULES, { fromCity, toCity, operator }),
    [fromCity, toCity, operator]
  );

  const toggleBusSeat = (bus: BusSchedule, seatCode: string) => {
    if (bus.occupiedSeats.includes(seatCode)) return;
    setSeatsByBus((prev) => {
      const current = prev[bus.id] || [];
      if (current.includes(seatCode)) {
        return { ...prev, [bus.id]: current.filter((s) => s !== seatCode) };
      }
      if (current.length >= 6) return prev;
      return { ...prev, [bus.id]: [...current, seatCode] };
    });
  };

  const selectedSeatsCount = bookingBus ? Math.max(1, (seatsByBus[bookingBus.id] || []).length) : 1;
  const subtotalPkr = bookingBus ? bookingBus.farePkr * selectedSeatsCount : 0;
  const discountPkr = promoFeedback?.valid ? promoFeedback.discountPkr : 0;
  const finalTotalPkr = Math.max(0, subtotalPkr - discountPkr);

  const handleBookBus = async (e: FormEvent) => {
    e.preventDefault();
    if (!bookingBus || submitting) return;
    const validation = validateInquiryForm({
      fullName: passengerName,
      phone: passengerPhone,
      email: passengerEmail,
      category: 'buses',
      departureHub: bookingBus.fromCity,
      departureDate: travelDate,
      travelers: selectedSeatsCount,
    });
    if (!validation.valid) {
      setFormErrors(validation.errors as Record<string, string>);
      return;
    }

    setFormErrors({});
    setSubmitting(true);
    const ref = generateBookingReference('FLT').replace('CM-FLT-', 'CM-BUS-');
    const pin = extractVerificationPin(passengerPhone);
    const pickedSeats = seatsByBus[bookingBus.id] || [];
    try {
      await createBookingAndTracker({
        booking: {
          id: ref,
          referenceCode: ref,
          verificationPin: pin,
          serviceType: 'flight-ticket',
          title: `${bookingBus.operator} (${bookingBus.fromCity} → ${bookingBus.toCity})`,
          customerName: passengerName.trim(),
          phone: passengerPhone.trim(),
          email: passengerEmail.trim(),
          departureDate: travelDate,
          travelers: selectedSeatsCount,
          totalAmountPkr: finalTotalPkr,
          selectedSeatsSummary: pickedSeats.length ? pickedSeats.join(', ') : 'Auto-Assigned',
          pnrCode: 'Bus E-Ticket Hold',
          evisaNumber: 'Intercity Coach',
          paymentMethod: 'office_cash',
          paidAmountPkr: 0,
          notes: promoFeedback?.valid ? `Promo ${promoFeedback.deal?.code} applied` : undefined,
        },
        airline: bookingBus.operator,
      }).catch(() => {});

      onSaveInquiry({
        id: ref,
        type: 'Bus Ticket',
        title: `${bookingBus.operator} · ${bookingBus.fromCity} → ${bookingBus.toCity}`,
        customerName: passengerName.trim(),
        phone: passengerPhone.trim(),
        date: travelDate,
        travelers: selectedSeatsCount,
      });
      setTicketRef(ref);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col w-full bg-white text-slate-900">
      <section className="w-full bg-slate-50 border-b border-slate-200 py-12 lg:py-14">
        <div className="max-w-7xl mx-auto px-gutter flex flex-col gap-3">
          <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
            Pakistan Intercity E-Ticketing · Daewoo, Faisal Movers, Niazi, Bilal &amp; Skyways
          </span>
          <h1 className="font-display-lg text-3xl sm:text-5xl text-slate-900 font-extrabold max-w-4xl tracking-tight text-balance">
            Intercity Bus Tickets &amp; Live Seat Selection
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
            Compare schedules, pick your exact executive recliner or sleeper seat, apply promo code{' '}
            <strong className="text-secondary">BUS10</strong> for 10% off, and lock your digital bus
            e-ticket in PKR.
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="max-w-7xl mx-auto px-gutter w-full pt-8">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div>
            <label htmlFor="bus-from" className="text-xs font-semibold text-slate-600 block mb-1">
              From City
            </label>
            <select
              id="bus-from"
              value={fromCity}
              onChange={(e) => setFromCity(e.target.value)}
              className="w-full h-11 bg-slate-50 border border-slate-200 px-3 rounded-xl text-sm"
            >
              {BUS_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'ALL' ? 'All Departure Cities' : c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="bus-to" className="text-xs font-semibold text-slate-600 block mb-1">
              To City
            </label>
            <select
              id="bus-to"
              value={toCity}
              onChange={(e) => setToCity(e.target.value)}
              className="w-full h-11 bg-slate-50 border border-slate-200 px-3 rounded-xl text-sm"
            >
              {BUS_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'ALL' ? 'All Destination Cities' : c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="bus-op" className="text-xs font-semibold text-slate-600 block mb-1">
              Bus Operator
            </label>
            <select
              id="bus-op"
              value={operator}
              onChange={(e) => setOperator(e.target.value)}
              className="w-full h-11 bg-slate-50 border border-slate-200 px-3 rounded-xl text-sm"
            >
              {BUS_OPERATORS.map((op) => (
                <option key={op} value={op}>
                  {op === 'ALL' ? 'All Operators' : op}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="bus-date" className="text-xs font-semibold text-slate-600 block mb-1">
              Travel Date
            </label>
            <input
              id="bus-date"
              type="date"
              value={travelDate}
              onChange={(e) => setTravelDate(e.target.value)}
              className="w-full h-11 bg-slate-50 border border-slate-200 px-3 rounded-xl text-xs tabular-nums"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setFromCity('ALL');
              setToCity('ALL');
              setOperator('ALL');
            }}
            className="h-11 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            Reset Filters ({filtered.length})
          </button>
        </div>
      </section>

      {/* Bus List */}
      <section className="max-w-7xl mx-auto px-gutter w-full py-10 flex flex-col gap-5">
        {filtered.map((bus) => {
          const picked = seatsByBus[bus.id] || [];
          const isSeatOpen = openBusId === bus.id;
          return (
            <div
              key={bus.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col gap-4"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                <div className="lg:col-span-3 flex flex-col gap-1">
                  <span className="text-xs font-bold uppercase text-secondary">{bus.operator}</span>
                  <h2 className="text-lg font-extrabold text-[#142454]">{bus.busClass}</h2>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {bus.amenities.slice(0, 3).map((a) => (
                      <span
                        key={a}
                        className="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-medium text-slate-600"
                      >
                        {a}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-slate-50 rounded-xl p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-base font-extrabold text-slate-900">{bus.fromCity}</div>
                    <div className="text-xs font-semibold text-secondary tabular-nums">
                      {bus.departureTime}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{bus.fromTerminal}</div>
                  </div>
                  <div className="text-center shrink-0">
                    <span className="material-symbols-outlined text-secondary">directions_bus</span>
                    <div className="text-[11px] font-bold text-slate-600 tabular-nums">
                      {bus.duration}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-base font-extrabold text-slate-900">{bus.toCity}</div>
                    <div className="text-xs font-semibold text-secondary tabular-nums">
                      {bus.arrivalTime}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{bus.toTerminal}</div>
                  </div>
                </div>

                <div className="lg:col-span-2 text-sm">
                  <span className="text-xs text-slate-500 block">Per Seat Fare</span>
                  <strong className="text-xl font-extrabold text-secondary tabular-nums">
                    {formatPkr(bus.farePkr)}
                  </strong>
                  <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {bus.availableSeats} seats left
                    {picked.length > 0 ? ` · Picked: ${picked.join(', ')}` : ''}
                  </div>
                </div>

                <div className="lg:col-span-2 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setOpenBusId(isSeatOpen ? null : bus.id)}
                    className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold cursor-pointer"
                  >
                    {isSeatOpen ? 'Hide Seats' : 'Choose Bus Seats'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBookingBus(bus);
                      setTicketRef(null);
                      setPromoFeedback(null);
                      setFormErrors({});
                    }}
                    className="py-2.5 px-3 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Book E-Ticket
                  </button>
                </div>
              </div>

              {isSeatOpen && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#142454]">
                      Select up to 6 seats ({picked.length} selected)
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-3 h-3 rounded bg-white border border-slate-300 inline-block" />{' '}
                        Available
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-3 h-3 rounded bg-secondary inline-block" /> Selected
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-3 h-3 rounded bg-slate-300 inline-block" /> Booked
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-5 gap-2">
                    {BUS_ROWS.map((row) => (
                      <div
                        key={row}
                        className="flex items-center justify-between gap-1.5 bg-white border border-slate-200 rounded-lg p-2"
                      >
                        <div className="flex gap-1">
                          {LEFT_COLS.map((col) => {
                            const code = `${row}${col}`;
                            const occ = bus.occupiedSeats.includes(code);
                            const sel = picked.includes(code);
                            return (
                              <button
                                key={code}
                                type="button"
                                disabled={occ}
                                onClick={() => toggleBusSeat(bus, code)}
                                className={`w-8 h-8 rounded text-[11px] font-bold transition-colors ${
                                  occ
                                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                    : sel
                                      ? 'bg-secondary text-white cursor-pointer'
                                      : 'bg-slate-50 border border-slate-200 hover:border-secondary text-slate-800 cursor-pointer'
                                }`}
                              >
                                {code}
                              </button>
                            );
                          })}
                        </div>
                        <span className="text-[10px] text-slate-400 font-semibold">R{row}</span>
                        <div className="flex gap-1">
                          {RIGHT_COLS.map((col) => {
                            const code = `${row}${col}`;
                            const occ = bus.occupiedSeats.includes(code);
                            const sel = picked.includes(code);
                            return (
                              <button
                                key={code}
                                type="button"
                                disabled={occ}
                                onClick={() => toggleBusSeat(bus, code)}
                                className={`w-8 h-8 rounded text-[11px] font-bold transition-colors ${
                                  occ
                                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                    : sel
                                      ? 'bg-secondary text-white cursor-pointer'
                                      : 'bg-slate-50 border border-slate-200 hover:border-secondary text-slate-800 cursor-pointer'
                                }`}
                              >
                                {code}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Bus E-Ticket Modal */}
      {bookingBus && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Book Bus E-Ticket"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-bold uppercase text-secondary">
                  {bookingBus.operator} · {bookingBus.busClass}
                </span>
                <h3 className="text-lg font-extrabold text-[#142454]">
                  {bookingBus.fromCity} → {bookingBus.toCity} ({selectedSeatsCount} Seat
                  {selectedSeatsCount > 1 ? 's' : ''})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBookingBus(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {ticketRef ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-5 flex flex-col gap-3 text-sm">
                <div className="font-bold text-secondary text-base">
                  Bus Seat Hold Confirmed — {ticketRef}
                </div>
                <p className="text-slate-700">
                  Total Fare: <strong className="tabular-nums">{formatPkr(finalTotalPkr)}</strong>.
                  Seats: {(seatsByBus[bookingBus.id] || ['Auto-Assigned']).join(', ')}.
                </p>
                <a
                  href={`${OFFICE_INFO.whatsappHref}?text=${encodeURIComponent(
                    `Salam Chal Madina, please issue Bus E-Ticket ${ticketRef} (${bookingBus.operator}: ${bookingBus.fromCity} to ${bookingBus.toCity} on ${travelDate}, Total ${formatPkr(finalTotalPkr)}).`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-4 rounded-xl bg-secondary text-white font-bold text-center text-xs"
                >
                  Receive E-Ticket on WhatsApp
                </a>
              </div>
            ) : (
              <form onSubmit={handleBookBus} className="flex flex-col gap-3" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      Passenger Name
                    </label>
                    <input
                      type="text"
                      value={passengerName}
                      onChange={(e) => setPassengerName(e.target.value)}
                      placeholder="Bilal Ahmed"
                      className="w-full h-10 bg-slate-50 border border-slate-200 px-3 rounded-lg text-sm"
                    />
                    {formErrors.fullName && (
                      <span className="text-xs text-red-600">{formErrors.fullName}</span>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      Mobile / WhatsApp
                    </label>
                    <input
                      type="tel"
                      value={passengerPhone}
                      onChange={(e) => setPassengerPhone(e.target.value)}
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
                    Email for E-Ticket
                  </label>
                  <input
                    type="email"
                    value={passengerEmail}
                    onChange={(e) => setPassengerEmail(e.target.value)}
                    placeholder="traveler@example.com"
                    className="w-full h-10 bg-slate-50 border border-slate-200 px-3 rounded-lg text-sm"
                  />
                  {formErrors.email && (
                    <span className="text-xs text-red-600">{formErrors.email}</span>
                  )}
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Promo Code (Try: BUS10 or MEEZAN5)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                      placeholder="BUS10"
                      className="flex-1 h-9 bg-white border border-slate-200 px-3 rounded-lg text-xs font-bold uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => setPromoFeedback(applyPromoCode(promoCode, subtotalPkr, 'buses'))}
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
                  <span className="font-semibold text-slate-700">Total E-Ticket Fare</span>
                  <strong className="text-lg font-extrabold text-secondary tabular-nums">
                    {formatPkr(finalTotalPkr)}
                  </strong>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer disabled:opacity-70"
                >
                  {submitting ? 'Booking Seat...' : 'Confirm Bus Seat Hold'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
