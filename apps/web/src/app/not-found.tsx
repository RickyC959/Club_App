import React from 'react';
import Link from 'next/link';
import { Compass, Calendar, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-app text-ink-primary flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="w-16 h-16 rounded-xl bg-accent-soft border border-hairline text-accent-primary flex items-center justify-center mx-auto">
          <Compass className="w-8 h-8" strokeWidth={1.5} />
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-ink-primary">
            Page or Event Not Found
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            The event, club, or resource you are looking for may have been moved, rescheduled, or concluded.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-accent-primary hover:bg-accent-hover text-accent-on-primary font-semibold text-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            Back to Discover
          </Link>
          <Link
            href="/calendar"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-surface hover:bg-elevated border border-hairline text-ink-primary font-medium text-sm transition-colors"
          >
            <Calendar className="w-4 h-4 text-accent-primary" strokeWidth={1.5} />
            Campus Calendar
          </Link>
        </div>
      </div>
    </div>
  );
}
