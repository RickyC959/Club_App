'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Navbar } from '@/components/navbar';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { PERKS } from '@clubhub/shared';
import {
  Calendar,
  MapPin,
  Users,
  Search,
  Sparkles,
  ArrowRight,
  Shield,
  Smartphone,
  CheckCircle2,
  Clock,
  Filter,
  Flame,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';

interface Club {
  id: string;
  name: string;
  slug: string;
  avatar_url?: string | null;
  is_verified: boolean;
  tags?: string[];
  follower_count?: number;
}

interface EventItem {
  id: string;
  title: string;
  description: string;
  start_time: string;
  end_time: string;
  location_name: string;
  location_address?: string;
  flyer_image_url?: string | null;
  perks: string[];
  going_count: number;
  interested_count: number;
  primary_club?: {
    id: string;
    name: string;
    slug: string;
    avatar_url?: string | null;
    is_verified: boolean;
  };
}

function HomeContent() {
  const searchParams = useSearchParams();
  const notice = searchParams.get('notice');

  const { user } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'today' | 'weekend' | 'food' | 'career' | 'social'>('all');

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        // Fetch all hubs
        const hubsRes = await apiClient.GET('/hubs', {});
        const hubsList = (hubsRes.data as any[]) || [];
        const activeHubId = user?.active_hub_id || hubsList[0]?.id;

        if (activeHubId) {
          // Fetch events from discover endpoint (public)
          const evRes = await apiClient.GET('/hubs/{hub_id}/discover', {
            params: { path: { hub_id: activeHubId } },
          });
          if (evRes.data) {
            setEvents(evRes.data as unknown as EventItem[]);
          }

          // Fetch clubs for this hub
          const clRes = await apiClient.GET('/clubs', {
            params: { query: { hub_id: activeHubId } },
          });
          if (clRes.data) {
            setClubs(clRes.data as unknown as Club[]);
          }
        }
      } catch (err) {
        console.error('Failed fetching landing data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [user?.active_hub_id]);

  const filteredEvents = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    return events.filter((ev) => {
      // Query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = ev.title.toLowerCase().includes(q);
        const matchesClub = ev.primary_club?.name.toLowerCase().includes(q) || false;
        const matchesLocation = ev.location_name.toLowerCase().includes(q);
        const matchesPerks = ev.perks?.some((p) => p.toLowerCase().includes(q));
        if (!matchesTitle && !matchesClub && !matchesLocation && !matchesPerks) {
          return false;
        }
      }

      // Category filters
      const evDate = new Date(ev.start_time);
      const evDateStr = ev.start_time.split('T')[0];

      if (activeFilter === 'today') {
        return evDateStr === todayStr;
      }

      if (activeFilter === 'weekend') {
        const day = evDate.getDay();
        return day === 0 || day === 5 || day === 6; // Fri, Sat, Sun
      }

      if (activeFilter === 'food') {
        return ev.perks?.includes('free_food') || ev.perks?.includes('free_boba') || ev.perks?.includes('free_pizza');
      }

      if (activeFilter === 'career') {
        return (
          ev.perks?.includes('resume_review') ||
          ev.title.toLowerCase().includes('career') ||
          ev.title.toLowerCase().includes('workshop') ||
          ev.title.toLowerCase().includes('networking')
        );
      }

      if (activeFilter === 'social') {
        return (
          ev.perks?.includes('music') ||
          ev.perks?.includes('games') ||
          ev.title.toLowerCase().includes('social') ||
          ev.title.toLowerCase().includes('night') ||
          ev.title.toLowerCase().includes('party')
        );
      }

      return true;
    });
  }, [events, searchQuery, activeFilter]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      {notice === 'account_deleted' && (
        <div className="bg-emerald-500/15 border-b border-emerald-500/30 py-3.5 px-4 text-center text-xs sm:text-sm font-semibold text-emerald-300 flex items-center justify-center gap-2 animate-in fade-in duration-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Your ClubHub account and all associated personal data have been permanently removed.</span>
        </div>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28 border-b border-slate-800/80 bg-gradient-to-b from-indigo-950/20 via-slate-950 to-slate-950">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(99,102,241,0.15),rgba(255,255,255,0))]" />

        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs sm:text-sm font-semibold tracking-wide animate-in fade-in slide-in-from-top-4 duration-500">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span>The Calendar-First Campus Experience</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-white leading-[1.1]">
            Your Campus Life. <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-sky-300 to-indigo-300">
              One Live Calendar.
            </span>
          </h1>

          <p className="max-w-2xl mx-auto text-base sm:text-lg text-slate-400 leading-relaxed">
            No more scattered Instagram stories or dead Discord channels. Discover events happening on campus today, RSVP in one tap, and auto-sync with your Google or Apple Calendar.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2">
            <a
              href="#events-explorer"
              className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-white text-sm sm:text-base transition shadow-lg shadow-indigo-600/30 flex items-center gap-2 group"
            >
              <span>Explore Live Events</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </a>

            {user ? (
              <Link
                href="/dashboard"
                className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 font-semibold text-slate-200 text-sm sm:text-base border border-slate-700 transition flex items-center gap-2"
              >
                <Calendar className="w-4 h-4 text-indigo-400" />
                Go to My Schedule
              </Link>
            ) : (
              <Link
                href="/login"
                className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 font-semibold text-slate-200 text-sm sm:text-base border border-slate-700 transition"
              >
                Sign In / Join Campus
              </Link>
            )}
          </div>

          {/* Quick Metrics */}
          <div className="pt-8 flex flex-wrap items-center justify-center gap-6 sm:gap-12 text-slate-400 text-xs sm:text-sm border-t border-slate-900/60 max-w-xl mx-auto">
            <div className="flex items-center gap-2">
              <span className="text-emerald-400 font-bold text-base">100% Free</span>
              <span>for all students</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-indigo-400 font-bold text-base">1-Tap</span>
              <span>iCal / Google sync</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-amber-400 font-bold text-base">🍕 Free Food</span>
              <span>radar alerts</span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Event Explorer (No Login Wall!) */}
      <section id="events-explorer" className="py-12 sm:py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex-1 w-full">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
              <Flame className="w-4 h-4 text-amber-400" /> Live Campus Schedule
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              What’s Happening on Campus
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Browse public events hosted by registered campus clubs. No account required to view.
            </p>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, club, food..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
            />
          </div>
        </div>

        {/* Filter Chips Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-4 scrollbar-none mb-6">
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
              activeFilter === 'all'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            All Events ({events.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('today')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
              activeFilter === 'today'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-400" /> Today
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('weekend')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
              activeFilter === 'weekend'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            This Weekend
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('food')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
              activeFilter === 'food'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            🍕 Free Food & Drinks
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('career')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
              activeFilter === 'career'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            💼 Career & Tech
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('social')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
              activeFilter === 'social'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            🎉 Socials & Mixers
          </button>
        </div>

        {/* Events Grid */}
        {loading ? (
          <div className="py-20 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-slate-400">Loading campus calendar...</p>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="py-16 text-center rounded-2xl border border-slate-800 bg-slate-900/40 p-8 space-y-3">
            <Calendar className="w-12 h-12 text-slate-600 mx-auto" />
            <h3 className="text-base font-bold text-white">No events match your filter</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Try selecting a different filter chip or clear your search query to see upcoming campus events.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEvents.map((ev) => {
              const startDate = new Date(ev.start_time);
              const formattedDate = startDate.toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              });
              const formattedTime = startDate.toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
              });

              return (
                <Link
                  key={ev.id}
                  href={`/e/${ev.id}`}
                  className="group rounded-2xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 transition-all overflow-hidden flex flex-col shadow-lg hover:shadow-indigo-500/10"
                >
                  {/* Event Flyer / Card Header */}
                  <div className="relative aspect-[16/9] w-full bg-slate-800 overflow-hidden">
                    {ev.flyer_image_url ? (
                      <img
                        src={ev.flyer_image_url}
                        alt={ev.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-tr from-slate-900 to-indigo-950/40 p-4 text-center">
                        <Calendar className="w-10 h-10 text-indigo-400/50 mb-2" />
                        <span className="text-xs font-medium text-slate-400 line-clamp-1">{ev.title}</span>
                      </div>
                    )}

                    {/* Date Badge */}
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur-md border border-slate-800 text-[11px] font-bold text-white shadow">
                      {formattedDate} • {formattedTime}
                    </div>

                    {/* Going Counter */}
                    <div className="absolute bottom-3 right-3 px-2 py-0.5 rounded-full bg-slate-950/80 backdrop-blur-md border border-slate-800 text-[11px] font-semibold text-emerald-400 flex items-center gap-1 shadow">
                      <Users className="w-3 h-3" />
                      <span>{ev.going_count} Going</span>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      {/* Host Club Row */}
                      {ev.primary_club && (
                        <div className="flex items-center gap-2 mb-1.5">
                          {ev.primary_club.avatar_url ? (
                            <img
                              src={ev.primary_club.avatar_url}
                              alt={ev.primary_club.name}
                              className="w-4 h-4 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-4 h-4 rounded-full bg-indigo-600 text-[9px] flex items-center justify-center text-white font-bold">
                              {ev.primary_club.name[0]}
                            </div>
                          )}
                          <span className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 truncate">
                            {ev.primary_club.name}
                          </span>
                          {ev.primary_club.is_verified && (
                            <span className="text-[10px] text-sky-400">✓</span>
                          )}
                        </div>
                      )}

                      <h3 className="text-base font-bold text-white group-hover:text-indigo-300 transition-colors line-clamp-2">
                        {ev.title}
                      </h3>

                      <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">{ev.location_name}</span>
                      </div>
                    </div>

                    {/* Perks strip & Action link */}
                    <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                      <div className="flex flex-wrap gap-1">
                        {ev.perks && ev.perks.slice(0, 2).map((p) => {
                          const perk = PERKS[p as keyof typeof PERKS];
                          if (!perk) return null;
                          return (
                            <span
                              key={p}
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300"
                            >
                              {perk.icon} {perk.label}
                            </span>
                          );
                        })}
                      </div>

                      <span className="text-xs font-bold text-indigo-400 group-hover:translate-x-0.5 transition-transform flex items-center gap-1 shrink-0">
                        RSVP <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Featured Clubs Strip */}
      <section className="py-12 bg-slate-900/40 border-t border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                Active Campus Clubs
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Join student organizations, attend workshops, and get involved.
              </p>
            </div>
            <Link
              href="/dashboard?tab=clubs"
              className="text-xs font-bold text-indigo-400 hover:text-indigo-300 transition flex items-center gap-1"
            >
              Browse All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {clubs.slice(0, 8).map((club) => (
              <Link
                key={club.id}
                href={`/c/${club.slug}`}
                className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500/40 transition group flex flex-col justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 overflow-hidden shrink-0 flex items-center justify-center font-bold text-white text-sm">
                    {club.avatar_url ? (
                      <img src={club.avatar_url} alt={club.name} className="w-full h-full object-cover" />
                    ) : (
                      club.name[0]
                    )}
                  </div>
                  <div className="truncate">
                    <p className="text-sm font-bold text-white group-hover:text-indigo-400 transition-colors truncate">
                      {club.name}
                    </p>
                    {club.is_verified && (
                      <span className="text-[10px] text-sky-400 font-semibold">✓ Verified Club</span>
                    )}
                  </div>
                </div>

                {club.tags && club.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-3">
                    {club.tags.slice(0, 2).map((tag) => (
                      <span key={tag} className="text-[10px] text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Value Pillars */}
      <section className="py-16 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-12">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Built Specifically for University Students
          </h2>
          <p className="text-sm text-slate-400 max-w-xl mx-auto mt-2">
            No bloated social network feeds. ClubHub focuses on what matters: your time, your calendar, and real campus engagement.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
              <Calendar className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white">1-Tap Calendar Subscription</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Subscribe once to your personal live iCal feed. Every time you RSVP or follow a club, the event shows up in Apple Calendar or Google Calendar automatically.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white">Perk-First Radar</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Find free food, merch giveaways, resume reviews, and boba socials across campus with specialized filter tags curated by club officers.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <Shield className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white">Digital Check-in Passes</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              RSVP to get a unique digital pass. Club officers scan your pass in seconds at the door for instant check-in without manual spreadsheets.
            </p>
          </div>
        </div>
      </section>

      {/* Mobile App CTA Section */}
      <section className="py-12 bg-gradient-to-r from-indigo-950/40 via-slate-900 to-indigo-950/40 border-t border-slate-800/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-3 text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold">
              <Smartphone className="w-3.5 h-3.5" /> Mobile Companion App
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Get ClubHub on iOS & Android
            </h2>
            <p className="text-sm text-slate-400 max-w-md">
              Take your passes on the go, receive room change push notifications, and scan QR codes seamlessly.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-slate-900 p-4 rounded-2xl border border-slate-800 shadow-xl">
            <img
              src="https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=https://expo.dev"
              alt="Download App QR"
              className="w-24 h-24 rounded-lg bg-white p-1"
            />
            <div className="space-y-1 text-xs">
              <p className="font-bold text-white">Scan with Camera</p>
              <p className="text-slate-400">Instant launch on iOS / Android</p>
              <span className="inline-block mt-1 text-[11px] font-semibold text-emerald-400">
                ● Live on Expo SDK 58
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950 py-10 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-300">ClubHub, Inc.</span>
              <span>• Calendar-First Student Engagement</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link href="/terms" className="hover:text-slate-300 transition">
                Terms of Service
              </Link>
              <Link href="/privacy" className="hover:text-slate-300 transition">
                Privacy Policy
              </Link>
              <Link href="/dmca" className="hover:text-slate-300 transition">
                DMCA Copyright
              </Link>
              <Link href="/login" className="hover:text-slate-300 transition">
                Sign In
              </Link>
              <Link href="/studio" className="hover:text-slate-300 transition">
                Officer Studio
              </Link>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-600">
            <p>100 Bay State Road, Boston, MA 02215, United States • support@clubhub.app</p>
            <p>© {new Date().getFullYear()} ClubHub, Inc. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
