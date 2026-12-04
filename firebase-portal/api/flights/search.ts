import type { IncomingMessage, ServerResponse } from 'node:http';

interface SerpFlightLeg {
  departure_airport?: { name?: string; id?: string; time?: string };
  arrival_airport?: { name?: string; id?: string; time?: string };
  duration?: number;
  airline?: string;
  airline_logo?: string;
  flight_number?: string;
  travel_class?: string;
}

interface SerpFlightOption {
  flights?: SerpFlightLeg[];
  total_duration?: number;
  price?: number;
  type?: string;
  airline_logo?: string;
  layovers?: Array<{ duration?: number; name?: string; id?: string }>;
}

export interface NormalizedGoogleFlight {
  id: string;
  airline: string;
  flightNumber: string;
  departureAirport: string;
  departureCode: string;
  departureTime: string;
  arrivalAirport: string;
  arrivalCode: string;
  arrivalTime: string;
  totalDurationMinutes: number;
  stops: number;
  layovers: string[];
  travelClass: string;
  originalFarePkr: number;
  markupAmountPkr: number;
  customerPricePkr: number;
  currency: 'PKR';
  provider: 'serpapi_google_flights';
  retrievedAt: string;
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  }

  const apiKey = process.env.SERPAPI_API_KEY;
  if (!apiKey) {
    return sendJson(res, 503, {
      ok: false,
      configured: false,
      error:
        'Live Google Flights search requires SERPAPI_API_KEY in server environment variables. No fake fallback prices are shown.',
    });
  }

  try {
    const url = new URL(req.url || '/', 'http://localhost');
    const departureId = (url.searchParams.get('from') || '').trim().toUpperCase();
    const arrivalId = (url.searchParams.get('to') || '').trim().toUpperCase();
    const outboundDate = (url.searchParams.get('departureDate') || '').trim();
    const returnDate = (url.searchParams.get('returnDate') || '').trim();
    const tripType = url.searchParams.get('tripType') === '1' && returnDate ? '1' : '2';
    const adults = Math.max(1, Number(url.searchParams.get('adults') || 1));
    const children = Math.max(0, Number(url.searchParams.get('children') || 0));
    const infants = Math.max(0, Number(url.searchParams.get('infants') || 0));
    const travelClass = url.searchParams.get('travelClass') || '1';

    if (!departureId || !arrivalId || !outboundDate) {
      return sendJson(res, 400, {
        ok: false,
        error: 'from, to, and departureDate are required.',
      });
    }

    const params = new URLSearchParams({
      engine: 'google_flights',
      departure_id: departureId,
      arrival_id: arrivalId,
      outbound_date: outboundDate,
      type: tripType,
      adults: String(adults),
      children: String(children),
      infants_in_seat: String(infants),
      travel_class: travelClass,
      currency: 'PKR',
      gl: 'pk',
      hl: 'en',
      deep_search: 'true',
      api_key: apiKey,
    });

    if (tripType === '1' && returnDate) {
      params.set('return_date', returnDate);
    }

    const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`);
    if (!response.ok) {
      return sendJson(res, 502, {
        ok: false,
        error: `Google Flights provider returned HTTP ${response.status}.`,
      });
    }

    const data = (await response.json()) as {
      best_flights?: SerpFlightOption[];
      other_flights?: SerpFlightOption[];
      error?: string;
    };

    if (data.error) {
      return sendJson(res, 502, { ok: false, error: data.error });
    }

    const retrievedAt = new Date().toISOString();
    const rawOptions = [...(data.best_flights || []), ...(data.other_flights || [])];

    const flights: NormalizedGoogleFlight[] = rawOptions
      .filter((opt) => typeof opt.price === 'number' && opt.price > 0 && opt.flights?.length)
      .map((opt, idx) => {
        const legs = opt.flights || [];
        const firstLeg = legs[0];
        const lastLeg = legs[legs.length - 1];
        const originalFarePkr = Math.round(Number(opt.price));
        const markupAmountPkr = Math.round(originalFarePkr * 0.01);
        const customerPricePkr = originalFarePkr + markupAmountPkr;

        return {
          id: `gf-${departureId}-${arrivalId}-${idx}-${Date.now()}`,
          airline: firstLeg?.airline || 'Airline',
          flightNumber: firstLeg?.flight_number || 'N/A',
          departureAirport: firstLeg?.departure_airport?.name || departureId,
          departureCode: firstLeg?.departure_airport?.id || departureId,
          departureTime: firstLeg?.departure_airport?.time || '',
          arrivalAirport: lastLeg?.arrival_airport?.name || arrivalId,
          arrivalCode: lastLeg?.arrival_airport?.id || arrivalId,
          arrivalTime: lastLeg?.arrival_airport?.time || '',
          totalDurationMinutes: opt.total_duration || 0,
          stops: Math.max(0, legs.length - 1),
          layovers: (opt.layovers || []).map((l) => l.name || l.id || '').filter(Boolean),
          travelClass: firstLeg?.travel_class || 'Economy',
          originalFarePkr,
          markupAmountPkr,
          customerPricePkr,
          currency: 'PKR',
          provider: 'serpapi_google_flights',
          retrievedAt,
        };
      });

    return sendJson(res, 200, {
      ok: true,
      configured: true,
      retrievedAt,
      count: flights.length,
      flights,
    });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to fetch live Google Flights.',
    });
  }
}
