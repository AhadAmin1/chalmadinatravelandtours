import {
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  type Auth,
  type GoogleAuthProvider,
  type User,
  type UserCredential,
} from 'firebase/auth';
import type { PilgrimUser } from '../components/Modals';
import { OFFICE_INFO } from '../data/pilgrimageData';

const PENDING_GOOGLE_KEY_STORAGE = 'cm_pending_google_admin_key_v1';

export interface StaffUnlockPayload {
  token: string;
  expiresAt: number;
}

/**
 * Maps Firebase Authentication error codes into clear, actionable user messages.
 */
export function mapFirebaseAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your credentials or use Google Sign-In.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign In or use Google Sign-In.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Google Sign-In window was closed before completing sign-in.';
    case 'auth/cancelled-popup-request':
      return 'A Google Sign-In window is already open. Please complete or close it first.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google Sign-In popup. Allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return `Google Sign-In is not authorized for "${host}". Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains, or sign in with Email & Password.`;
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is disabled in Firebase Console (Authentication → Sign-in method).';
    case 'auth/network-request-failed':
      return 'Network error reaching Google/Firebase. Check your internet connection or disable strict ad-blockers.';
    default:
      return err instanceof Error ? err.message : 'Unable to complete authentication.';
  }
}

/**
 * Verifies an optional Staff Admin Access Key against the backend endpoint.
 */
export async function verifyAdminAccessKey(
  rawKey: string
): Promise<{ ok: true; unlock: StaffUnlockPayload } | { ok: false; error: string }> {
  const trimmed = rawKey.trim();
  if (!trimmed) {
    return { ok: false, error: 'Admin Access Key is empty.' };
  }

  try {
    const res = await fetch('/api/admin/verify-key', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: trimmed }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      valid?: boolean;
      token?: string;
      staffToken?: string;
      expiresAt?: number;
      error?: string;
    };

    const sessionToken = data.staffToken || data.token;
    const isValid = Boolean(data.ok || data.valid);
    if (!res.ok || !isValid || !sessionToken) {
      return { ok: false, error: data.error || 'Invalid Admin Access Key.' };
    }

    return {
      ok: true,
      unlock: {
        token: sessionToken,
        expiresAt: data.expiresAt || Date.now() + 8 * 60 * 60 * 1000,
      },
    };
  } catch {
    return { ok: false, error: 'Unable to reach Admin Key verification server.' };
  }
}

/**
 * Launches Google Sign-In via popup and automatically falls back to redirect if popups are blocked.
 */
export async function startGoogleSignIn(
  auth: Auth,
  provider: GoogleAuthProvider,
  pendingStaffUnlock?: StaffUnlockPayload | null
): Promise<UserCredential | null> {
  try {
    return await signInWithPopup(auth, provider);
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === 'auth/popup-blocked') {
      if (pendingStaffUnlock) {
        try {
          sessionStorage.setItem(PENDING_GOOGLE_KEY_STORAGE, JSON.stringify(pendingStaffUnlock));
        } catch {
          // Ignore storage errors
        }
      }
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  }
}

/**
 * Completes a pending Google redirect sign-in on app load, if any.
 */
export async function completeGoogleRedirectSignIn(auth: Auth): Promise<{
  credential: UserCredential | null;
  pendingUnlock: StaffUnlockPayload | null;
}> {
  let pendingUnlock: StaffUnlockPayload | null = null;
  try {
    const raw = sessionStorage.getItem(PENDING_GOOGLE_KEY_STORAGE);
    if (raw) {
      sessionStorage.removeItem(PENDING_GOOGLE_KEY_STORAGE);
      const parsed = JSON.parse(raw) as Partial<StaffUnlockPayload>;
      if (typeof parsed.token === 'string' && typeof parsed.expiresAt === 'number') {
        pendingUnlock = { token: parsed.token, expiresAt: parsed.expiresAt };
      }
    }
  } catch {
    // Ignore storage errors
  }

  const credential = await getRedirectResult(auth);
  return { credential, pendingUnlock };
}

/**
 * Formats a Firebase User into a clean PilgrimUser object.
 */
export function buildPilgrimUser(
  fbUser: User,
  overrides?: Partial<Pick<PilgrimUser, 'fullName' | 'phone' | 'preferredHub' | 'memberTier'>>
): PilgrimUser {
  const email = fbUser.email || '';
  const fallbackName =
    fbUser.displayName ||
    email
      .split('@')[0]
      ?.replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase()) ||
    'Pilgrim Member';

  const isGoogle = fbUser.providerData.some((p) => p.providerId === 'google.com');

  return {
    fullName: overrides?.fullName?.trim() || fallbackName,
    email,
    phone: overrides?.phone?.trim() || fbUser.phoneNumber || OFFICE_INFO.phoneDisplay,
    preferredHub: overrides?.preferredHub || 'KHI',
    memberTier:
      overrides?.memberTier || (isGoogle ? 'Google Verified Account' : 'Verified Pilgrim Account'),
  };
}
