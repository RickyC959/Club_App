'use client';

import React from 'react';
import { Navbar } from '@/components/navbar';
import { WebCalendarView } from '@/components/web-calendar-view';
import { Calendar as CalendarIcon, Sparkles } from 'lucide-react';

export default function CalendarPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-6">
        {/* Header Title */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-xs font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5" /> University & Club Life
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2.5">
              <CalendarIcon className="w-7 h-7 text-indigo-400" />
              <span>Campus Calendar</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">
              Switch between full Month, 7-day Week, and Agenda views. Browse all campus events or toggle strictly to your confirmed RSVPs.
            </p>
          </div>
        </div>

        {/* Embedded Interactive Calendar Component */}
        <WebCalendarView mode="standalone" />
      </main>
    </div>
  );
}
