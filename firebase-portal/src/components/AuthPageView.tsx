import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { HOTLINK_IMAGES, OFFICE_INFO } from '../data/pilgrimageData';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import {
  buildPilgrimUser,
  mapFirebaseAuthError,
  startGoogleSignIn,
  verifyAdminAccessKey,
  type StaffUnlockPayload,
} from '../utils/authHelper';
import { validatePilgrimAuthForm } from '../utils/pilgrimageLogic';
import { BrandMark } from './BrandMark';
import type { PilgrimUser } from './Modals';
import { SafeImage } from './SafeImage';

interface AuthPageViewProps {
  initialMode: 'login' | 'register';
  onBack: () => void;
  onAuthSuccess: (
    user: PilgrimUser,
    mode: 'login' | 'register',
    staffUnlock?: StaffUnlockPayload
  ) => void;
  onForgotPassword?: () => void;
}

export function AuthPageView({
  initialMode,
  onBack,
  onAuthSuccess,
  onForgotPassword,
}: AuthPageViewProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredHub, setPreferredHub] = useState('KHI');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [adminKey, setAdminKey] = useState('');
  const [showAdminKey, setShowAdminKey] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [phase, setPhase] = useState<'idle' | 'verifying' | 'success'>('idle');
  const prefersReduced = useReducedMotion();

  const passwordScore =
    password.length === 0
      ? 0
      : password.length >= 10 && /[A-Za-z]/.test(password) && /\d/.test(password)
        ? 3
        : password.length >= 6
          ? 2
          : 1;

  const resolveOptionalAdminKey = async (): Promise<
    { ok: true; unlock?: StaffUnlockPayload } | { ok: false }
  > => {
    if (!adminKey.trim()) {
      return { ok: true };
    }
    const keyResult = await verifyAdminAccessKey(adminKey);
    if (!keyResult.ok) {
      setErrors((prev) => ({ ...prev, adminKey: keyResult.error }));
      setAuthError(keyResult.error);
      return { ok: false };
    }
    return { ok: true, unlock: keyResult.unlock };
  };

  const handleGoogleSignIn = async () => {
    if (googleLoading || phase !== 'idle') return;
    if (!isFirebaseConfigured) {
      setAuthError(
        'New Firebase project config for chalmadinatravelandtours@gmail.com is not added yet. Paste your Firebase Console Web App config into firebase-portal/firebase-applet-config.json.'
      );
      return;
    }
    setErrors({});
    setAuthError(null);
    setResetNotice(null);
    setGoogleLoading(true);
    try {
      const keyCheck = await resolveOptionalAdminKey();
      if (!keyCheck.ok) {
        return;
      }
      const cred = await startGoogleSignIn(auth, googleProvider, keyCheck.unlock);
      if (!cred) {
        return;
      }
      const user = buildPilgrimUser(cred.user, {
        preferredHub,
        memberTier: keyCheck.unlock ? 'Staff & Google Verified' : 'Google Verified Account',
      });
      onAuthSuccess(user, 'login', keyCheck.unlock);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    setAuthError(null);
    setResetNotice(null);
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setErrors((prev) => ({ ...prev, email: 'Enter your registered email address first.' }));
      return;
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setResetNotice(`Password reset link sent to ${cleanEmail}. Check your inbox or spam folder.`);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (phase !== 'idle' || googleLoading) return;
    setAuthError(null);
    setResetNotice(null);

    const check = validatePilgrimAuthForm({
      mode: authMode,
      fullName,
      phone,
      email,
      password,
    });

    if (!check.valid) {
      setErrors(check.errors as Record<string, string>);
      return;
    }

    if (!isFirebaseConfigured) {
      setAuthError(
        'New Firebase project config for chalmadinatravelandtours@gmail.com is not added yet. Paste your Firebase Console Web App config into firebase-portal/firebase-applet-config.json.'
      );
      return;
    }

    setErrors({});
    setPhase('verifying');

    try {
      const keyCheck = await resolveOptionalAdminKey();
      if (!keyCheck.ok) {
        setPhase('idle');
        return;
      }

      if (authMode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const cleanName = fullName.trim();
        await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        await sendEmailVerification(cred.user).catch(() => {});
        const user = buildPilgrimUser(cred.user, {
          fullName: cleanName,
          phone: phone.trim(),
          preferredHub,
          memberTier: keyCheck.unlock ? 'Staff Account (Verify Email)' : 'Registered Pilgrim Member',
        });
        setPhase('success');
        onAuthSuccess(user, 'register', keyCheck.unlock);
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const user = buildPilgrimUser(cred.user, {
          preferredHub,
          memberTier: keyCheck.unlock ? 'Staff Account' : 'Verified Pilgrim Account',
        });
        setPhase('success');
        onAuthSuccess(user, 'login', keyCheck.unlock);
      }
    } catch (err) {
      setPhase('idle');
      setAuthError(mapFirebaseAuthError(err));
    }
  };

  return (
    <div className="min-h-screen w-full bg-emerald-50/40 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto bg-white rounded-3xl border border-slate-200 shadow-[0_20px_50px_-15px_rgba(5,108,77,0.12)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Visual Column */}
        <div className="hidden lg:flex lg:col-span-5 relative bg-emerald-950 text-white flex-col justify-between p-8 overflow-hidden">
          <div className="absolute inset-0">
            <SafeImage
              src={HOTLINK_IMAGES.hajjKaaba}
              alt="Masjid al-Haram courtyard"
              className="w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-emerald-950 via-emerald-950/75 to-emerald-900/50" />
          </div>

          <div className="relative z-10">
            <BrandMark darkSurface />
          </div>

          <div className="relative z-10 flex flex-col gap-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-300 mb-2">
                Pilgrim &amp; Staff Portal
              </p>
              <h2 className="font-headline-lg text-2xl font-bold text-white leading-snug">
                Manage your Umrah quotes, live flight seats &amp; Saudi eVisas cleanly.
              </h2>
            </div>

            <ul className="flex flex-col gap-2.5 text-sm text-emerald-50 border-t border-white/15 pt-4">
              <li className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-emerald-300">
                  verified
                </span>
                <span>{OFFICE_INFO.licenseNumber} · DTS · FBR · TAAP · IATA</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-emerald-300">
                  description
                </span>
                <span>Synced PNR &amp; eVisa milestones</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-emerald-300">
                  support_agent
                </span>
                <span>
                  {OFFICE_INFO.phoneDisplay} · {OFFICE_INFO.email}
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Right Standalone Auth Form Column */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-6">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer py-1.5 px-2.5 -ml-2.5 rounded-lg hover:bg-slate-100"
              >
                <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                <span>Back to Home</span>
              </button>

              <div className="lg:hidden">
                <BrandMark compact />
              </div>
            </div>

            <div className="mb-5">
              <h1 className="font-headline-lg text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {authMode === 'login' ? 'Sign in to your account' : 'Create your pilgrim account'}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                {authMode === 'login'
                  ? 'Access saved quotes, seat reservations, and staff Admin Studio.'
                  : 'Register once for faster 24–48h Saudi eVisa processing and group holds.'}
              </p>
            </div>

            {/* Verified Google Sign-In */}
            <button
              type="button"
              disabled={googleLoading || phase !== 'idle'}
              onClick={() => void handleGoogleSignIn()}
              className="w-full py-3 px-4 mb-4 rounded-xl bg-white border border-slate-300 hover:border-secondary hover:bg-emerald-50/40 text-slate-900 text-sm font-bold flex items-center justify-center gap-2.5 transition-colors cursor-pointer shadow-xs disabled:opacity-70"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>

            <div className="relative flex items-center justify-center my-4">
              <div className="border-t border-slate-200 w-full" />
              <span className="bg-white px-3 text-xs font-semibold text-slate-400 uppercase tracking-wider shrink-0">
                or with email
              </span>
              <div className="border-t border-slate-200 w-full" />
            </div>

            {authError && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
              >
                {authError}
              </div>
            )}

            {resetNotice && (
              <div
                role="status"
                className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800"
              >
                {resetNotice}
              </div>
            )}

            {/* Animated Segmented Pill Switcher */}
            <div
              className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl mb-5 relative"
              role="tablist"
              aria-label="Choose Sign In or Create Account"
            >
              {(['login', 'register'] as const).map((mode) => {
                const active = authMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setAuthMode(mode);
                      setErrors({});
                      setAuthError(null);
                      setResetNotice(null);
                    }}
                    className={`relative py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer z-10 ${
                      active ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="auth-page-tab"
                        transition={
                          prefersReduced
                            ? { duration: 0.01 }
                            : { type: 'spring', stiffness: 420, damping: 32 }
                        }
                        className="absolute inset-0 rounded-lg bg-white shadow-xs border border-slate-200/80 -z-10"
                      />
                    )}
                    {mode === 'login' ? 'Sign In' : 'Create Account'}
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.form
                key={authMode}
                initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleSubmit}
                className="flex flex-col gap-4"
                noValidate
              >
                {authMode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="page-auth-fullname"
                        className="block text-xs font-semibold text-slate-600 mb-1"
                      >
                        Full Name (As per Passport)
                      </label>
                      <input
                        id="page-auth-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Muhammad Tariq"
                        className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:bg-white transition-colors"
                      />
                      {errors.fullName && (
                        <span className="text-xs text-red-600 mt-1 block">{errors.fullName}</span>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="page-auth-phone"
                        className="block text-xs font-semibold text-slate-600 mb-1"
                      >
                        WhatsApp / Phone
                      </label>
                      <input
                        id="page-auth-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0312-2123279"
                        className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:bg-white transition-colors"
                      />
                      {errors.phone && (
                        <span className="text-xs text-red-600 mt-1 block">{errors.phone}</span>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="page-auth-hub"
                        className="block text-xs font-semibold text-slate-600 mb-1"
                      >
                        Preferred Departure City
                      </label>
                      <select
                        id="page-auth-hub"
                        value={preferredHub}
                        onChange={(e) => setPreferredHub(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:bg-white transition-colors"
                      >
                        <option value="KHI">Karachi (Jinnah International - Direct)</option>
                        <option value="LHE">Lahore (Allama Iqbal International)</option>
                        <option value="ISB">Islamabad International</option>
                        <option value="MUX">Multan International</option>
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="page-auth-email"
                    className="block text-xs font-semibold text-slate-600 mb-1"
                  >
                    Email Address
                  </label>
                  <input
                    id="page-auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="pilgrim@karachi.pk"
                    className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:bg-white transition-colors"
                  />
                  {errors.email && (
                    <span className="text-xs text-red-600 mt-1 block">{errors.email}</span>
                  )}
                </div>

                <div className={authMode === 'register' ? 'block' : 'hidden'}>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="page-auth-password"
                      className="block text-xs font-semibold text-slate-600"
                    >
                      Password
                    </label>
                    {authMode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (onForgotPassword) {
                            onForgotPassword();
                          } else {
                            void handlePasswordReset();
                          }
                        }}
                        className="text-xs font-semibold text-secondary hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="page-auth-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 pr-10 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:bg-white transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>

                  {authMode === 'register' && password.length > 0 && (
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 grid grid-cols-3 gap-1">
                        <span
                          className={`h-1 rounded-full transition-colors ${
                            passwordScore >= 1 ? 'bg-red-500' : 'bg-slate-200'
                          }`}
                        />
                        <span
                          className={`h-1 rounded-full transition-colors ${
                            passwordScore >= 2 ? 'bg-amber-500' : 'bg-slate-200'
                          }`}
                        />
                        <span
                          className={`h-1 rounded-full transition-colors ${
                            passwordScore >= 3 ? 'bg-secondary' : 'bg-slate-200'
                          }`}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-slate-600">
                        {passwordScore === 3 ? 'Strong' : passwordScore === 2 ? 'Good' : 'Too short'}
                      </span>
                    </div>
                  )}

                  {errors.password && (
                    <span className="text-xs text-red-600 mt-1 block">{errors.password}</span>
                  )}
                </div>

                <div className={authMode === 'register' ? 'block' : 'hidden'}>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="page-auth-admin-key"
                      className="block text-xs font-semibold text-slate-600"
                    >
                      Admin Access Key{' '}
                      <span className="text-slate-400 font-normal">(Optional — Staff Only)</span>
                    </label>
                  </div>
                  <div className="relative">
                    <input
                      id="page-auth-admin-key"
                      type={showAdminKey ? 'text' : 'password'}
                      value={adminKey}
                      onChange={(e) => {
                        setAdminKey(e.target.value);
                        if (errors.adminKey) {
                          setErrors((prev) => {
                            const next = { ...prev };
                            delete next.adminKey;
                            return next;
                          });
                        }
                      }}
                      placeholder="Leave blank for normal pilgrim account"
                      autoComplete="off"
                      className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 pr-10 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:bg-white transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminKey((s) => !s)}
                      aria-label={showAdminKey ? 'Hide admin key' : 'Show admin key'}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showAdminKey ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  {errors.adminKey ? (
                    <span className="text-xs text-red-600 mt-1 block">{errors.adminKey}</span>
                  ) : (
                    <span className="text-[11px] text-slate-500 mt-1 block">
                      Staff only: enter your Admin Access Key to unlock Admin Studio immediately after signup.
                    </span>
                  )}
                </div>

                <motion.button
                  type="submit"
                  whileTap={prefersReduced ? undefined : { scale: 0.985 }}
                  disabled={phase !== 'idle'}
                  className="btn-shimmer mt-1 w-full py-3 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-80"
                >
                  {phase === 'verifying' ? (
                    <>
                      <motion.span
                        animate={{ rotate: 360 }}
                        transition={{ duration: 0.65, repeat: Infinity, ease: 'linear' }}
                        className="material-symbols-outlined text-[18px]"
                      >
                        progress_activity
                      </motion.span>
                      <span>{authMode === 'login' ? 'Signing In...' : 'Creating Account...'}</span>
                    </>
                  ) : phase === 'success' ? (
                    <>
                      <motion.span
                        initial={{ scale: 0.6 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                        className="material-symbols-outlined text-[18px]"
                      >
                        check_circle
                      </motion.span>
                      <span>Welcome to Chal Madina</span>
                    </>
                  ) : (
                    <span>
                      {authMode === 'login' ? 'Sign In to Portal' : 'Create Pilgrim Account'}
                    </span>
                  )}
                </motion.button>
              </motion.form>
            </AnimatePresence>
          </div>

          <p className="text-xs text-slate-500 mt-8 pt-4 border-t border-slate-100 text-center">
            {OFFICE_INFO.companyName} · {OFFICE_INFO.licenseNumber} · {OFFICE_INFO.address}
          </p>
        </div>
      </div>
    </div>
  );
}
