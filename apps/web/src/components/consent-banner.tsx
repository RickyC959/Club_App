'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ShieldCheck, X } from 'lucide-react';

const CONSENT_STORAGE_KEY = 'clubhub_privacy_consent';

export function ConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!stored) {
        setVisible(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleConsent = (choice: 'granted' | 'denied') => {
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, choice);
    } catch {
      // ignore
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Privacy and Cookie Consent"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 p-4 sm:p-5 rounded-2xl bg-slate-900/95 border border-slate-700/80 shadow-2xl backdrop-blur-md text-slate-200 animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-indigo-500/15 flex items-center justify-center text-indigo-400 shrink-0 mt-0.5">
          <ShieldCheck className="w-4 h-4" />
        </div>

        <div className="flex-1 space-y-1.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-white tracking-wide">Privacy & Consent Choices</h4>
            <button
              type="button"
              onClick={() => handleConsent('denied')}
              className="text-slate-400 hover:text-white p-0.5"
              aria-label="Close banner and decline non-essential cookies"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[11px] text-slate-300 leading-relaxed">
            We use strictly necessary storage for authentication and calendar synchronization. We do not use unmasked session replay or cross-site tracking. Read our{' '}
            <Link href="/privacy" className="text-indigo-400 hover:underline">
              Privacy Policy
            </Link>.
          </p>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => handleConsent('granted')}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition"
            >
              Accept All
            </button>
            <button
              type="button"
              onClick={() => handleConsent('denied')}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
            >
              Essential Only
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
