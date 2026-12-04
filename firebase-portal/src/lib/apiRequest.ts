import { auth } from './firebase';

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

type ApiRequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
};

/** Same-origin JSON API helper: attaches Firebase ID tokens and never parses HTML as JSON. */
export async function apiRequest<T>(url: string, options: ApiRequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const body = options.body;
  let requestBody: BodyInit | undefined;

  if (body !== undefined) {
    if (body instanceof FormData || typeof body === 'string' || body instanceof URLSearchParams) {
      requestBody = body;
    } else {
      headers.set('Content-Type', headers.get('Content-Type') || 'application/json');
      requestBody = JSON.stringify(body);
    }
  }

  if (!headers.has('Authorization') && auth.currentUser) {
    const idToken = await auth.currentUser.getIdToken();
    headers.set('Authorization', `Bearer ${idToken}`);
  }

  let response: Response;
  try {
    response = await fetch(url, { ...options, headers, body: requestBody });
  } catch {
    throw new ApiRequestError('Cannot reach the local API server. Check that the website is running and try again.', 0, 'API_UNREACHABLE');
  }

  const raw = await response.text();
  const contentType = response.headers.get('content-type') || '';
  if (!raw.trim()) {
    if (response.ok) return undefined as T;
    throw new ApiRequestError(`The API returned an empty response (HTTP ${response.status}).`, response.status, 'EMPTY_API_RESPONSE');
  }

  if (!/(?:application\/json|\+json)(?:\s*;|$)/i.test(contentType)) {
    const looksLikeHtml = /^(?:<!doctype\s+html|<html)/i.test(raw.trim());
    const detail = looksLikeHtml
      ? 'The request reached the website page fallback instead of an API route.'
      : `The server returned ${contentType || 'an unknown content type'} instead of JSON.`;
    throw new ApiRequestError(`${detail} (HTTP ${response.status}). Restart the combined local server and retry.`, response.status, 'NON_JSON_API_RESPONSE');
  }

  let payload: { error?: string; code?: string } & Record<string, unknown>;
  try {
    payload = JSON.parse(raw) as typeof payload;
  } catch {
    throw new ApiRequestError(`The API response was not valid JSON (HTTP ${response.status}).`, response.status, 'INVALID_API_JSON');
  }

  if (!response.ok) {
    throw new ApiRequestError(
      payload.error || `The API request failed (HTTP ${response.status}).`,
      response.status,
      payload.code,
    );
  }
  return payload as T;
}
