'use client';

import React from 'react';
import { Navbar } from '@/components/navbar';
import { WebCalendarView } from '@/components/web-calendar-view';
import { Calendar as CalendarIcon } from 'lucide-react';

export default function CalendarPage() {
  return (
    <div className="min-h-screen bg-app text-ink-primary flex flex-col">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <p className="text-xs font-medium text-ink-secondary uppercase tracking-wider mb-1.5">
              University &amp; Club Life
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-ink-primary tracking-tight flex items-center gap-2.5">
              <CalendarIcon className="w-6 h-6 text-accent-primary" strokeWidth={1.5} />
              <span>Campus Calendar</span>
            </h1>
            <p className="text-xs sm:text-sm text-ink-secondary mt-1 max-w-xl">
              Switch between full Month, 7-day Week, and Agenda views. Browse all campus events or toggle strictly to your confirmed RSVPs.
            </p>
          </div>
        </div>

        <WebCalendarView mode="standalone" />
      </main>
    </div>
  );
}
