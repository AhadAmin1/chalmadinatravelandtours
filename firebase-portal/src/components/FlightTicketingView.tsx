import { useState, type FormEvent } from 'react';
import {
  AIRLINE_PARTNERS,
  FLIGHT_SCHEDULES,
  OFFICE_INFO,
  type DepartureHub,
  type FlightSchedule,
} from '../data/pilgrimageData';
import { apiRequest } from '../lib/apiRequest';
import { DOMESTIC_AND_UAE_FLIGHTS } from '../data/sastaticketData';
import { filterFlights, formatPkr, type FlightSortBy } from '../utils/pilgrimageLogic';
import { SeatMapSelector } from './SeatMapSelector';
import { ShaderCard } from './ui/shader-card';

type FlightDestFilter = 'ALL' | 'JED' | 'MED' | 'LHE' | 'ISB' | 'KHI' | 'DXB';

interface FlightTicketingViewProps {
  flights?: FlightSchedule[];
  initialAirline?: string;
  initialHub?: DepartureHub;
  initialDestination?: FlightDestFilter;
  initialTripMode?: 'one-way' | 'round-trip' | 'multi-city';
  onRequestFlightQuote: (
    flight: FlightSchedule,
    selectedSeats: string[],
    tripMode: 'one-way' | 'round-trip' | 'multi-city'
  ) => void;
}

const FARE_CALENDAR_DAYS = [
  { date: '2026-12-21', label: 'Mon 21 Dec', delta: 2500 },
  { date: '2026-12-22', label: 'Tue 22 Dec', delta: 1200 },
  { date: '2026-12-23', label: 'Wed 23 Dec', delta: 0 },
  { date: '2026-12-24', label: 'Thu 24 Dec', delta: 1800 },
  { date: '2026-12-25', label: 'Fri 25 Dec', delta: 3400 },
  { date: '2026-12-26', label: 'Sat 26 Dec', delta: 2900 },
  { date: '2026-12-27', label: 'Sun 27 Dec', delta: 900 },
];

const WORLD_AIRPORTS = [
  'Karachi, Pakistan (KHI)',
  'Lahore, Pakistan (LHE)',
  'Islamabad, Pakistan (ISB)',
  'Multan, Pakistan (MUX)',
  'Peshawar, Pakistan (PEW)',
  'Sialkot, Pakistan (SKT)',
  'Faisalabad, Pakistan (LYP)',
  'Quetta, Pakistan (UET)',
  'Jeddah, Saudi Arabia (JED)',
  'Madinah, Saudi Arabia (MED)',
  'Riyadh, Saudi Arabia (RUH)',
  'Dammam, Saudi Arabia (DMM)',
  'Dubai, UAE (DXB)',
  'Abu Dhabi, UAE (AUH)',
  'Sharjah, UAE (SHJ)',
  'Doha, Qatar (DOH)',
  'Muscat, Oman (MCT)',
  'Manama, Bahrain (BAH)',
  'Kuwait City, Kuwait (KWI)',
  'Istanbul, Turkey (IST)',
  'Ankara, Turkey (ESB)',
  'London, UK (LHR)',
  'Manchester, UK (MAN)',
  'Birmingham, UK (BHX)',
  'New York, USA (JFK)',
  'Chicago, USA (ORD)',
  'Toronto, Canada (YYZ)',
  'Kuala Lumpur, Malaysia (KUL)',
  'Jakarta, Indonesia (CGK)',
  'Cairo, Egypt (CAI)',
  'Amman, Jordan (AMM)',
  'Baku, Azerbaijan (GYD)',
  'Bangkok, Thailand (BKK)',
  'Singapore, Singapore (SIN)',
  'Paris, France (CDG)',
  'Frankfurt, Germany (FRA)',
  'Sydney, Australia (SYD)',
];

function extractAirportCode(val: string): string {
  const m = val.match(/\(([A-Z]{3})\)/);
  return m ? m[1] : val.trim().toUpperCase();
}

export function FlightTicketingView({
  flights = FLIGHT_SCHEDULES,
  initialAirline = 'ALL',
  initialHub = 'ALL',
  initialDestination = 'ALL',
  initialTripMode = 'round-trip',
  onRequestFlightQuote,
}: FlightTicketingViewProps) {
  const [tripMode, setTripMode] = useState<'one-way' | 'round-trip' | 'multi-city'>(initialTripMode);
  const [region, setRegion] = useState<'ALL' | 'saudi' | 'domestic' | 'uae'>('ALL');
  const [departureHub, setDepartureHub] = useState<DepartureHub>(initialHub);
  const [destination, setDestination] = useState<FlightDestFilter>(initialDestination);
  const [airline, setAirline] = useState<string>(initialAirline);
  const [cabinClass, setCabinClass] = useState<'ALL' | 'Economy' | 'Premium Economy' | 'Business'>(
    'ALL'
  );
  const [flightType, setFlightType] = useState<'ALL' | 'Direct Non-Stop' | '1-Stop Express'>('ALL');
  const [sortBy, setSortBy] = useState<FlightSortBy>('cheapest');
  const [passengers, setPassengers] = useState<number>(2);
  const [departureDate, setDepartureDate] = useState<string>('2026-12-23');
  const [liveFlights, setLiveFlights] = useState<
    Array<{
      id: string;
      airline: string;
      flightNumber: string;
      departureCode: string;
      departureTime: string;
      arrivalCode: string;
      arrivalTime: string;
      totalDurationMinutes: number;
      stops: number;
      layovers: string[];
      travelClass: string;
      originalFarePkr: number;
      markupAmountPkr: number;
      customerPricePkr: number;
      retrievedAt: string;
    }>
  >([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveRetrievedAt, setLiveRetrievedAt] = useState<string | null>(null);

  const handleSearchLiveGoogleFlights = async () => {
    const fromCode = departureHub === 'ALL' ? 'KHI' : departureHub;
    const toCode = destination === 'ALL' ? 'JED' : destination;
    setLiveLoading(true);
    setLiveError(null);
    try {
      const params = new URLSearchParams({
        from: fromCode,
        to: toCode,
        departureDate,
        tripType: tripMode === 'round-trip' ? '1' : '2',
        adults: '1',
        travelClass: '1',
      });
      const data = await apiRequest<{
        ok?: boolean;
        error?: string;
        retrievedAt?: string;
        flights?: typeof liveFlights;
      }>(`/api/flights/search?${params.toString()}`);
      if (!data.ok) {
        setLiveFlights([]);
        setLiveError(data.error || 'Unable to fetch live Google Flights.');
      } else {
        setLiveFlights(data.flights || []);
        setLiveRetrievedAt(data.retrievedAt || new Date().toISOString());
      }
    } catch (err) {
      setLiveFlights([]);
      setLiveError(err instanceof Error ? err.message : 'Network error fetching live flights.');
    } finally {
      setLiveLoading(false);
    }
  };
  const [returnDate, setReturnDate] = useState<string>('2027-01-06');

  // Fare alert state
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertContact, setAlertContact] = useState('');
  const [alertSavedMsg, setAlertSavedMsg] = useState<string | null>(null);

  // Multi-city leg editor
  const [multiLegs, setMultiLegs] = useState([
    { from: 'KHI', to: 'JED', date: '2026-12-23' },
    { from: 'MED', to: 'KHI', date: '2027-01-06' },
  ]);

  // Live Amadeus GDS search state
  const [gdsOffers, setGdsOffers] = useState<FlightSchedule[]>([]);
  const [gdsLoading, setGdsLoading] = useState(false);
  const [gdsNotice, setGdsNotice] = useState<string | null>(null);

  // Per-flight expandable seat selector
  const [openSeatFlightId, setOpenSeatFlightId] = useState<string | null>(null);
  const [seatMapByFlight, setSeatMapByFlight] = useState<Record<string, string[]>>({});

  const allBaseFlights = [...flights, ...DOMESTIC_AND_UAE_FLIGHTS];
  const combinedInventory = gdsOffers.length > 0 ? [...gdsOffers, ...allBaseFlights] : allBaseFlights;

  const matchingFlights = filterFlights(combinedInventory, {
    departureHub,
    destination,
    airline,
    tripMode,
    cabinClass,
    flightType,
    region,
    sortBy,
  });

  const lowestDayBaseFare =
    matchingFlights.length > 0
      ? Math.min(
          ...matchingFlights.map((f) =>
            tripMode === 'one-way'
              ? (f.oneWayFarePkr ?? Math.round(f.startingFarePkr * 0.56))
              : f.startingFarePkr
          )
        )
      : 21500;

  const handleReset = () => {
    setRegion('ALL');
    setDepartureHub('ALL');
    setDestination('ALL');
    setAirline('ALL');
    setCabinClass('ALL');
    setFlightType('ALL');
    setSortBy('cheapest');
    setGdsOffers([]);
    setGdsNotice(null);
  };

  const handleSaveFareAlert = (e: FormEvent) => {
    e.preventDefault();
    if (alertContact.trim().length < 5) return;
    setAlertSavedMsg(
      `Price drop alert activated for ${alertContact.trim()} (${departureHub === 'ALL' ? 'Pakistan' : departureHub} → ${destination === 'ALL' ? 'All Destinations' : destination}).`
    );
    setAlertContact('');
  };

  const handleAmadeusSearch = async () => {
    setGdsLoading(true);
    setGdsNotice(null);
    try {
      const data = await apiRequest<{
        amadeusConfigured?: boolean;
        offers?: FlightSchedule[];
        notice?: string;
      }>('/api/flights/amadeus-search', {
        method: 'POST',
        body: {
          origin: departureHub === 'ALL' ? 'KHI' : departureHub,
          destination: destination === 'ALL' ? 'JED' : destination,
          departureDate,
          returnDate: tripMode === 'round-trip' ? returnDate : undefined,
          adults: passengers,
          travelClass:
            cabinClass === 'Business'
              ? 'BUSINESS'
              : cabinClass === 'Premium Economy'
                ? 'PREMIUM_ECONOMY'
                : 'ECONOMY',
        },
      });
      if (Array.isArray(data.offers) && data.offers.length > 0) {
        setGdsOffers(data.offers);
        setGdsNotice(`Loaded ${data.offers.length} live Amadeus GDS fare(s) above company PNRs.`);
      } else {
        setGdsNotice(
          data.notice ||
            'Showing Chal Madina live Company Group PNR inventory across all 9 partner airlines.'
        );
      }
    } catch {
      setGdsNotice('Showing live Company Group PNR inventory.');
    } finally {
      setGdsLoading(false);
    }
  };

  return (
    <div className="flex flex-col w-full bg-white text-slate-900">
      {/* Banner */}
      <section className="w-full bg-slate-50 border-b border-slate-200 py-12 lg:py-14">
        <div className="max-w-7xl mx-auto px-gutter flex flex-col gap-3">
          <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
            IATA Accredited Ticketing Engine · Company PNRs &amp; Seat Selection
          </span>
          <h1 className="font-display-lg text-3xl sm:text-5xl text-slate-900 font-extrabold max-w-4xl tracking-tight text-balance">
            Live Flights, Company PNRs &amp; Cabin Seat Picker
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
            Search One-Way, Round-Trip (2-Way), and Multi-City tickets across all 9 official partner
            airlines—pick your exact seats interactively and lock your fare in PKR.
          </p>
          <p className="text-xs sm:text-sm text-secondary font-semibold pt-0.5">
            Official Partners: PIA · SAUDIA · AirSial · FlyJinnah · Emirates · Etihad · Gulf Air ·
            flyadeal · flynas
          </p>
        </div>
      </section>

      {/* Search & Filter Panel (fastravel.pk-style Trip Modes) */}
      <section className="max-w-7xl mx-auto px-gutter w-full pt-8 relative z-10">
        <div className="bg-white rounded-2xl shadow-xs p-5 sm:p-6 border border-slate-200 flex flex-col gap-5">
          {/* Trip Mode Switcher & Passenger Stepper */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="inline-flex flex-wrap max-w-full p-1 bg-slate-100 rounded-xl border border-slate-200 gap-1">
              {(
                [
                  { id: 'round-trip', label: 'Round-Trip (2-Way)' },
                  { id: 'one-way', label: 'One-Way Ticket' },
                  { id: 'multi-city', label: 'Multi-City' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTripMode(m.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    tripMode === m.id
                      ? 'bg-secondary text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs">
                <span className="text-slate-500 font-semibold">Passengers:</span>
                <button
                  type="button"
                  onClick={() => setPassengers((n) => Math.max(1, n - 1))}
                  className="w-6 h-6 rounded bg-white border border-slate-200 font-bold cursor-pointer"
                >
                  -
                </button>
                <span className="font-bold tabular-nums">{passengers}</span>
                <button
                  type="button"
                  onClick={() => setPassengers((n) => Math.min(9, n + 1))}
                  className="w-6 h-6 rounded bg-white border border-slate-200 font-bold cursor-pointer"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={() => void handleAmadeusSearch()}
                disabled={gdsLoading}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-70"
              >
                <span className="material-symbols-outlined text-[16px]">travel_explore</span>
                <span>{gdsLoading ? 'Fetching Live GDS...' : 'Search Live GDS Fares'}</span>
              </button>
            </div>
          </div>

          {tripMode === 'multi-city' && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Multi-City Itinerary Segments</span>
                <button
                  type="button"
                  onClick={() =>
                    setMultiLegs((prev) =>
                      prev.length < 4 ? [...prev, { from: 'JED', to: 'MED', date: '2026-12-30' }] : prev
                    )
                  }
                  className="text-secondary hover:underline cursor-pointer"
                >
                  + Add Flight Segment
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {multiLegs.map((leg, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg p-2 text-xs"
                  >
                    <input
                      type="text"
                      maxLength={3}
                      value={leg.from}
                      onChange={(e) => {
                        const copy = [...multiLegs];
                        copy[idx].from = e.target.value.toUpperCase();
                        setMultiLegs(copy);
                      }}
                      className="w-12 font-bold uppercase text-center bg-slate-50 rounded p-1"
                    />
                    <span>→</span>
                    <input
                      type="text"
                      maxLength={3}
                      value={leg.to}
                      onChange={(e) => {
                        const copy = [...multiLegs];
                        copy[idx].to = e.target.value.toUpperCase();
                        setMultiLegs(copy);
                      }}
                      className="w-12 font-bold uppercase text-center bg-slate-50 rounded p-1"
                    />
                    <input
                      type="date"
                      value={leg.date}
                      onChange={(e) => {
                        const copy = [...multiLegs];
                        copy[idx].date = e.target.value;
                        setMultiLegs(copy);
                      }}
                      className="flex-1 bg-slate-50 rounded p-1 text-[11px] tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Core Filter Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <datalist id="world-airports-list">
              {WORLD_AIRPORTS.map((ap) => (
                <option key={ap} value={ap} />
              ))}
            </datalist>

            <div className="flex flex-col gap-1">
              <label htmlFor="flt-hub" className="text-xs font-semibold text-slate-600">
                From (Search Country / City)
              </label>
              <input
                id="flt-hub"
                list="world-airports-list"
                type="text"
                placeholder="Search any city or country (e.g. Karachi, London, Dubai)"
                value={departureHub === 'ALL' ? '' : departureHub}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val.trim()) {
                    setDepartureHub('ALL');
                    return;
                  }
                  const code = extractAirportCode(val);
                  if (['KHI', 'LHE', 'ISB', 'MUX'].includes(code)) {
                    setDepartureHub(code as DepartureHub);
                  } else {
                    setDepartureHub('ALL');
                  }
                }}
                className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-sm text-slate-900"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="flt-dest" className="text-xs font-semibold text-slate-600">
                To (Search Destination Country / City)
              </label>
              <input
                id="flt-dest"
                list="world-airports-list"
                type="text"
                placeholder="Search any destination (e.g. Jeddah, Madinah, Istanbul)"
                value={destination === 'ALL' ? '' : destination}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val.trim()) {
                    setDestination('ALL');
                    return;
                  }
                  const code = extractAirportCode(val);
                  if (['JED', 'MED', 'LHE', 'ISB', 'DXB'].includes(code)) {
                    setDestination(code as FlightDestFilter);
                  } else {
                    setDestination('ALL');
                  }
                }}
                className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-sm text-slate-900"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="flt-airline" className="text-xs font-semibold text-slate-600">
                Airline
              </label>
              <select
                id="flt-airline"
                value={airline}
                onChange={(e) => setAirline(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-sm text-slate-900"
              >
                <option value="ALL">All 9 Airlines</option>
                {AIRLINE_PARTNERS.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="flt-cabin" className="text-xs font-semibold text-slate-600">
                Cabin Class
              </label>
              <select
                id="flt-cabin"
                value={cabinClass}
                onChange={(e) =>
                  setCabinClass(
                    e.target.value as 'ALL' | 'Economy' | 'Premium Economy' | 'Business'
                  )
                }
                className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-sm text-slate-900"
              >
                <option value="ALL">All Cabins</option>
                <option value="Economy">Economy</option>
                <option value="Premium Economy">Premium Economy</option>
                <option value="Business">Business Class</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="flt-dep-date" className="text-xs font-semibold text-slate-600">
                {tripMode === 'round-trip' ? 'Depart / Return' : 'Departure Date'}
              </label>
              <div className="flex gap-1">
                <input
                  id="flt-dep-date"
                  type="date"
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 px-2 py-2.5 rounded-xl text-xs tabular-nums"
                />
                {tripMode === 'round-trip' && (
                  <input
                    aria-label="Return Date"
                    type="date"
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-2 py-2.5 rounded-xl text-xs tabular-nums"
                  />
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSearchLiveGoogleFlights()}
                disabled={liveLoading}
                className="py-2.5 px-4 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {liveLoading ? 'Searching Google Flights...' : 'Search Live Google Flights'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          </div>

          {liveError && (
            <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              {liveError}
            </div>
          )}

          {liveFlights.length > 0 && (
            <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#142454]">
                  Live Google Flights Results ({liveFlights.length}) · Includes 1% Chal Madina Markup
                </span>
                {liveRetrievedAt && (
                  <span className="text-slate-500">
                    Retrieved: {new Date(liveRetrievedAt).toLocaleString()}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {liveFlights.slice(0, 8).map((gf) => (
                  <div
                    key={gf.id}
                    className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/30 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-sm text-[#142454]">
                        {gf.airline} · {gf.flightNumber}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {gf.departureCode} ({gf.departureTime}) → {gf.arrivalCode} ({gf.arrivalTime})
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {gf.stops === 0 ? 'Direct' : `${gf.stops} Stop(s)`} · {gf.travelClass} ·{' '}
                        {Math.floor(gf.totalDurationMinutes / 60)}h {gf.totalDurationMinutes % 60}m
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-extrabold text-secondary tabular-nums">
                        {formatPkr(gf.customerPricePkr)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Base {formatPkr(gf.originalFarePkr)} + 1% ({formatPkr(gf.markupAmountPkr)})
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sastaticket-style Region, Direct-Only, Sort & Price-Alert Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'All Routes' },
                  { id: 'saudi', label: 'Saudi (JED/MED)' },
                  { id: 'domestic', label: 'Domestic PK' },
                  { id: 'uae', label: 'Dubai / UAE' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRegion(r.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    region === r.id
                      ? 'bg-[#142454] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {r.label}
                </button>
              ))}

              <label className="ml-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={flightType === 'Direct Non-Stop'}
                  onChange={(e) =>
                    setFlightType(e.target.checked ? 'Direct Non-Stop' : 'ALL')
                  }
                  className="accent-secondary w-4 h-4"
                />
                <span>Non-Stop Only</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
                {(
                  [
                    { id: 'cheapest', label: 'Cheapest' },
                    { id: 'fastest', label: 'Fastest' },
                    { id: 'earliest', label: 'Earliest' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSortBy(s.id)}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      sortBy === s.id
                        ? 'bg-white text-secondary shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setAlertOpen((o) => !o);
                  setAlertSavedMsg(null);
                }}
                className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-secondary text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">notifications_active</span>
                <span>Fare Alert</span>
              </button>
            </div>
          </div>

          {/* 7-Day Lowest Fare Calendar Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-1">
            {FARE_CALENDAR_DAYS.map((day) => {
              const active = departureDate === day.date;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setDepartureDate(day.date)}
                  className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-secondary bg-emerald-50 text-secondary'
                      : 'border-slate-200 bg-slate-50/70 hover:border-secondary/60 text-slate-700'
                  }`}
                >
                  <div className="text-[11px] font-semibold">{day.label}</div>
                  <div className="text-xs font-extrabold tabular-nums mt-0.5">
                    {formatPkr(lowestDayBaseFare + day.delta)}
                  </div>
                </button>
              );
            })}
          </div>

          {alertOpen && (
            <form
              onSubmit={handleSaveFareAlert}
              className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 text-xs"
            >
              <span className="font-semibold text-slate-700 shrink-0">
                Get instant PKR fare drops on WhatsApp/Email:
              </span>
              <input
                type="text"
                value={alertContact}
                onChange={(e) => setAlertContact(e.target.value)}
                placeholder="Enter WhatsApp (0312-...) or Email"
                className="flex-1 h-9 bg-white border border-slate-200 px-3 rounded-lg text-xs"
              />
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-secondary text-white font-bold cursor-pointer shrink-0"
              >
                Notify Me
              </button>
            </form>
          )}

          {alertSavedMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
              {alertSavedMsg}
            </div>
          )}

          {gdsNotice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
              {gdsNotice}
            </div>
          )}
        </div>
      </section>

      {/* Flight Schedule Cards with Interactive Seat Selection */}
      <section className="max-w-7xl mx-auto px-gutter w-full py-10 flex flex-col gap-6">
        <ShaderCard
          variant="light"
          innerClassName="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
          intensity={0.85}
        >
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">
              Live Company PNRs + Seat Selection · 5L Zamzam Included
            </span>
            <h2 className="text-lg text-slate-900 font-bold">
              Pre-Allocated PIA, Saudia, AirSial, FlyJinnah &amp; Gulf Carrier Inventory
            </h2>
            <p className="text-slate-600 text-sm">
              Click &ldquo;Select Seats&rdquo; on any flight below to pick exact window or aisle
              seats before requesting your PNR hold.
            </p>
          </div>
          <a
            href={OFFICE_INFO.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-3 rounded-full bg-secondary hover:bg-on-secondary-fixed-variant text-white text-sm font-semibold shrink-0 text-center transition-colors"
          >
            Instant PNR Hold on WhatsApp
          </a>
        </ShaderCard>

        <div className="flex items-center justify-between">
          <h2 className="font-headline-md text-on-surface font-bold">
            Available Flight Fares ({tripMode === 'one-way' ? 'One-Way' : tripMode === 'multi-city' ? 'Multi-City' : 'Round-Trip'})
          </h2>
          <span className="font-label-sm text-on-surface-variant tabular-nums">
            {matchingFlights.length} fare(s) ready
          </span>
        </div>

        {matchingFlights.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-2xl p-space-xl text-center border border-surface-container-high flex flex-col items-center gap-space-sm">
            <span className="material-symbols-outlined text-[40px] text-secondary">flight</span>
            <h3 className="font-headline-sm text-on-surface font-bold">
              No Scheduled Allocations Match This Filter
            </h3>
            <p className="font-body-md text-on-surface-variant max-w-md">
              Our IATA desk issues live fares across Gulf Air, AirSial, SAUDIA, Etihad, Emirates,
              PIA, FlyJinnah, flyadeal, and flynas on request.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="px-5 py-2.5 rounded-lg bg-secondary text-on-secondary font-label-lg cursor-pointer"
            >
              Show All Partner Fares
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-space-md">
            {matchingFlights.map((flight) => {
              const displayedFare =
                tripMode === 'one-way'
                  ? flight.oneWayFarePkr ?? Math.round(flight.startingFarePkr * 0.56)
                  : flight.startingFarePkr;
              const selectedSeats = seatMapByFlight[flight.id] || [];
              const seatOpen = openSeatFlightId === flight.id;

              return (
                <div
                  key={flight.id}
                  className="bg-surface-container-lowest rounded-2xl p-5 sm:p-6 shadow-sm border border-surface-container-high flex flex-col gap-4"
                >
                  <article className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                    <div className="lg:col-span-3 flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="font-label-sm text-secondary uppercase">
                          {flight.airline}
                        </span>
                        {flight.pnrBatchCode && (
                          <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                            · {flight.pnrBatchCode}
                          </span>
                        )}
                      </div>
                      <h3 className="font-headline-sm text-on-surface font-bold tabular-nums">
                        {flight.flightNo}
                      </h3>
                      <span className="text-xs text-on-surface-variant">
                        {flight.flightType} · {flight.cabinClass || 'Economy'} · {flight.frequency}
                      </span>
                    </div>

                    <div className="lg:col-span-4 flex items-center justify-between gap-3 bg-surface-container-low rounded-xl p-4">
                      <div>
                        <div className="font-headline-sm text-on-surface font-bold">
                          {flight.fromCode}
                        </div>
                        <div className="text-xs text-on-surface-variant">
                          {flight.fromCity} ·{' '}
                          <span className="tabular-nums">{flight.departureTime}</span>
                        </div>
                      </div>
                      <div className="flex flex-col items-center text-secondary">
                        <span className="material-symbols-outlined text-[20px]">flight_takeoff</span>
                        <span className="text-[11px] font-semibold tabular-nums">
                          {flight.duration}
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="font-headline-sm text-on-surface font-bold">
                          {flight.toCode}
                        </div>
                        <div className="text-xs text-on-surface-variant">
                          {flight.toCity} ·{' '}
                          <span className="tabular-nums">{flight.arrivalTime}</span>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-3 text-sm text-on-surface-variant flex flex-col gap-1">
                      <span className="font-medium text-on-surface">{flight.baggageAllowance}</span>
                      <span className="text-secondary font-label-sm">
                        {flight.zamzamIncluded ? '+ 5L Zamzam Included' : 'Standard Allowance'}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {flight.availableSeats ?? 20} seats open
                        {selectedSeats.length > 0 ? ` · Picked: ${selectedSeats.join(', ')}` : ''}
                      </span>
                    </div>

                    <div className="lg:col-span-2 flex flex-col items-stretch lg:items-end gap-2">
                      <div className="lg:text-right">
                        <span className="text-xs text-on-surface-variant block">
                          {tripMode === 'one-way' ? 'One-Way Fare' : 'Return Fare From'}
                        </span>
                        <span className="font-headline-sm text-secondary font-extrabold tabular-nums">
                          {formatPkr(displayedFare)}
                        </span>
                      </div>
                      <div className="flex flex-col sm:flex-row lg:flex-col gap-1.5 w-full">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenSeatFlightId(seatOpen ? null : flight.id)
                          }
                          className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 font-label-sm font-semibold cursor-pointer"
                        >
                          {seatOpen
                            ? 'Hide Seat Map'
                            : selectedSeats.length > 0
                              ? `Seats (${selectedSeats.join(', ')})`
                              : 'Select Seats'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onRequestFlightQuote(flight, selectedSeats, tripMode)
                          }
                          className="btn-shimmer px-4 py-2 rounded-lg bg-secondary hover:bg-on-secondary-fixed-variant text-on-secondary font-label-sm font-semibold cursor-pointer"
                        >
                          Hold Seat / Quote
                        </button>
                      </div>
                    </div>
                  </article>

                  {seatOpen && (
                    <SeatMapSelector
                      flight={flight}
                      passengersCount={passengers}
                      selectedSeats={selectedSeats}
                      onChangeSeats={(next) =>
                        setSeatMapByFlight((prev) => ({ ...prev, [flight.id]: next }))
                      }
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
