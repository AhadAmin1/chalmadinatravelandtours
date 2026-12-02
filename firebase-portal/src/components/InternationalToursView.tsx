import { useState, type FormEvent } from 'react';
import {
  INTERNATIONAL_TOURS,
  OFFICE_INFO,
  type InternationalTour,
} from '../data/pilgrimageData';
import { createBookingAndTracker } from '../services/firestoreService';
import {
  extractVerificationPin,
  formatPkr,
  generateBookingReference,
  validateInquiryForm,
} from '../utils/pilgrimageLogic';
import type { SavedInquiryRecord } from './Modals';
import { SafeImage } from './SafeImage';
import { ReceiptPrinter } from './ui/receipt-printer';
import { ShaderCard } from './ui/shader-card';

interface InternationalToursViewProps {
  initialDestination?: string;
  onSaveInquiry: (record: SavedInquiryRecord) => void;
}

export function InternationalToursView({
  initialDestination = 'ALL',
  onSaveInquiry,
}: InternationalToursViewProps) {
  const [selectedDestination, setSelectedDestination] = useState<string>(initialDestination);
  const [activeTourModal, setActiveTourModal] = useState<InternationalTour | null>(null);

  // Booking form state inside modal
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [travelers, setTravelers] = useState(2);
  const [departureDate, setDepartureDate] = useState('2026-12-15');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [bookingRef, setBookingRef] = useState<string | null>(null);
  const [bookingPin, setBookingPin] = useState<string>('3279');
  const [submitting, setSubmitting] = useState(false);

  const filteredTours =
    selectedDestination === 'ALL'
      ? INTERNATIONAL_TOURS
      : INTERNATIONAL_TOURS.filter((t) => t.destination.toLowerCase() === selectedDestination.toLowerCase());

  const handleBookingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeTourModal) return;

    const check = validateInquiryForm({
      fullName,
      phone,
      email,
      category: activeTourModal.title,
      departureHub: 'KHI',
      departureDate,
      travelers,
    });

    if (!check.valid) {
      setErrors(check.errors as Record<string, string>);
      return;
    }

    setErrors({});
    setSubmitting(true);
    const ref = generateBookingReference('CUS');
    const pin = extractVerificationPin(phone);
    const totalPkr = activeTourModal.basePricePkr * travelers;

    try {
      await createBookingAndTracker({
        booking: {
          id: ref,
          referenceCode: ref,
          verificationPin: pin,
          serviceType: 'custom-package',
          title: `${activeTourModal.title} (${activeTourModal.destination})`,
          customerName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          departureDate,
          travelers,
          totalAmountPkr: totalPkr,
          selectedSeatsSummary: 'Group Flight Allocation',
          pnrCode: 'Pending Airline PNR',
          evisaNumber: 'Visa Support Queued',
          notes: `${activeTourModal.hotelTitle} | ${activeTourModal.flightLine}`,
        },
        airline: activeTourModal.flightLine,
      });

      void fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toEmail: email.trim(),
          subject: `Chal Madina Holiday Tour Booking ${ref}`,
          messageText: `Assalamu Alaikum ${fullName.trim()},\n\nYour holiday tour reservation ${ref} for ${activeTourModal.title} (${travelers} Pax) has been logged.\nDeparture: ${departureDate}\nTotal Estimate: ${formatPkr(totalPkr)}\nTracker PIN: ${pin}\n\nOur Ayesha Manzil Karachi travel desk will contact you shortly.`,
        }),
      }).catch(() => {});

      onSaveInquiry({
        id: ref,
        type: `Holiday (${activeTourModal.destination})`,
        title: activeTourModal.title,
        customerName: fullName.trim(),
        phone: phone.trim(),
        date: departureDate,
        travelers,
      });

      setBookingPin(pin);
      setBookingRef(ref);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col w-full bg-white text-slate-900">
      {/* Hero Header */}
      <section className="w-full bg-slate-50 border-b border-slate-200 py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-gutter flex flex-col gap-4">
          <span className="text-xs font-[Arial] font-bold not-italic text-left text-[#1e6600] uppercase tracking-widest">
            Chal Madina Holidays · Dubai, Thailand, Singapore, Turkey &amp; Baku
          </span>
          <h1 className="font-display-lg text-3xl sm:text-5xl text-slate-900 font-extrabold max-w-4xl tracking-tight text-balance">
            International Holiday Tours &amp; Family Packages
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
            Discover breathtaking global destinations with all-inclusive flights, 4-star hotels, guided
            excursions, and hassle-free visa processing from Karachi, Lahore, and Islamabad.
          </p>
          <p className="text-xs sm:text-sm text-secondary font-semibold pt-1">
            Top Destinations: Dubai &amp; Abu Dhabi · Bangkok &amp; Pattaya · Singapore &amp;
            Malaysia · Istanbul &amp; Cappadocia · Baku
          </p>
        </div>
      </section>

      {/* Destination Filters */}
      <section className="max-w-7xl mx-auto px-gutter w-full pt-8">
        <div className="flex flex-wrap items-center gap-2 pb-6 border-b border-slate-100">
          {(
            [
              'ALL',
              'Dubai',
              'Thailand',
              'Singapore',
              'Turkey',
              'Baku',
              'Phuket',
            ] as const
          ).map((dest) => (
            <button
              key={dest}
              type="button"
              onClick={() => setSelectedDestination(dest)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                selectedDestination === dest
                  ? 'bg-secondary text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {dest === 'ALL' ? 'All International Tours' : dest}
            </button>
          ))}
        </div>
      </section>

      {/* Tours Grid */}
      <section className="max-w-7xl mx-auto px-gutter w-full py-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredTours.map((tour) => (
            <ShaderCard
              key={tour.id}
              variant="light"
              className="h-full shadow-xs hover:shadow-md transition-shadow"
              innerClassName="flex flex-col justify-between h-full p-6 gap-5"
              intensity={0.8}
            >
              <div className="flex flex-col gap-4">
                <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-slate-100">
                  <SafeImage src={tour.imageUrl} alt={tour.imageAlt} className="w-full h-full object-cover" />
                  <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-sm text-white px-3 py-1 rounded-full text-xs font-bold">
                    {tour.destination}
                  </div>
                  {tour.featured && (
                    <div className="absolute top-3 right-3 bg-secondary text-on-secondary px-3 py-1 rounded-full text-xs font-bold">
                      Bestseller
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>{tour.durationLabel}</span>
                    <span className="flex items-center gap-1 text-amber-600">
                      <span className="material-symbols-outlined text-[15px]">star</span>
                      {tour.rating}
                    </span>
                  </div>
                  <h3 className="font-headline-sm text-lg font-bold text-slate-900">{tour.title}</h3>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{tour.summary}</p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-700 flex flex-col gap-1">
                  <div>
                    <strong>Hotel:</strong> {tour.hotelTitle}
                  </div>
                  <div>
                    <strong>Flights:</strong> {tour.flightLine}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] text-slate-500 block">Starting From</span>
                  <span className="font-headline-sm text-lg font-extrabold text-secondary tabular-nums">
                    {formatPkr(tour.basePricePkr)}
                  </span>
                  <span className="text-[10px] text-slate-500"> / person</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTourModal(tour);
                    setBookingRef(null);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-secondary hover:bg-on-secondary-fixed-variant text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  View &amp; Book
                </button>
              </div>
            </ShaderCard>
          ))}
        </div>
      </section>

      {/* Tour Detail & Booking Modal */}
      {activeTourModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-modal-title"
        >
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="relative h-64 w-full">
              <SafeImage
                src={activeTourModal.imageUrl}
                alt={activeTourModal.imageAlt}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent" />
              <button
                type="button"
                onClick={() => setActiveTourModal(null)}
                aria-label="Close tour details"
                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white text-slate-900 flex items-center justify-center shadow-lg hover:bg-slate-100 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
              <div className="absolute bottom-4 left-6 right-6 text-white">
                <span className="text-xs font-bold uppercase tracking-wider text-secondary-fixed">
                  {activeTourModal.destination} · {activeTourModal.durationLabel}
                </span>
                <h2 id="tour-modal-title" className="font-headline-md text-2xl sm:text-3xl font-bold mt-1">
                  {activeTourModal.title}
                </h2>
              </div>
            </div>

            <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Details */}
              <div className="lg:col-span-7 flex flex-col gap-6">
                <div>
                  <h3 className="font-title-lg text-slate-900 font-bold mb-2">Package Inclusions</h3>
                  <ul className="flex flex-col gap-2">
                    {activeTourModal.inclusions.map((inc) => (
                      <li key={inc} className="flex items-start gap-2 text-sm text-slate-600">
                        <span className="material-symbols-outlined text-secondary text-[18px] shrink-0 mt-0.5">
                          check_circle
                        </span>
                        <span>{inc}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="font-title-lg text-slate-900 font-bold mb-2">Day-by-Day Itinerary</h3>
                  <div className="flex flex-col gap-3">
                    {activeTourModal.itinerary.map((step) => (
                      <div key={step.day} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-xs font-bold text-secondary">{step.day}</span>
                        <h4 className="text-sm font-bold text-slate-900">{step.title}</h4>
                        <p className="text-xs text-slate-600 mt-0.5">{step.details}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Booking Form */}
              <div className="lg:col-span-5 bg-slate-50 rounded-2xl p-6 border border-slate-200 flex flex-col gap-5 h-fit">
                <h3 className="font-title-lg text-slate-900 font-bold">Lock Tour Reservation</h3>

                <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-500 block">Rate / Person</span>
                    <strong className="text-lg text-secondary font-extrabold tabular-nums">
                      {formatPkr(activeTourModal.basePricePkr)}
                    </strong>
                  </div>
                  <span className="text-xs text-slate-500 font-semibold">{activeTourModal.durationLabel}</span>
                </div>

                {bookingRef ? (
                  <div role="status" className="flex flex-col gap-3">
                    <div className="p-3.5 rounded-xl bg-secondary text-white">
                      <div className="font-bold text-sm">Tour Booking Logged ({bookingRef})</div>
                      <p className="text-xs text-emerald-100 mt-1">
                        Save Reference <strong>{bookingRef}</strong> and PIN <strong>{bookingPin}</strong> to
                        track status.
                      </p>
                    </div>
                    <ReceiptPrinter
                      compact
                      title={activeTourModal.title}
                      subtitle={`${activeTourModal.destination} · ${activeTourModal.durationLabel}`}
                      referenceCode={bookingRef}
                      customerName={fullName || 'Travel Guest'}
                      items={[
                        { label: 'Hotel', value: activeTourModal.hotelTitle },
                        { label: 'Flights', value: activeTourModal.flightLine },
                        { label: 'Travelers', value: `${travelers} Pax` },
                        { label: 'Departure', value: departureDate },
                      ]}
                      totalLabel={`TOTAL (${travelers} PAX)`}
                      totalAmount={formatPkr(activeTourModal.basePricePkr * travelers)}
                      footerNote={`Tracker PIN: ${bookingPin} · Chal Madina GL-4678`}
                      printTriggerKey={bookingRef}
                    />
                  </div>
                ) : (
                  <form onSubmit={handleBookingSubmit} className="flex flex-col gap-3" noValidate>
                    <div>
                      <label htmlFor="tour-fullname" className="text-xs font-semibold text-slate-600 block mb-1">
                        Lead Passenger Full Name
                      </label>
                      <input
                        id="tour-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Muhammad Ali"
                        className="w-full bg-white border border-slate-200 px-3 py-2.5 rounded-xl text-sm"
                      />
                      {errors.fullName && <span className="text-xs text-red-600">{errors.fullName}</span>}
                    </div>

                    <div>
                      <label htmlFor="tour-phone" className="text-xs font-semibold text-slate-600 block mb-1">
                        WhatsApp / Mobile Number
                      </label>
                      <input
                        id="tour-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0312-2123279"
                        className="w-full bg-white border border-slate-200 px-3 py-2.5 rounded-xl text-sm"
                      />
                      {errors.phone && <span className="text-xs text-red-600">{errors.phone}</span>}
                    </div>

                    <div>
                      <label htmlFor="tour-email" className="text-xs font-semibold text-slate-600 block mb-1">
                        Email Address
                      </label>
                      <input
                        id="tour-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="traveler@example.com"
                        className="w-full bg-white border border-slate-200 px-3 py-2.5 rounded-xl text-sm"
                      />
                      {errors.email && <span className="text-xs text-red-600">{errors.email}</span>}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="tour-date" className="text-xs font-semibold text-slate-600 block mb-1">
                          Departure Date
                        </label>
                        <input
                          id="tour-date"
                          type="date"
                          value={departureDate}
                          onChange={(e) => setDepartureDate(e.target.value)}
                          className="w-full bg-white border border-slate-200 px-3 py-2.5 rounded-xl text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="tour-pax" className="text-xs font-semibold text-slate-600 block mb-1">
                          Travelers
                        </label>
                        <input
                          id="tour-pax"
                          type="number"
                          min={1}
                          max={20}
                          value={travelers}
                          onChange={(e) => setTravelers(Number(e.target.value) || 1)}
                          className="w-full bg-white border border-slate-200 px-3 py-2.5 rounded-xl text-xs tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between text-sm mt-1">
                      <span>Total ({travelers} pax)</span>
                      <strong className="text-secondary font-bold tabular-nums">
                        {formatPkr(activeTourModal.basePricePkr * travelers)}
                      </strong>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn-shimmer w-full py-3 rounded-xl bg-secondary hover:bg-on-secondary-fixed-variant text-white text-sm font-semibold cursor-pointer disabled:opacity-70 mt-1"
                    >
                      {submitting ? 'Logging Reservation...' : 'Lock Tour & Get Receipt'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
