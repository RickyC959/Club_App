import Link from 'next/link';
import { COLOR_TOKENS } from '@clubhub/shared';

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-2xl space-y-6">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-sm font-medium">
          <span>✨ Calendar-First Club Platform</span>
        </div>
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight">
          Welcome to <span className="text-indigo-400">ClubHub</span>
        </h1>
        <p className="text-lg text-slate-400">
          Centralizing club discovery, event scheduling, and RSVP management for university campuses and post-grad adult communities.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          <Link
            href="/studio"
            className="px-6 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold text-white transition-colors"
          >
            Launch Officer Studio
          </Link>
          <Link
            href="/login"
            className="px-6 py-3 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold text-slate-200 border border-slate-700 transition-colors"
          >
            Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
