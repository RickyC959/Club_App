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
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 p-4 sm:p-5 rounded-xl bg-surface border border-hairline shadow-modal text-ink-primary"
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-accent-soft flex items-center justify-center text-accent-primary shrink-0 mt-0.5">
          <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
        </div>

        <div className="flex-1 space-y-1.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-ink-primary">Privacy &amp; Consent Choices</h4>
            <button
              type="button"
              onClick={() => handleConsent('denied')}
              className="text-ink-secondary hover:text-ink-primary p-0.5 rounded-lg"
              aria-label="Close banner and decline non-essential cookies"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          <p className="text-[11px] text-ink-secondary leading-relaxed">
            We use strictly necessary storage for authentication and calendar synchronization. We do not use unmasked session replay or cross-site tracking. Read our{' '}
            <Link href="/privacy" className="text-accent-primary hover:underline font-medium">
              Privacy Policy
            </Link>.
          </p>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => handleConsent('granted')}
              className="px-3.5 py-1.5 rounded-lg bg-accent-primary hover:bg-accent-hover text-accent-on-primary font-semibold text-xs transition"
            >
              Accept All
            </button>
            <button
              type="button"
              onClick={() => handleConsent('denied')}
              className="px-3 py-1.5 rounded-lg bg-elevated hover:border-accent-primary border border-hairline text-ink-primary text-xs font-medium transition"
            >
              Essential Only
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
