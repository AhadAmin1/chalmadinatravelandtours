import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

export default async function handler(req: IncomingMessage & { body?: any }, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
    return;
  }

  let body = req.body;
  if (!body || typeof body === 'string') {
    try {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const raw = Buffer.concat(chunks).toString('utf8');
      body = raw ? JSON.parse(raw) : {};
    } catch {
      body = {};
    }
  }

  const key = typeof body?.key === 'string' ? body.key.trim() : '';
  const envKey = process.env.ADMIN_ACCESS_KEY?.trim();

  if (!envKey) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'ADMIN_ACCESS_KEY is not configured on Vercel.' }));
    return;
  }

  const a = crypto.createHash('sha256').update(key).digest();
  const b = crypto.createHash('sha256').update(envKey).digest();

  if (!key || !crypto.timingSafeEqual(a, b)) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'Invalid Admin Access Key.' }));
    return;
  }

  const expiresAt = Date.now() + 8 * 60 * 60 * 1000;
  const secret = envKey || EPHEMERAL_SECRET;
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp: expiresAt })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const token = `${payload}.${sig}`;

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ ok: true, valid: true, token, staffToken: token, expiresAt }));
}
