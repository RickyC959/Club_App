'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Navbar } from '@/components/navbar';
import { PerkIcon } from '@/components/perk-badge';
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
  ChevronRight,
  Utensils,
  Briefcase,
  Music,
  Check,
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
    <div className="min-h-screen bg-app text-ink-primary flex flex-col">
      <Navbar />

      {notice === 'account_deleted' && (
        <div className="bg-status-success-tint border-b border-hairline py-3.5 px-4 text-center text-xs sm:text-sm font-semibold text-status-success flex items-center justify-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" strokeWidth={1.5} />
          <span>Your ClubHub account and all associated personal data have been permanently removed.</span>
        </div>
      )}

      {/* Hero Section */}
      <section className="pt-16 pb-20 sm:pt-24 sm:pb-28 border-b border-hairline bg-surface">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-accent-soft border border-hairline text-accent-primary text-xs sm:text-sm font-semibold tracking-wide">
            <Calendar className="w-4 h-4 text-accent-primary" strokeWidth={1.5} />
            <span>The Calendar-First Campus Experience</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold tracking-[-0.02em] text-ink-primary leading-[1.08]">
            Your Campus Life. <br />
            <span className="text-accent-primary">
              One Live Calendar.
            </span>
          </h1>

          <p className="max-w-2xl mx-auto text-base sm:text-lg text-ink-secondary leading-[1.5]">
            No more scattered Instagram stories or dead Discord channels. Discover events happening on campus today, RSVP in one tap, and auto-sync with your Google or Apple Calendar.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2">
            <a
              href="#events-explorer"
              className="px-6 py-3 rounded-lg bg-accent-primary hover:bg-accent-hover font-semibold text-accent-on-primary text-sm sm:text-base transition flex items-center gap-2 group"
            >
              <span>Explore Live Events</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" strokeWidth={1.5} />
            </a>

            {user ? (
              <Link
                href="/dashboard"
                className="px-6 py-3 rounded-lg bg-elevated hover:bg-app font-semibold text-ink-primary text-sm sm:text-base border border-hairline transition flex items-center gap-2"
              >
                <Calendar className="w-4 h-4 text-accent-primary" strokeWidth={1.5} />
                Go to My Schedule
              </Link>
            ) : (
              <Link
                href="/login"
                className="px-6 py-3 rounded-lg bg-elevated hover:bg-app font-semibold text-ink-primary text-sm sm:text-base border border-hairline transition"
              >
                Sign In / Join Campus
              </Link>
            )}
          </div>

          {/* Quick Metrics */}
          <div className="pt-8 flex flex-wrap items-center justify-center gap-6 sm:gap-12 text-ink-secondary text-xs sm:text-sm border-t border-hairline max-w-xl mx-auto tabular-nums">
            <div className="flex items-center gap-2">
              <span className="text-status-success font-semibold text-base">100% Free</span>
              <span>for all students</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-accent-primary font-semibold text-base">1-Tap</span>
              <span>iCal / Google sync</span>
            </div>
            <div className="flex items-center gap-2">
              <Utensils className="w-4 h-4 text-accent-secondary" strokeWidth={1.5} />
              <span className="text-ink-primary font-semibold text-base">Free Food</span>
              <span>radar alerts</span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Event Explorer (No Login Wall!) */}
      <section id="events-explorer" className="py-12 sm:py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex-1 w-full">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 text-accent-primary text-xs font-semibold uppercase tracking-wider mb-1">
              <Clock className="w-3.5 h-3.5 text-accent-secondary" strokeWidth={1.5} /> Live Campus Schedule
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold text-ink-primary tracking-[-0.02em]">
              What’s Happening on Campus
            </h2>
            <p className="text-sm text-ink-secondary mt-1">
              Browse public events hosted by registered campus clubs. No account required to view.
            </p>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" strokeWidth={1.5} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, club, food..."
              className="w-full pl-9 pr-4 py-2 rounded-lg bg-surface border border-hairline text-xs text-ink-primary placeholder-ink-muted focus:outline-none focus:border-accent-primary transition"
            />
          </div>
        </div>

        {/* Filter Chips Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-4 scrollbar-none mb-6">
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition tabular-nums ${
              activeFilter === 'all'
                ? 'bg-accent-primary text-accent-on-primary'
                : 'bg-surface border border-hairline text-ink-secondary hover:text-ink-primary'
            }`}
          >
            All Events ({events.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('today')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
              activeFilter === 'today'
                ? 'bg-accent-primary text-accent-on-primary'
                : 'bg-surface border border-hairline text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Clock className="w-3.5 h-3.5" strokeWidth={1.5} /> Today
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('weekend')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
              activeFilter === 'weekend'
                ? 'bg-accent-primary text-accent-on-primary'
                : 'bg-surface border border-hairline text-ink-secondary hover:text-ink-primary'
            }`}
          >
            This Weekend
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('food')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
              activeFilter === 'food'
                ? 'bg-accent-primary text-accent-on-primary'
                : 'bg-surface border border-hairline text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Utensils className="w-3.5 h-3.5" strokeWidth={1.5} /> Free Food & Drinks
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('career')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
              activeFilter === 'career'
                ? 'bg-accent-primary text-accent-on-primary'
                : 'bg-surface border border-hairline text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" strokeWidth={1.5} /> Career & Tech
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('social')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
              activeFilter === 'social'
                ? 'bg-accent-primary text-accent-on-primary'
                : 'bg-surface border border-hairline text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Music className="w-3.5 h-3.5" strokeWidth={1.5} /> Socials & Mixers
          </button>
        </div>

        {/* Events Grid */}
        {loading ? (
          <div className="py-20 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-accent-primary border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-ink-secondary">Loading campus calendar...</p>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="py-16 text-center rounded-xl border border-hairline bg-surface p-8 space-y-3">
            <Calendar className="w-10 h-10 text-ink-muted mx-auto" strokeWidth={1.5} />
            <h3 className="text-base font-semibold text-ink-primary">No events match your filter</h3>
            <p className="text-xs text-ink-secondary max-w-sm mx-auto">
              Try selecting a different filter chip or clear your search query to see upcoming campus events.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-lg bg-elevated hover:bg-app border border-hairline text-xs font-semibold text-ink-primary transition"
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
                  className="group rounded-xl bg-surface border border-hairline hover:border-accent-primary transition-colors overflow-hidden flex flex-col"
                >
                  {/* Event Flyer / Card Header */}
                  <div className="relative aspect-[16/9] w-full bg-elevated overflow-hidden border-b border-hairline">
                    {ev.flyer_image_url ? (
                      <img
                        src={ev.flyer_image_url}
                        alt={ev.title}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-elevated p-4 text-center">
                        <Calendar className="w-9 h-9 text-accent-primary opacity-60 mb-2" strokeWidth={1.5} />
                        <span className="text-xs font-medium text-ink-secondary line-clamp-1">{ev.title}</span>
                      </div>
                    )}

                    {/* Date Badge */}
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-surface border border-hairline text-[11px] font-semibold text-ink-primary tabular-nums">
                      {formattedDate} • {formattedTime}
                    </div>

                    {/* Going Counter */}
                    <div className="absolute bottom-3 right-3 px-2.5 py-0.5 rounded-full bg-surface border border-hairline text-[11px] font-semibold text-status-success flex items-center gap-1 tabular-nums">
                      <Users className="w-3 h-3" strokeWidth={1.5} />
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
                            <div className="w-4 h-4 rounded-full bg-accent-soft text-[9px] flex items-center justify-center text-accent-primary font-bold">
                              {ev.primary_club.name[0]}
                            </div>
                          )}
                          <span className="text-xs font-semibold text-accent-primary truncate">
                            {ev.primary_club.name}
                          </span>
                          {ev.primary_club.is_verified && (
                            <Check className="w-3 h-3 text-status-success shrink-0" strokeWidth={2} />
                          )}
                        </div>
                      )}

                      <h3 className="text-base font-semibold text-ink-primary group-hover:text-accent-primary transition-colors line-clamp-2">
                        {ev.title}
                      </h3>

                      <div className="flex items-center gap-1.5 text-xs text-ink-secondary mt-2">
                        <MapPin className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.5} />
                        <span className="truncate">{ev.location_name}</span>
                      </div>
                    </div>

                    {/* Perks strip & Action link */}
                    <div className="pt-3 border-t border-hairline flex items-center justify-between">
                      <div className="flex flex-wrap gap-1.5">
                        {ev.perks && ev.perks.slice(0, 2).map((p) => {
                          const perk = PERKS[p as keyof typeof PERKS];
                          if (!perk) return null;
                          return (
                            <span
                              key={p}
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-accent-soft text-accent-primary"
                            >
                              <PerkIcon perkId={p} className="w-3 h-3" />
                              {perk.label}
                            </span>
                          );
                        })}
                      </div>

                      <span className="text-xs font-semibold text-accent-primary group-hover:translate-x-0.5 transition-transform flex items-center gap-1 shrink-0">
                        RSVP <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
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
      <section className="py-12 bg-surface border-t border-b border-hairline">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold text-ink-primary tracking-[-0.02em]">
                Active Campus Clubs
              </h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Join student organizations, attend workshops, and get involved.
              </p>
            </div>
            <Link
              href="/dashboard?tab=clubs"
              className="text-xs font-semibold text-accent-primary hover:opacity-80 transition flex items-center gap-1"
            >
              Browse All <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {clubs.slice(0, 8).map((club) => (
              <Link
                key={club.id}
                href={`/c/${club.slug}`}
                className="p-4 rounded-xl bg-app border border-hairline hover:border-accent-primary transition group flex flex-col justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-elevated border border-hairline overflow-hidden shrink-0 flex items-center justify-center font-semibold text-ink-primary text-sm">
                    {club.avatar_url ? (
                      <img src={club.avatar_url} alt={club.name} className="w-full h-full object-cover" />
                    ) : (
                      club.name[0]
                    )}
                  </div>
                  <div className="truncate">
                    <p className="text-sm font-semibold text-ink-primary group-hover:text-accent-primary transition-colors truncate">
                      {club.name}
                    </p>
                    {club.is_verified && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-status-success font-medium">
                        <Check className="w-3 h-3" strokeWidth={2} /> Verified Club
                      </span>
                    )}
                  </div>
                </div>

                {club.tags && club.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {club.tags.slice(0, 2).map((tag) => (
                      <span key={tag} className="text-[11px] text-ink-secondary bg-elevated px-2.5 py-0.5 rounded-full">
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
          <h2 className="text-2xl sm:text-3xl font-semibold text-ink-primary tracking-[-0.02em]">
            Built Specifically for University Students
          </h2>
          <p className="text-sm text-ink-secondary max-w-xl mx-auto mt-2">
            No bloated social network feeds. ClubHub focuses on what matters: your time, your calendar, and real campus engagement.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <div className="p-6 rounded-xl bg-surface border border-hairline space-y-3">
            <div className="w-10 h-10 rounded-lg bg-accent-soft flex items-center justify-center text-accent-primary">
              <Calendar className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-base font-semibold text-ink-primary">1-Tap Calendar Subscription</h3>
            <p className="text-xs text-ink-secondary leading-[1.5]">
              Subscribe once to your personal live iCal feed. Every time you RSVP or follow a club, the event shows up in Apple Calendar or Google Calendar automatically.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-surface border border-hairline space-y-3">
            <div className="w-10 h-10 rounded-lg bg-accent-soft flex items-center justify-center text-accent-secondary">
              <Sparkles className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-base font-semibold text-ink-primary">Perk-First Radar</h3>
            <p className="text-xs text-ink-secondary leading-[1.5]">
              Find free food, merch giveaways, resume reviews, and boba socials across campus with specialized filter tags curated by club officers.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-surface border border-hairline space-y-3">
            <div className="w-10 h-10 rounded-lg bg-status-success-tint flex items-center justify-center text-status-success">
              <Shield className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-base font-semibold text-ink-primary">Digital Check-in Passes</h3>
            <p className="text-xs text-ink-secondary leading-[1.5]">
              RSVP to get a unique digital pass. Club officers scan your pass in seconds at the door for instant check-in without manual spreadsheets.
            </p>
          </div>
        </div>
      </section>

      {/* Mobile App CTA Section */}
      <section className="py-12 bg-surface border-t border-hairline">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-3 text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-soft border border-hairline text-accent-primary text-xs font-semibold">
              <Smartphone className="w-3.5 h-3.5" strokeWidth={1.5} /> Mobile Companion App
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold text-ink-primary tracking-[-0.02em]">
              Get ClubHub on iOS & Android
            </h2>
            <p className="text-sm text-ink-secondary max-w-md">
              Take your passes on the go, receive room change push notifications, and scan QR codes seamlessly.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-app p-4 rounded-xl border border-hairline">
            <img
              src="https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=https://expo.dev"
              alt="Download App QR"
              className="w-24 h-24 rounded-lg bg-white p-1 border border-hairline"
            />
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-ink-primary">Scan with Camera</p>
              <p className="text-ink-secondary">Instant launch on iOS / Android</p>
              <span className="inline-flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-status-success">
                <span className="w-1.5 h-1.5 rounded-full bg-status-success" />
                Live on Expo SDK 58
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-hairline bg-app py-10 text-xs text-ink-secondary">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-ink-primary">ClubHub, Inc.</span>
              <span>• Calendar-First Student Engagement</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link href="/terms" className="hover:text-ink-primary transition">
                Terms of Service
              </Link>
              <Link href="/privacy" className="hover:text-ink-primary transition">
                Privacy Policy
              </Link>
              <Link href="/dmca" className="hover:text-ink-primary transition">
                DMCA Copyright
              </Link>
              <Link href="/login" className="hover:text-ink-primary transition">
                Sign In
              </Link>
              <Link href="/studio" className="hover:text-ink-primary transition">
                Officer Studio
              </Link>
            </div>
          </div>

          <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-ink-muted">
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
        <div className="min-h-screen bg-app text-ink-primary flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
