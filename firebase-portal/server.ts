import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRIMARY_ADMIN_EMAIL = 'chalmadinatravelandtours@gmail.com';
const ADMIN_KEY_STORE_PATH = path.resolve(__dirname, '.admin-key-hash.json');
const EPHEMERAL_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');

interface StoredAdminKeyHash {
  salt: string;
  hash: string;
  updatedAt: string;
}

function getSigningSecret(): string {
  return process.env.ADMIN_ACCESS_KEY?.trim() || EPHEMERAL_SIGNING_SECRET;
}

function loadStoredKeyHash(): StoredAdminKeyHash | null {
  try {
    if (!fs.existsSync(ADMIN_KEY_STORE_PATH)) return null;
    const raw = JSON.parse(fs.readFileSync(ADMIN_KEY_STORE_PATH, 'utf-8')) as Partial<StoredAdminKeyHash>;
    if (typeof raw.salt === 'string' && typeof raw.hash === 'string') {
      return {
        salt: raw.salt,
        hash: raw.hash,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      };
    }
  } catch {
    // Ignore malformed key hash file
  }
  return null;
}

function saveStoredKeyHash(plaintextKey: string): void {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plaintextKey, salt, 64).toString('hex');
  const payload: StoredAdminKeyHash = {
    salt,
    hash,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(ADMIN_KEY_STORE_PATH, JSON.stringify(payload, null, 2), { mode: 0o600 });
}

function verifySubmittedAdminKey(candidateKey: string): boolean {
  const trimmed = candidateKey.trim();
  if (!trimmed) return false;

  const envKey = process.env.ADMIN_ACCESS_KEY?.trim();
  if (envKey) {
    const a = crypto.createHash('sha256').update(trimmed).digest();
    const b = crypto.createHash('sha256').update(envKey).digest();
    return crypto.timingSafeEqual(a, b);
  }

  const stored = loadStoredKeyHash();
  if (!stored) return false;
  const candidateBuf = crypto.scryptSync(trimmed, stored.salt, 64);
  const storedBuf = Buffer.from(stored.hash, 'hex');
  if (candidateBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, storedBuf);
}

function issueStaffSessionToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 8 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ scope: 'staff_gate', exp: expiresAt })).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifyStaffSessionToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      scope?: string;
      exp?: number;
    };
    return decoded.scope === 'staff_gate' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

// Read projectId from firebase-applet-config.json so Firebase ID tokens verify without needing extra IAM
function loadFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { projectId?: string };
      if (parsed.projectId && !parsed.projectId.includes('remixed')) {
        return parsed.projectId;
      }
    }
  } catch {
    // Ignore config read issues
  }
  return null;
}

const firebaseProjectId = loadFirebaseProjectId();
if (firebaseProjectId) {
  if (!getApps().length) {
    initializeApp({ projectId: firebaseProjectId });
  } else {
    getApp();
  }
}

async function verifyBearerToken(authHeader: string | undefined): Promise<{
  uid: string;
  email: string;
  emailVerified: boolean;
} | null> {
  if (!firebaseProjectId || !authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    return {
      uid: decoded.uid,
      email: (decoded.email || '').toLowerCase(),
      emailVerified: Boolean(decoded.email_verified),
    };
  } catch {
    return null;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const CHAL_MADINA_SYSTEM_INSTRUCTION = `You are the official AI Pilgrimage & Flight Concierge for Chal Madina Travel & Tours Pvt. Ltd., operating under Govt. License GL-4678 with DTS, FBR, TAAP, and IATA accreditations at Shop No. 3, Naimat Center, FB Area Block 7, Ayesha Manzil, Karachi.

Always respond warmly, respectfully (you may greet with "Assalamu Alaikum" when appropriate), concisely, and accurately in plain helpful prose or short bullet points. You can assist fluently in English and Urdu/Roman Urdu when users write in Roman Urdu.

Verified Chal Madina Offerings (2026–2027 Season):
1. Featured December Winter Vacation / Rajab Umrah 15-Day Packages (Departure 23 December 2026 -> Arrival 06 January 2027 · Saudia Airlines · 4 Baray Umray + Shab-e-Miraj in Makkah · Ziyarat of Makkah, Madinah, Taif & Badr):
   - Economy Budget Package (With Food): Includes 10 Days Food in Makkah (2 Meals Daily, 5-Dish Buffet). Makkah Hotel: Durrat Al Akhyar (Shuttle Service). Madinah Hotel: Jood Al Marjan or Manazil Al Marjan (Shuttle Service). Rates per person: Sharing/5-Bed PKR 255,000 | Quad/4-Bed PKR 265,000 | Triple/3-Bed PKR 280,000 | Double/2-Bed PKR 305,000.
   - Standard Budget Package (Walking): Makkah Hotel: Johani Ajyad on Ajyad Street (500-550m walking). Madinah Hotel: Diyar Al Safa (700-750m walking). Rates per person: Sharing/5-Bed PKR 264,999 | Quad/4-Bed PKR 274,999 | Triple/3-Bed PKR 289,999 | Double/2-Bed PKR 329,999.
2. Additional Umrah & Custom Options:
   - Royal Executive 5-Star (10 Days, Fairmont Clock Tower & Dar Al Taqwa, Quad PKR 415,000 | Twin PKR 485,000).
   - Deluxe Family (14 Days, Swissotel Al Maqam & Anwar Al Madinah Movenpick, Quad PKR 365,000).
   - Custom Package Builder: Clients can customize exact Makkah/Madinah nights, hotel distance tier, 5-Bed/Quad/Triple/Double sharing, meals, Haramain rail/GMC transport, and Ziyarat with instant PKR quotation.
3. Partner Airlines & Live Seat Selection:
   - Gulf Air, AirSial, SAUDIA, Etihad Airways, Emirates, PIA, FlyJinnah, flyadeal, flynas.
   - One-way, Round-trip (2-way), and Multi-city bookings with interactive aircraft seat map selection.
4. PNR & Saudi eVisa Tracker:
   - Pilgrims can verify live ticket PNR & Saudi eVisa approval stages online with their booking reference & 4-digit PIN.
5. Official Contacts:
   - Karachi Office: Shop No. 3, Naimat Center, FB Area Block 7, Ayesha Manzil, Karachi.
   - Hotlines / WhatsApp: 0312-2123279 | 0313-2525246 | 0323-2640833.
   - Email: chalmadina99@gmail.com | Mon-Sat 10 AM - 8 PM PKT.
   - Visa requirements: Machine-readable passport valid 6-8+ months, CNIC, Meningitis ACWY vaccination.

Keep replies grounded in Chal Madina's actual services and Islamic pilgrimage guidance. Format cleanly in plain text without ** or ## Markdown clutter.`;

interface ChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
}

// Simple Amadeus OAuth token cache in server memory
let cachedAmadeusToken: { accessToken: string; expiresAt: number } | null = null;

async function fetchAmadeusToken(clientId: string, clientSecret: string, baseUrl: string): Promise<string> {
  if (cachedAmadeusToken && cachedAmadeusToken.expiresAt > Date.now() + 30000) {
    return cachedAmadeusToken.accessToken;
  }
  const res = await fetch(`${baseUrl}/v1/security/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });
  if (!res.ok) {
    throw new Error(`Amadeus auth returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedAmadeusToken = {
    accessToken: data.access_token,
    expiresAt: Date.now() + Math.max(60, data.expires_in) * 1000,
  };
  return data.access_token;
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      amadeusConfigured: Boolean(process.env.AMADEUS_CLIENT_ID && process.env.AMADEUS_CLIENT_SECRET),
      smtpEnvConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
    });
  });

  // SEO / GEO machine-readable knowledge feed (llms.txt)
  app.get('/llms.txt', (_req, res) => {
    const baseUrl = process.env.APP_URL || 'https://chalmadina.com.pk';
    const content = `# Chal Madina Travel & Tours Pvt. Ltd.
> Official IATA, TAAP, FBR & DTS Licensed Pilgrimage & Aviation Consultancy (License GL-4678)
> Address: Shop No. 3, Naimat Center, FB Area Block 7, Ayesha Manzil, Karachi, Pakistan
> Phone / WhatsApp: 0312-2123279, 0313-2525246, 0323-2640833 | Email: chalmadina99@gmail.com

## Official December Winter Vacation & Rajab Umrah 15-Day Packages
- Travel Window: 23 December 2026 to 06 January 2027 (Saudia Airlines Direct)
- Spiritual Program: 4 Baray Umray + Shab-e-Miraj in Makkah + Ziyarat of Makkah, Madinah, Taif & Badr

### 1. Economy Budget Package (With Food)
- 10 Days Food in Makkah (2 Meals Daily, 5-Dish Buffet)
- Makkah Hotel: Durrat Al Akhyar (Shuttle Service)
- Madinah Hotel: Jood Al Marjan or Manazil Al Marjan (Shuttle Service)
- Rates per Person: 5-Bed Sharing PKR 255,000 | Quad PKR 265,000 | Triple PKR 280,000 | Double PKR 305,000

### 2. Standard Budget Package (Walking Distance)
- Makkah Hotel: Johani Ajyad (Ajyad Street, 500-550 meters walking)
- Madinah Hotel: Diyar Al Safa (700-750 meters walking)
- Rates per Person: 5-Bed Sharing PKR 264,999 | Quad PKR 274,999 | Triple PKR 289,999 | Double PKR 329,999

## Live Flight Ticketing & Seat Selection
- Supported Airlines: Gulf Air, AirSial, SAUDIA, Etihad Airways, Emirates, PIA, FlyJinnah, flyadeal, flynas
- Features: One-Way, Round-Trip, Multi-City search, interactive cabin seat selection, 5L Zamzam allowance.

## Canonical URL
${baseUrl}
`;
    res.type('text/plain').send(content);
  });

  app.get('/robots.txt', (_req, res) => {
    const baseUrl = (process.env.APP_URL || 'https://chalmadina.com.pk').replace(/\/$/, '');
    res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (_req, res) => {
    const baseUrl = (process.env.APP_URL || 'https://chalmadina.com.pk').replace(/\/$/, '');
    const urls = ['/', '/umrah-packages', '/custom-builder', '/international-tours', '/flight-ticketing', '/pnr-tracker', '/hajj-services', '/ziyarat-groups', '/about-us', '/contact'];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeHtml(baseUrl + u)}</loc>
    <changefreq>daily</changefreq>
    <priority>${u === '/' ? '1.0' : '0.8'}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Server-side Gemini AI Concierge
  app.post('/api/chat', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets to enable live AI concierge responses.',
      });
      return;
    }

    const body = req.body as { messages?: unknown; catalogSummary?: unknown };
    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Please provide a non-empty conversation message.' });
      return;
    }

    const sanitizedMessages: ChatMessageInput[] = [];
    for (const item of body.messages.slice(-12)) {
      if (
        item &&
        typeof item === 'object' &&
        'role' in item &&
        'text' in item &&
        typeof item.text === 'string' &&
        item.text.trim().length > 0 &&
        (item.role === 'user' || item.role === 'assistant')
      ) {
        sanitizedMessages.push({
          role: item.role,
          text: item.text.trim().slice(0, 1500),
        });
      }
    }

    if (sanitizedMessages.length === 0 || sanitizedMessages[sanitizedMessages.length - 1].role !== 'user') {
      res.status(400).json({ error: 'Latest message must be a non-empty user prompt.' });
      return;
    }

    const liveCatalogContext =
      typeof body.catalogSummary === 'string' && body.catalogSummary.trim()
        ? `\n\nLive Catalog Snapshot:\n${body.catalogSummary.trim().slice(0, 1800)}`
        : '';

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const contents = sanitizedMessages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text }],
      }));

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: CHAL_MADINA_SYSTEM_INSTRUCTION + liveCatalogContext,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'No response text returned from Gemini service.' });
        return;
      }

      res.json({ reply });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach Gemini service right now.';
      console.error('Chat API error:', message);
      res.status(502).json({
        error: `AI Concierge is temporarily unavailable (${message}). Please call or WhatsApp 0312-2123279.`,
      });
    }
  });

  // Live Amadeus Flight Offers Proxy (uses server-side Secrets when configured)
  app.post('/api/flights/amadeus-search', async (req, res) => {
    const clientId = process.env.AMADEUS_CLIENT_ID?.trim();
    const clientSecret = process.env.AMADEUS_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
      res.json({
        amadeusConfigured: false,
        offers: [],
        notice:
          'Amadeus live GDS keys are not configured yet. Displaying Chal Madina live Company Group PNR inventory (PIA, Saudia, Emirates, AirSial, flynas).',
      });
      return;
    }

    const { origin, destination, departureDate, returnDate, adults, travelClass } = req.body as {
      origin?: string;
      destination?: string;
      departureDate?: string;
      returnDate?: string;
      adults?: number;
      travelClass?: string;
    };

    const cleanOrigin = (origin || 'KHI').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    const cleanDest = (destination || 'JED').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    const cleanDate = (departureDate || '2026-12-23').slice(0, 10);
    const cleanAdults = Math.max(1, Math.min(9, Number(adults || 1)));
    const baseUrl =
      process.env.AMADEUS_ENV === 'production'
        ? 'https://api.amadeus.com'
        : 'https://test.api.amadeus.com';

    try {
      const token = await fetchAmadeusToken(clientId, clientSecret, baseUrl);
      const searchParams = new URLSearchParams({
        originLocationCode: cleanOrigin,
        destinationLocationCode: cleanDest,
        departureDate: cleanDate,
        adults: String(cleanAdults),
        currencyCode: 'PKR',
        max: '6',
      });
      if (returnDate && /^\d{4}-\d{2}-\d{2}$/.test(returnDate)) {
        searchParams.set('returnDate', returnDate);
      }
      if (travelClass === 'BUSINESS' || travelClass === 'PREMIUM_ECONOMY' || travelClass === 'ECONOMY') {
        searchParams.set('travelClass', travelClass);
      }

      const apiRes = await fetch(`${baseUrl}/v2/shopping/flight-offers?${searchParams.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!apiRes.ok) {
        const errText = await apiRes.text();
        res.status(502).json({
          amadeusConfigured: true,
          offers: [],
          notice: `Amadeus GDS returned HTTP ${apiRes.status}: ${errText.slice(0, 200)}`,
        });
        return;
      }

      const json = (await apiRes.json()) as {
        data?: Array<{
          id: string;
          price: { total: string; currency: string };
          itineraries: Array<{
            duration: string;
            segments: Array<{
              carrierCode: string;
              number: string;
              departure: { iataCode: string; at: string };
              arrival: { iataCode: string; at: string };
            }>;
          }>;
        }>;
      };

      const carrierMap: Record<string, string> = {
        SV: 'SAUDIA',
        PK: 'PIA',
        EK: 'Emirates',
        EY: 'Etihad Airways',
        GF: 'Gulf Air',
        XY: 'flynas',
        F3: 'flyadeal',
        PF: 'AirSial',
        '9P': 'FlyJinnah',
      };

      const offers = (json.data || []).map((offer) => {
        const firstItin = offer.itineraries[0];
        const firstSeg = firstItin?.segments[0];
        const lastSeg = firstItin?.segments[firstItin.segments.length - 1];
        const totalPkr = Math.round(Number(offer.price.total) || 145000);
        return {
          id: `amadeus-${offer.id}`,
          airline: carrierMap[firstSeg?.carrierCode || ''] || firstSeg?.carrierCode || 'IATA Carrier',
          flightNo: `${firstSeg?.carrierCode || 'XX'} ${firstSeg?.number || '100'}`,
          fromCode: (firstSeg?.departure.iataCode || cleanOrigin) as 'KHI' | 'LHE' | 'ISB' | 'MUX',
          fromCity: firstSeg?.departure.iataCode || cleanOrigin,
          toCode: (lastSeg?.arrival.iataCode === 'MED' ? 'MED' : 'JED') as 'JED' | 'MED',
          toCity: lastSeg?.arrival.iataCode === 'MED' ? 'Madinah' : 'Jeddah',
          flightType: (firstItin?.segments.length || 1) === 1 ? 'Direct Non-Stop' : '1-Stop Express',
          departureTime: firstSeg?.departure.at?.slice(11, 16) + ' PKT' || '04:00 PKT',
          arrivalTime: lastSeg?.arrival.at?.slice(11, 16) + ' AST' || '08:00 AST',
          duration: (firstItin?.duration || 'PT5H').replace('PT', '').toLowerCase(),
          baggageAllowance: '30 kg Checked + 7 kg Cabin',
          zamzamIncluded: true,
          frequency: 'Amadeus Live GDS',
          startingFarePkr: totalPkr,
          oneWayFarePkr: Math.round(totalPkr * 0.58),
          pnrBatchCode: 'GDS-LIVE',
          availableSeats: 9,
          occupiedSeats: ['1A', '2B'],
          source: 'amadeus-live' as const,
          isActive: true,
        };
      });

      res.json({ amadeusConfigured: true, offers });
    } catch (err: unknown) {
      res.status(502).json({
        amadeusConfigured: true,
        offers: [],
        notice: err instanceof Error ? err.message : 'Unable to reach Amadeus API right now.',
      });
    }
  });

  // Admin Studio Access Key status (never exposes key or hash)
  app.get('/api/admin/key-status', (_req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_ACCESS_KEY?.trim());
    const storedHash = loadStoredKeyHash();
    res.json({
      envConfigured,
      hasConfiguredKey: envConfigured || Boolean(storedHash),
      updatedAt: storedHash?.updatedAt || null,
    });
  });

  // One-time first-run Admin Access Key claim/bootstrap when none is configured yet
  app.post('/api/admin/claim-key', (req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_ACCESS_KEY?.trim());
    const existing = loadStoredKeyHash();
    if (envConfigured || existing) {
      res.status(409).json({
        error: 'An Admin Access Key is already configured. Sign in as Primary Admin to rotate it.',
      });
      return;
    }
    const body = (req.body || {}) as { customKey?: unknown };
    const candidate = typeof body.customKey === 'string' ? body.customKey.trim() : '';
    const generatedKey =
      candidate.length >= 10
        ? candidate.slice(0, 64)
        : `CM-ADM-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    saveStoredKeyHash(generatedKey);
    const session = issueStaffSessionToken();
    res.json({
      ok: true,
      valid: true,
      generatedKey,
      token: session.token,
      staffToken: session.token,
      expiresAt: session.expiresAt,
    });
  });

  // Primary Admin key rotation/generation endpoint
  app.post('/api/admin/generate-key', async (req, res) => {
    const verifiedCaller = await verifyBearerToken(req.headers.authorization);
    if (!verifiedCaller || !verifiedCaller.emailVerified || verifiedCaller.email !== PRIMARY_ADMIN_EMAIL) {
      res.status(403).json({ error: 'Only Primary Admin can generate or rotate the Admin Access Key.' });
      return;
    }
    if (process.env.ADMIN_ACCESS_KEY?.trim()) {
      res.status(409).json({
        error: 'ADMIN_ACCESS_KEY is locked by server environment secrets. Update it in Settings > Secrets.',
      });
      return;
    }
    const body = (req.body || {}) as { customKey?: unknown };
    const candidate = typeof body.customKey === 'string' ? body.customKey.trim() : '';
    if (candidate && candidate.length < 10) {
      res.status(400).json({ error: 'Custom Admin Key must be at least 10 characters long.' });
      return;
    }
    const nextKey = candidate || `CM-ADM-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    saveStoredKeyHash(nextKey);
    const session = issueStaffSessionToken();
    res.json({
      ok: true,
      key: nextKey,
      staffToken: session.token,
      expiresAt: session.expiresAt,
    });
  });

  // Verify submitted Admin Access Key using constant-time comparison
  app.post('/api/admin/verify-key', (req, res) => {
    const body = (req.body || {}) as { key?: unknown };
    const submitted = typeof body.key === 'string' ? body.key : '';
    if (!verifySubmittedAdminKey(submitted)) {
      res.status(401).json({ error: 'Invalid Admin Access Key.' });
      return;
    }
    const session = issueStaffSessionToken();
    res.json({
      ok: true,
      valid: true,
      token: session.token,
      staffToken: session.token,
      expiresAt: session.expiresAt,
    });
  });

  // Validate existing HMAC-signed staff gate token on reload
  app.post('/api/admin/verify-session', (req, res) => {
    const body = (req.body || {}) as { staffToken?: unknown; token?: unknown };
    const token =
      typeof body.staffToken === 'string'
        ? body.staffToken
        : typeof body.token === 'string'
          ? body.token
          : '';
    const isValid = verifyStaffSessionToken(token);
    res.json({ ok: isValid, valid: isValid });
  });

  // Configurable SMTP Status Check (never returns SMTP_PASS)
  app.get('/api/admin/smtp-status', async (req, res) => {
    const verified = await verifyBearerToken(req.headers.authorization);
    if (!verified || !verified.emailVerified) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    res.json({
      envHostConfigured: Boolean(process.env.SMTP_HOST),
      envUserConfigured: Boolean(process.env.SMTP_USER),
      envPassConfigured: Boolean(process.env.SMTP_PASS),
      envHost: process.env.SMTP_HOST || '',
      envPort: Number(process.env.SMTP_PORT || 587),
      envUser: process.env.SMTP_USER || '',
      envFrom: process.env.SMTP_FROM || 'Chal Madina Travel & Tours <chalmadina99@gmail.com>',
    });
  });

  // Dispatch Email via Configurable SMTP (Server Secrets + Admin overrides)
  app.post('/api/email/send', async (req, res) => {
    const body = req.body as {
      toEmail?: string;
      subject?: string;
      messageText?: string;
      smtpOverride?: {
        smtpHost?: string;
        smtpPort?: number;
        smtpSecure?: boolean;
        smtpUser?: string;
        fromName?: string;
        fromEmail?: string;
        replyTo?: string;
      };
      isAdminTest?: boolean;
    };

    const recipient = (body.toEmail || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(recipient)) {
      res.status(400).json({ error: 'Valid recipient email address is required.' });
      return;
    }

    const verifiedCaller = await verifyBearerToken(req.headers.authorization);

    if (body.isAdminTest) {
      if (!verifiedCaller || !verifiedCaller.emailVerified) {
        res.status(401).json({ error: 'Admin sign-in required to send SMTP test emails.' });
        return;
      }
      if (verifiedCaller.email !== PRIMARY_ADMIN_EMAIL) {
        res.status(403).json({ error: 'Super Admin access required for SMTP test dispatch.' });
        return;
      }
    }

    const canUseOverride = Boolean(
      verifiedCaller && verifiedCaller.emailVerified && verifiedCaller.email === PRIMARY_ADMIN_EMAIL
    );
    const override = canUseOverride ? body.smtpOverride : undefined;

    const cleanHeader = (val: string, maxLen: number) =>
      val.replace(/[\r\n<>"]/g, '').trim().slice(0, maxLen);

    const host = (override?.smtpHost || process.env.SMTP_HOST || '').trim();
    const port = Number(override?.smtpPort || process.env.SMTP_PORT || 587);
    const secure = Boolean(override?.smtpSecure ?? process.env.SMTP_SECURE === 'true');
    const envUser = (process.env.SMTP_USER || '').trim();
    const user = envUser || (override?.smtpUser || '').trim();
    const pass = (process.env.SMTP_PASS || '').trim();

    const fromName = cleanHeader(override?.fromName || 'Chal Madina Travel & Tours', 100);
    const fromEmail = cleanHeader(
      override?.fromEmail || process.env.SMTP_FROM || 'chalmadina99@gmail.com',
      120
    );
    const replyTo = cleanHeader(override?.replyTo || 'chalmadina99@gmail.com', 120);

    const subject = cleanHeader(body.subject || 'Chal Madina Booking Notification', 180);
    const plainText = (body.messageText || '').trim().slice(0, 5000);
    if (!plainText) {
      res.status(400).json({ error: 'Email message body cannot be empty.' });
      return;
    }

    if (!host || !user || !pass) {
      res.status(200).json({
        dispatched: false,
        queuedLocally: true,
        notice:
          'SMTP_HOST / SMTP_USER / SMTP_PASS are not yet configured in server Secrets. Configure them in Settings > Secrets to deliver live outbound emails.',
      });
      return;
    }

    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
      });

      const safeHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
          <div style="background: #0f172a; color: #ffffff; padding: 20px 24px;">
            <div style="font-size: 12px; letter-spacing: 0.1em; color: #6ee7b7; text-transform: uppercase;">Chal Madina Travel & Tours · GL-4678</div>
            <h2 style="margin: 6px 0 0; font-size: 18px;">${escapeHtml(subject)}</h2>
          </div>
          <div style="padding: 24px; color: #1e293b; font-size: 14px; line-height: 1.6; white-space: pre-line;">
            ${escapeHtml(plainText)}
          </div>
          <div style="background: #f8fafc; padding: 14px 24px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0;">
            Shop No. 3, Naimat Center, FB Area Block 7, Ayesha Manzil, Karachi · 0312-2123279 · chalmadina99@gmail.com
          </div>
        </div>
      `;

      const info = await transporter.sendMail({
        from: `"${fromName}" <${fromEmail.includes('<') ? fromEmail.replace(/.*<|>.*$/g, '') : fromEmail}>`,
        to: recipient,
        replyTo,
        subject,
        text: plainText,
        html: safeHtml,
      });

      res.json({
        dispatched: true,
        messageId: info.messageId,
        notice: `Email delivered to ${recipient} via ${host}.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'SMTP delivery failed.';
      res.status(502).json({
        dispatched: false,
        error: `SMTP Error: ${msg}`,
      });
    }
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Chal Madina server listening on http://localhost:${port}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
