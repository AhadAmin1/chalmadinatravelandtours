import { sendPasswordResetEmail } from 'firebase/auth';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { OFFICE_INFO } from '../data/pilgrimageData';
import { auth } from '../lib/firebase';
import { BrandMark } from './BrandMark';

export function ForgotPasswordView() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setStatusMessage({
        type: 'error',
        text: 'Please enter a valid registered email address.',
      });
      return;
    }

    setSubmitting(true);
    setStatusMessage(null);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setStatusMessage({
        type: 'success',
        text: `Password reset link sent to ${cleanEmail}. Check your inbox or spam folder.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to send reset email. Please check the address or use Google Sign-In.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-emerald-50/40 flex flex-col items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-lg p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3">
          <BrandMark compact />
          <Link
            to="/login"
            className="text-xs font-semibold text-secondary hover:underline whitespace-nowrap"
          >
            Back to Sign In
          </Link>
        </div>

        <div>
          <h1 className="font-headline-lg text-2xl font-extrabold text-slate-900 tracking-tight">
            Reset your password
          </h1>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">
            Enter your registered email address and we will send you a secure reset link via
            Firebase Authentication.
          </p>
        </div>

        {statusMessage && (
          <div
            role={statusMessage.type === 'error' ? 'alert' : 'status'}
            className={`p-3.5 rounded-xl border text-xs font-medium ${
              statusMessage.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div>
            <label
              htmlFor="forgot-password-email"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              Registered Email Address
            </label>
            <input
              id="forgot-password-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="pilgrim@karachi.pk"
              required
              className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:bg-white transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <Link to="/" className="font-semibold text-slate-700 hover:text-secondary">
            Return Home
          </Link>
          <span>{OFFICE_INFO.licenseNumber} · Karachi</span>
        </div>
      </div>
    </div>
  );
}

export function NotFoundView() {
  return (
    <div className="min-h-screen w-full bg-slate-50/70 flex flex-col items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 shadow-sm p-8 sm:p-10 text-center flex flex-col items-center gap-5">
        <BrandMark />
        <div className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-secondary tracking-wider uppercase tabular-nums">
          404 · Page Not Found
        </div>
        <h1 className="font-headline-lg text-2xl sm:text-3xl font-extrabold text-[#142454] tracking-tight">
          We couldn&apos;t find that page
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-md">
          The link you followed may have moved or been mistyped. Explore our December Winter &amp;
          Rajab Umrah groups or return to the Chal Madina home page.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="px-6 py-3 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
          >
            Go to Home Page
          </Link>
          <Link
            to="/umrah-packages"
            className="px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#142454] text-sm font-semibold transition-colors"
          >
            Browse Umrah Packages
          </Link>
        </div>

        <p className="text-xs text-slate-400 pt-2">
          {OFFICE_INFO.companyName} · {OFFICE_INFO.phoneDisplay}
        </p>
      </div>
    </div>
  );
}
