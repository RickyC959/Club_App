'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Navbar } from '@/components/navbar';
import { apiClient } from '@/lib/api';
import { CheckCircle2, AlertCircle, Mail, ArrowLeft } from 'lucide-react';

function UnsubscribeContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function performUnsubscribe() {
      if (!token) {
        setStatus('error');
        setMessage('No unsubscribe token provided.');
        return;
      }

      try {
        const res = await apiClient.GET('/users/unsubscribe/{token}', {
          params: { path: { token } },
        });
        if (res.data) {
          setStatus('success');
          setMessage((res.data as any).message || 'You have been successfully unsubscribed from marketing emails.');
        } else {
          setStatus('error');
          setMessage('Unable to process unsubscribe request or token expired.');
        }
      } catch {
        setStatus('error');
        setMessage('Network error processing your request. Please try again or contact privacy@clubhub.app.');
      }
    }

    performUnsubscribe();
  }, [token]);

  return (
    <div className="w-full max-w-md p-8 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl text-center space-y-5">
      {status === 'loading' && (
        <div className="space-y-4">
          <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <h2 className="text-lg font-bold text-white">Processing your unsubscribe request...</h2>
          <p className="text-xs text-slate-400">Honoring CAN-SPAM and GDPR opt-out preferences.</p>
        </div>
      )}

      {status === 'success' && (
        <div className="space-y-4 animate-in fade-in duration-300">
          <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-white">Unsubscribed Successfully</h2>
          <p className="text-xs text-slate-300 leading-relaxed">{message}</p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition"
            >
              <ArrowLeft className="w-4 h-4" /> Return to ClubHub
            </Link>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="space-y-4 animate-in fade-in duration-300">
          <div className="w-12 h-12 rounded-full bg-rose-500/15 text-rose-400 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-white">Unsubscribe Request</h2>
          <p className="text-xs text-slate-300 leading-relaxed">{message}</p>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400">
            For direct assistance, email{' '}
            <a href="mailto:privacy@clubhub.app" className="text-indigo-400 underline">
              privacy@clubhub.app
            </a>
          </div>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition"
            >
              <ArrowLeft className="w-4 h-4" /> Return to ClubHub
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center p-4">
        <Suspense
          fallback={
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          }
        >
          <UnsubscribeContent />
        </Suspense>
      </main>
    </div>
  );
}
