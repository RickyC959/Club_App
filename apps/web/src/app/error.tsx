'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled web client error:', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-app text-ink-primary flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="w-16 h-16 rounded-xl bg-status-destructive-tint border border-hairline text-status-destructive flex items-center justify-center mx-auto">
          <AlertTriangle className="w-8 h-8" strokeWidth={1.5} />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            Something went wrong
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            An unexpected error occurred while loading this campus view.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center">
          <button
            onClick={() => reset()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-accent-primary hover:bg-accent-hover text-accent-on-primary font-semibold text-sm transition-colors"
          >
            <RotateCcw className="w-4 h-4" strokeWidth={1.5} />
            Try Again
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-surface hover:bg-elevated border border-hairline text-ink-primary font-medium text-sm transition-colors"
          >
            <Home className="w-4 h-4 text-ink-secondary" strokeWidth={1.5} />
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
