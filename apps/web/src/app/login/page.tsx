'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { apiClient, setAuthToken } from '@/lib/api';
import { ArrowLeft, Sparkles, Smartphone, Mail, ShieldCheck, Compass } from 'lucide-react';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get('redirect');

  const { user, login, managedClubs } = useAuth();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [ageError, setAgeError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [qrStatus, setQrStatus] = useState<'loading' | 'pending' | 'approved' | 'expired'>('loading');

  const handlePostLoginNavigation = (isOfficerUser: boolean) => {
    if (redirectUrl) {
      router.push(redirectUrl);
    } else if (isOfficerUser) {
      router.push('/studio');
    } else {
      router.push('/dashboard');
    }
  };

  useEffect(() => {
    if (user) {
      const isOfficer = managedClubs && managedClubs.length > 0;
      handlePostLoginNavigation(isOfficer);
    }
  }, [user, managedClubs, redirectUrl]);

  // Initialize and poll QR session
  useEffect(() => {
    let interval: any = null;

    async function initQr() {
      try {
        const res = await apiClient.POST('/auth/qr-session', {});
        const sToken = (res.data as any)?.session_token;
        if (sToken) {
          setQrToken(sToken);
          setQrStatus('pending');

          // Poll every 2 seconds
          interval = setInterval(async () => {
            try {
              const poll = await apiClient.GET('/auth/qr-poll/{session_token}', {
                params: { path: { session_token: sToken } },
              });
              const pData = poll.data as any;
              if (pData?.status === 'approved' && pData.token) {
                setQrStatus('approved');
                clearInterval(interval);
                setAuthToken(pData.token);
                if (pData.user) {
                  localStorage.setItem('clubhub_user', JSON.stringify(pData.user));
                }
                const isOfficer = pData.user?.role === 'officer' || false;
                if (redirectUrl) {
                  window.location.href = redirectUrl;
                } else if (isOfficer) {
                  window.location.href = '/studio';
                } else {
                  window.location.href = '/dashboard';
                }
              } else if (pData?.status === 'expired') {
                setQrStatus('expired');
                clearInterval(interval);
              }
            } catch {
              // ignore poll err
            }
          }, 2000);
        }
      } catch {
        setQrStatus('expired');
      }
    }

    initQr();

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [redirectUrl]);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    if (!ageConfirmed) {
      setAgeError(true);
      return;
    }
    setAgeError(false);
    setLoading(true);
    const ok = await login(email, name || undefined, true);
    setLoading(false);
    if (ok) {
      // The useEffect on user change will handle navigation
    }
  };

  const handleQuickDemo = async (demoEmail: string, demoName: string) => {
    setLoading(true);
    const ok = await login(demoEmail, demoName, true);
    setLoading(false);
  };

  return (
    <div className="w-full max-w-4xl">
      <div className="flex items-center justify-between mb-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition"
        >
          <Compass className="w-3.5 h-3.5" />
          Browse Events without Signing In
        </Link>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
        {/* Left: Email Login */}
        <div className="p-8 sm:p-10 flex flex-col justify-between border-b md:border-b-0 md:border-r border-slate-800">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-xs font-semibold mb-4 border border-indigo-500/20">
              <Sparkles className="w-3.5 h-3.5" /> Direct Sign-In
            </div>
            <h2 className="text-2xl font-bold tracking-tight mb-2">Welcome to ClubHub</h2>
            <p className="text-sm text-slate-400 mb-6">
              Enter your university or personal email to access your calendar schedule, RSVP to events, or manage clubs.
            </p>

            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@bu.edu"
                    required
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-slate-800/80 border border-slate-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white placeholder-slate-500 text-sm outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Your Name (Optional)</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-800/80 border border-slate-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white placeholder-slate-500 text-sm outline-none transition"
                />
              </div>

              {/* Legal Age Gate & Terms Certification */}
              <div className="pt-1 pb-1">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={ageConfirmed}
                    onChange={(e) => {
                      setAgeConfirmed(e.target.checked);
                      if (e.target.checked) setAgeError(false);
                    }}
                    className="mt-0.5 w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-slate-900 cursor-pointer"
                  />
                  <span className="text-xs text-slate-300 leading-tight">
                    I certify that I am at least 13 years of age and agree to the{' '}
                    <Link href="/terms" className="text-indigo-400 hover:underline" target="_blank">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link href="/privacy" className="text-indigo-400 hover:underline" target="_blank">
                      Privacy Policy
                    </Link>.
                  </span>
                </label>
                {ageError && (
                  <p className="text-[11px] text-rose-400 mt-1.5 font-medium flex items-center gap-1">
                    <span>⚠️</span>
                    <span>You must certify that you are at least 13 years of age to continue.</span>
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold text-white text-sm transition-colors shadow-lg shadow-indigo-600/20 disabled:opacity-50"
              >
                {loading ? 'Signing In...' : redirectUrl ? 'Sign In & Continue to Event' : 'Continue with Email'}
              </button>
            </form>
          </div>

          {/* Quick Demo Personas */}
          <div className="mt-8 pt-6 border-t border-slate-800/80">
            <p className="text-xs font-medium text-slate-400 mb-2">Quick Demo Personas:</p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleQuickDemo('student@bu.edu', 'Alex Rivera')}
                className="text-left px-3 py-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-xs text-slate-300 flex items-center justify-between transition"
              >
                <span>🎒 <strong>Alex Rivera</strong> (Student)</span>
                <span className="text-slate-400 font-mono">student@bu.edu</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo('officer@bu.edu', 'Sarah Chen')}
                className="text-left px-3 py-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-xs text-slate-300 flex items-center justify-between transition"
              >
                <span>⚡ <strong>Sarah Chen</strong> (Club Officer)</span>
                <span className="text-amber-400 font-mono">officer@bu.edu</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Mobile-to-Desktop QR Sign In */}
        <div className="p-8 sm:p-10 bg-slate-900/60 flex flex-col justify-between items-center text-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-semibold mb-4 border border-emerald-500/20">
              <Smartphone className="w-3.5 h-3.5" /> Instant Mobile Sync
            </div>
            <h3 className="text-xl font-bold tracking-tight mb-2">Scan with ClubHub App</h3>
            <p className="text-sm text-slate-400 max-w-xs mb-6">
              Open the ClubHub mobile app, tap <strong>Profile → Scan QR</strong>, and approve instant desktop access.
            </p>

            {/* QR Display Container */}
            <div className="w-56 h-56 mx-auto bg-white p-4 rounded-2xl shadow-xl flex items-center justify-center relative">
              {qrStatus === 'pending' && qrToken && (
                <div className="flex flex-col items-center justify-center">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=clubhub://qr-login/${qrToken}`}
                    alt="Login QR Code"
                    className="w-44 h-44"
                  />
                </div>
              )}
              {qrStatus === 'loading' && (
                <div className="flex flex-col items-center justify-center text-slate-800 gap-2">
                  <div className="w-6 h-6 border-2 border-slate-800 border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs font-medium">Generating Session...</span>
                </div>
              )}
              {qrStatus === 'approved' && (
                <div className="flex flex-col items-center justify-center text-emerald-600 gap-2">
                  <ShieldCheck className="w-10 h-10" />
                  <span className="text-xs font-bold">Approved! Logging in...</span>
                </div>
              )}
              {qrStatus === 'expired' && (
                <div className="flex flex-col items-center justify-center text-slate-700 gap-2">
                  <span className="text-xs font-bold">QR Expired</span>
                  <button
                    onClick={() => window.location.reload()}
                    className="px-3 py-1 rounded bg-slate-800 text-white text-xs"
                  >
                    Refresh
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 text-xs text-slate-500 max-w-xs">
            No password needed. Session automatically expires after 5 minutes of inactivity.
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-6">
      <Suspense fallback={<div className="text-sm text-slate-400">Loading sign in...</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
