'use client';

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Navbar } from '@/components/navbar';
import { WebCalendarView } from '@/components/web-calendar-view';
import { useAuth } from '@/lib/auth-context';
import { apiClient } from '@/lib/api';
import { PERKS, formatCoHostLabel } from '@clubhub/shared';
import {
  Calendar as CalendarIcon,
  MapPin,
  Users,
  Search,
  Sparkles,
  Shield,
  Download,
  Copy,
  Check,
  CheckCircle2,
  Star,
  XCircle,
  ExternalLink,
  ChevronRight,
  Filter,
  Heart,
  Globe,
  Radio,
  LayoutGrid,
  List,
  Settings,
  AlertTriangle,
  Trash2,
  X,
} from 'lucide-react';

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
  user_state?: {
    rsvp_status: 'going' | 'interested' | 'none';
    is_hidden: boolean;
  };
  primary_club?: {
    id: string;
    name: string;
    slug: string;
    avatar_url?: string | null;
    is_verified: boolean;
  };
}

interface ClubItem {
  id: string;
  name: string;
  slug: string;
  description?: string;
  avatar_url?: string | null;
  is_verified: boolean;
  tags?: string[];
  user_role?: string | null;
  follower_count?: number;
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');

  const { user, logout, isLoading, managedClubs } = useAuth();
  const [activeTab, setActiveTab] = useState<'schedule' | 'feed' | 'clubs' | 'settings'>('schedule');

  const [scheduleEvents, setScheduleEvents] = useState<EventItem[]>([]);
  const [feedEvents, setFeedEvents] = useState<EventItem[]>([]);
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [scheduleFilter, setScheduleFilter] = useState<'upcoming' | 'past'>('upcoming');
  const [scheduleViewType, setScheduleViewType] = useState<'calendar' | 'cards'>('calendar');
  const [feedFilter, setFeedFilter] = useState<'all' | 'food' | 'career' | 'social'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [copiedSyncUrl, setCopiedSyncUrl] = useState(false);

  // GitHub-Style Danger Zone Deletion
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const normalizedDeleteConfirmation = deleteConfirmation.trim().toLowerCase();
  const isDeleteAllowed =
    normalizedDeleteConfirmation === 'delete my account' ||
    (Boolean(user?.email) && normalizedDeleteConfirmation === (user?.email || '').toLowerCase());

  const handleDeleteAccount = async () => {
    if (!isDeleteAllowed || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await apiClient.DELETE('/users/me', {
        body: {
          confirmation: deleteConfirmation.trim(),
        },
      });
      if (res.error) {
        setDeleteError((res.error as any)?.detail || 'Failed to delete account. Please try again.');
        setIsDeleting(false);
        return;
      }
      setShowDeleteModal(false);
      logout();
      router.push('/?notice=account_deleted');
    } catch (err: any) {
      setDeleteError(err?.message || 'A network error occurred while deleting your account.');
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    if (tabParam === 'feed' || tabParam === 'clubs' || tabParam === 'schedule' || tabParam === 'settings') {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  // Load schedule and clubs
  const loadDashboardData = async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      // 1. Fetch user's RSVPs (my_schedule)
      const calRes = await apiClient.GET('/me/calendar', {
        params: { query: { mode: 'my_schedule' } },
      });
      if (calRes.data) {
        setScheduleEvents(calRes.data as unknown as EventItem[]);
      }

      // 2. Fetch campus feed events
      const hubId = user.active_hub_id;
      if (hubId) {
        const feedRes = await apiClient.GET('/hubs/{hub_id}/discover', {
          params: { path: { hub_id: hubId } },
        });
        if (feedRes.data) {
          setFeedEvents(feedRes.data as unknown as EventItem[]);
        }

        // 3. Fetch clubs
        const clubsRes = await apiClient.GET('/clubs', {
          params: { query: { hub_id: hubId } },
        });
        if (clubsRes.data) {
          setClubs(clubsRes.data as unknown as ClubItem[]);
        }
      }
    } catch (err) {
      console.error('Failed loading dashboard:', err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadDashboardData();
    }
  }, [user]);

  // Quick RSVP updater
  const handleUpdateRsvp = async (eventId: string, newStatus: 'going' | 'interested' | 'none') => {
    try {
      await apiClient.PUT('/events/{event_id}/state', {
        params: { path: { event_id: eventId } },
        body: { rsvp_status: newStatus },
      });

      // Update schedule list
      setScheduleEvents((prev) => {
        if (newStatus === 'none') {
          return prev.filter((ev) => ev.id !== eventId);
        }
        return prev.map((ev) => {
          if (ev.id === eventId) {
            return {
              ...ev,
              user_state: { ...(ev.user_state || { is_hidden: false }), rsvp_status: newStatus },
            };
          }
          return ev;
        });
      });

      // Update feed list
      setFeedEvents((prev) =>
        prev.map((ev) => {
          if (ev.id === eventId) {
            return {
              ...ev,
              user_state: { ...(ev.user_state || { is_hidden: false }), rsvp_status: newStatus },
            };
          }
          return ev;
        })
      );
    } catch (err) {
      console.error('RSVP update error:', err);
    }
  };

  // Club follow / unfollow toggle
  const handleToggleFollowClub = async (club: ClubItem) => {
    const isFollowed = Boolean(club.user_role);
    try {
      if (isFollowed) {
        await apiClient.DELETE('/clubs/{club_id}/follow', {
          params: { path: { club_id: club.id } },
        });
      } else {
        await apiClient.POST('/clubs/{club_id}/follow', {
          params: { path: { club_id: club.id } },
        });
      }
      setClubs((prev) =>
        prev.map((c) => (c.id === club.id ? { ...c, user_role: isFollowed ? null : 'follower' } : c))
      );
    } catch (err) {
      console.error('Follow toggle error:', err);
    }
  };

  // Calendar sync token URL
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
  const rawIcsUrl = user?.calendar_sync_token ? `${apiBase}/calendar/${user.calendar_sync_token}.ics` : '';
  const webcalUrl = rawIcsUrl.replace(/^https?:\/\//, 'webcal://');

  const handleCopySyncUrl = () => {
    if (typeof window !== 'undefined' && rawIcsUrl) {
      navigator.clipboard.writeText(rawIcsUrl);
      setCopiedSyncUrl(true);
      setTimeout(() => setCopiedSyncUrl(false), 2500);
    }
  };

  // Schedule filtering (upcoming vs past)
  const filteredSchedule = useMemo(() => {
    const now = new Date();
    return scheduleEvents.filter((ev) => {
      const end = new Date(ev.end_time);
      if (scheduleFilter === 'upcoming') {
        return end >= now;
      }
      return end < now;
    });
  }, [scheduleEvents, scheduleFilter]);

  // Feed filtering
  const filteredFeed = useMemo(() => {
    return feedEvents.filter((ev) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = ev.title.toLowerCase().includes(q);
        const matchesClub = ev.primary_club?.name.toLowerCase().includes(q) || false;
        if (!matchesTitle && !matchesClub) return false;
      }
      if (feedFilter === 'food') {
        return ev.perks?.includes('free_food') || ev.perks?.includes('free_boba');
      }
      if (feedFilter === 'career') {
        return ev.perks?.includes('resume_review') || ev.title.toLowerCase().includes('career');
      }
      if (feedFilter === 'social') {
        return ev.perks?.includes('music') || ev.title.toLowerCase().includes('social');
      }
      return true;
    });
  }, [feedEvents, searchQuery, feedFilter]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto space-y-4">
          <CalendarIcon className="w-12 h-12 text-slate-600" />
          <h2 className="text-xl font-bold text-white">Student Sign-In Required</h2>
          <p className="text-xs text-slate-400">
            Sign in with your university or personal email to access your personal schedule, sync iCal feeds, and manage club RSVPs.
          </p>
          <Link
            href="/login?redirect=/dashboard"
            className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-xs text-white transition shadow-lg shadow-indigo-600/30"
          >
            Sign In / Join Campus
          </Link>
        </div>
      </div>
    );
  }

  const isOfficer = managedClubs && managedClubs.length > 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-8">
        {/* Student Welcome Header Card */}
        <div className="p-6 rounded-2xl bg-gradient-to-r from-indigo-950/40 via-slate-900 to-slate-900 border border-slate-800 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-indigo-400 flex items-center justify-center font-black text-white text-xl shadow-lg shrink-0">
              {(user.name || user.email || 'U').substring(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  {user.name || 'Campus Student'}
                </h1>
                {user.edu_email && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                    🎓 {user.edu_email.split('@')[1]}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Quick Metrics */}
            <div className="px-3.5 py-2 rounded-xl bg-slate-950/60 border border-slate-800/80 text-center">
              <p className="text-sm font-extrabold text-emerald-400">{scheduleEvents.length}</p>
              <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">My RSVPs</p>
            </div>

            <div className="px-3.5 py-2 rounded-xl bg-slate-950/60 border border-slate-800/80 text-center">
              <p className="text-sm font-extrabold text-indigo-400">
                {clubs.filter((c) => Boolean(c.user_role)).length}
              </p>
              <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Followed Clubs</p>
            </div>

            {isOfficer && (
              <Link
                href="/studio"
                className="px-4 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold text-xs transition flex items-center gap-1.5 shadow-sm"
              >
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                Launch Officer Studio
              </Link>
            )}
          </div>
        </div>

        {/* 1-Tap Calendar Subscription Card */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400 shrink-0">
                <CalendarIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <span>1-Tap Live Calendar Feed</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                    Active
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  Subscribe once to sync all your RSVPs automatically with Apple Calendar, Google Calendar, or Outlook.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-1.5">
              <div className="flex items-center gap-2">
                <a
                  href={webcalUrl}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-bold text-xs text-white transition flex items-center gap-1.5 shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Subscribe on Laptop</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopySyncUrl}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-semibold text-xs border border-slate-700 transition flex items-center gap-1.5"
                >
                  {copiedSyncUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy iCal Link</span>
                    </>
                  )}
                </button>
              </div>

              {/* FTC / ARL Automatic Renewal & Continuous Subscription Terms */}
              <p className="text-[10px] text-slate-400 text-left sm:text-right max-w-xs leading-tight">
                <strong>Continuous Subscription:</strong> Syncs events automatically until revoked. Free plan ($0.00/yr). Cancel anytime in Account Settings or delete your account with 1-click.
              </p>
            </div>
          </div>
        </div>

        {/* Main Tab Controls */}
        <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 ${
              activeTab === 'schedule'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <CalendarIcon className="w-4 h-4" />
            <span>My Schedule ({scheduleEvents.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 ${
              activeTab === 'feed'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Campus Feed</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('clubs')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 ${
              activeTab === 'clubs'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Clubs Directory</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 ${
              activeTab === 'settings'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Account Settings</span>
          </button>
        </div>

        {/* TAB 1: MY SCHEDULE */}
        {activeTab === 'schedule' && (
          <div className="space-y-6">
            {/* View Mode Toggle & Sub-filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setScheduleViewType('calendar')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                    scheduleViewType === 'calendar'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Interactive Calendar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleViewType('cards')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                    scheduleViewType === 'cards'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>Agenda Cards</span>
                </button>
              </div>

              {scheduleViewType === 'cards' ? (
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setScheduleFilter('upcoming')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      scheduleFilter === 'upcoming' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Upcoming ({scheduleEvents.filter(ev => new Date(ev.end_time) >= new Date()).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleFilter('past')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      scheduleFilter === 'past' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Past History
                  </button>
                </div>
              ) : (
                <span className="text-xs text-slate-500">
                  Month, Week & Agenda views with 1-click RSVP
                </span>
              )}
            </div>

            {scheduleViewType === 'calendar' ? (
              <WebCalendarView initialEvents={scheduleEvents} mode="dashboard" />
            ) : loadingData ? (
              <div className="py-16 text-center text-xs text-slate-400">Loading your schedule...</div>
            ) : filteredSchedule.length === 0 ? (
              <div className="py-16 text-center rounded-2xl border border-slate-800 bg-slate-900/40 p-8 space-y-3">
                <CalendarIcon className="w-12 h-12 text-slate-600 mx-auto" />
                <h3 className="text-sm font-bold text-white">No {scheduleFilter} RSVPs</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Browse the campus feed or explore public club events to add workshops, parties, and free food to your calendar.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('feed')}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition"
                >
                  Explore Campus Events
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredSchedule.map((ev) => {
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
                  const status = ev.user_state?.rsvp_status || 'going';

                  return (
                    <div
                      key={ev.id}
                      className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition flex flex-col justify-between space-y-4 shadow-md"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono text-indigo-400 font-semibold">
                            {formattedDate} • {formattedTime}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              status === 'going'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            }`}
                          >
                            {status === 'going' ? '✓ Going' : '★ Interested'}
                          </span>
                        </div>

                        <Link href={`/e/${ev.id}`} className="block group">
                          <h4 className="text-base font-bold text-white group-hover:text-indigo-400 transition-colors line-clamp-1">
                            {ev.title}
                          </h4>
                          <p className="text-xs text-slate-400 truncate mt-0.5">
                            {ev.primary_club?.name || 'Club'} • {ev.location_name}
                          </p>
                        </Link>
                      </div>

                      {/* Action buttons */}
                      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleUpdateRsvp(ev.id, 'going')}
                            className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                              status === 'going'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            Going
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateRsvp(ev.id, 'interested')}
                            className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                              status === 'interested'
                                ? 'bg-amber-600 text-white'
                                : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            Interested
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateRsvp(ev.id, 'none')}
                            className="px-2.5 py-1 rounded-lg bg-slate-800/60 text-slate-500 hover:text-rose-400 transition"
                            title="Cancel RSVP"
                          >
                            Remove
                          </button>
                        </div>

                        <Link
                          href={`/e/${ev.id}`}
                          className="font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                        >
                          Pass & Info <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CAMPUS FEED */}
        {activeTab === 'feed' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              {/* Category Filter Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0 scrollbar-none">
                <button
                  type="button"
                  onClick={() => setFeedFilter('all')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                    feedFilter === 'all'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  All Campus Events
                </button>
                <button
                  type="button"
                  onClick={() => setFeedFilter('food')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                    feedFilter === 'food'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  🍕 Free Food
                </button>
                <button
                  type="button"
                  onClick={() => setFeedFilter('career')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                    feedFilter === 'career'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  💼 Career & Workshops
                </button>
                <button
                  type="button"
                  onClick={() => setFeedFilter('social')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                    feedFilter === 'social'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  🎉 Socials & Mixers
                </button>
              </div>

              {/* Feed Search */}
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter campus feed..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredFeed.map((ev) => {
                const isGoing = ev.user_state?.rsvp_status === 'going';
                const isInterested = ev.user_state?.rsvp_status === 'interested';
                const startDate = new Date(ev.start_time);
                const formattedDate = startDate.toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                });

                return (
                  <div
                    key={ev.id}
                    className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden flex flex-col justify-between shadow-lg"
                  >
                    <div>
                      {/* Flyer / Header */}
                      <div className="relative aspect-[16/9] w-full bg-slate-800">
                        {ev.flyer_image_url ? (
                          <img src={ev.flyer_image_url} alt={ev.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-600 text-xs font-bold">
                            {ev.title}
                          </div>
                        )}
                        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-lg bg-slate-950/80 backdrop-blur-md text-[10px] font-bold text-white">
                          {formattedDate}
                        </div>
                      </div>

                      <div className="p-4 space-y-2">
                        <p className="text-xs font-semibold text-indigo-400 truncate">
                          {ev.primary_club?.name || 'Club'}
                        </p>
                        <Link href={`/e/${ev.id}`}>
                          <h4 className="text-sm font-bold text-white hover:text-indigo-300 transition line-clamp-1">
                            {ev.title}
                          </h4>
                        </Link>
                        <p className="text-xs text-slate-400 line-clamp-2">{ev.description}</p>
                      </div>
                    </div>

                    <div className="p-4 pt-0 border-t border-slate-800/80 flex items-center justify-between mt-3 pt-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleUpdateRsvp(ev.id, isGoing ? 'none' : 'going')}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                            isGoing
                              ? 'bg-emerald-600 text-white'
                              : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                          }`}
                        >
                          {isGoing ? '✓ Going' : '+ RSVP'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleUpdateRsvp(ev.id, isInterested ? 'none' : 'interested')}
                          className={`p-1.5 rounded-lg text-xs transition ${
                            isInterested
                              ? 'bg-amber-600 text-white'
                              : 'bg-slate-800 text-slate-400 hover:text-white'
                          }`}
                          title="Star as Interested"
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <Link
                        href={`/e/${ev.id}`}
                        className="text-xs text-slate-400 hover:text-white font-medium flex items-center gap-1"
                      >
                        Details <ChevronRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: CLUBS DIRECTORY */}
        {activeTab === 'clubs' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-bold text-white">Registered Campus Organizations</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Follow clubs to have their workshops and social events automatically appear in your schedule feed.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {clubs.map((club) => {
                const isFollowed = Boolean(club.user_role);

                return (
                  <div
                    key={club.id}
                    className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between space-y-4 shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 overflow-hidden shrink-0 flex items-center justify-center font-bold text-white text-base">
                        {club.avatar_url ? (
                          <img src={club.avatar_url} alt={club.name} className="w-full h-full object-cover" />
                        ) : (
                          club.name[0]
                        )}
                      </div>

                      <div className="truncate flex-1">
                        <Link href={`/c/${club.slug}`}>
                          <h4 className="text-sm font-bold text-white hover:text-indigo-400 transition-colors truncate">
                            {club.name}
                          </h4>
                        </Link>
                        {club.is_verified && (
                          <span className="text-[10px] text-sky-400 font-semibold block">✓ Verified Campus Club</span>
                        )}
                        <p className="text-xs text-slate-400 line-clamp-2 mt-1">
                          {club.description || 'Student organization on campus.'}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => handleToggleFollowClub(club)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                          isFollowed
                            ? 'bg-slate-800 text-slate-300 hover:bg-rose-500/10 hover:text-rose-400'
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isFollowed ? 'fill-current text-rose-400' : ''}`} />
                        <span>{isFollowed ? 'Following' : 'Follow Club'}</span>
                      </button>

                      <Link
                        href={`/c/${club.slug}`}
                        className="text-xs font-semibold text-slate-400 hover:text-white flex items-center gap-1"
                      >
                        Profile <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: ACCOUNT SETTINGS & DANGER ZONE */}
        {activeTab === 'settings' && (
          <div className="space-y-8 max-w-3xl">
            {/* Account Info Card */}
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5">
              <div>
                <h3 className="text-base font-bold text-white">Account Profile</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Your university identity and campus affiliation profile
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Full Name
                  </span>
                  <p className="text-sm font-bold text-white mt-1">{user.name || 'Student'}</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Primary Email
                  </span>
                  <p className="text-sm font-bold text-white mt-1">{user.email}</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Verified Campus Email
                  </span>
                  <p className="text-sm font-bold text-sky-400 mt-1">
                    {user.edu_email || 'Not connected'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Account Status
                  </span>
                  <p className="text-sm font-bold text-emerald-400 mt-1">Active Campus Member</p>
                </div>
              </div>
            </div>

            {/* DANGER ZONE CARD */}
            <div id="delete-account" className="p-6 rounded-2xl bg-rose-950/10 border border-rose-500/30 space-y-4">
              <div className="flex items-center gap-2.5 text-rose-400">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3 className="text-base font-bold text-rose-400">Danger Zone</h3>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Permanently delete your ClubHub account and all associated personal data. This will cancel all your event RSVPs, invalidate your check-in passes, revoke your calendar subscription feed, and remove your club memberships.
              </p>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirmation('');
                    setDeleteError(null);
                    setShowDeleteModal(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-rose-600/10 hover:bg-rose-600/20 text-rose-400 border border-rose-500/40 text-xs font-bold transition flex items-center gap-2 shadow-sm"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Account & Data</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GitHub-Style Account Deletion Modal */}
        {showDeleteModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150">
            <div
              className="relative w-full max-w-lg bg-slate-900 border border-rose-500/30 rounded-2xl p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150"
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-modal-title"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-500/15 flex items-center justify-center text-rose-400 shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 id="delete-modal-title" className="text-base font-bold text-white">
                      Delete Account & Personal Data
                    </h3>
                    <p className="text-xs text-rose-400 font-medium">Irreversible destructive action</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => !isDeleting && setShowDeleteModal(false)}
                  disabled={isDeleting}
                  className="text-slate-400 hover:text-white p-1 rounded-lg transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-500/20 space-y-2.5">
                <p className="text-xs font-semibold text-rose-300">
                  You are about to permanently delete:
                </p>
                <ul className="text-xs text-slate-300 space-y-1.5 list-disc list-inside">
                  <li>All event RSVPs (Going & Interested) will be permanently canceled</li>
                  <li>Digital check-in passes and QR entry codes will be invalidated</li>
                  <li>Live calendar sync feed token will be revoked immediately</li>
                  <li>All club memberships and officer roles will be removed</li>
                </ul>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-slate-300 block">
                  To confirm, type <span className="font-bold text-white bg-slate-800 px-1.5 py-0.5 rounded">delete my account</span> below:
                </label>
                <input
                  type="text"
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  placeholder='Type "delete my account"'
                  disabled={isDeleting}
                  autoComplete="off"
                  autoCapitalize="none"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 transition"
                />
              </div>

              {deleteError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{deleteError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  disabled={isDeleting}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  disabled={!isDeleteAllowed || isDeleting}
                  className={`px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                    isDeleteAllowed && !isDeleting
                      ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/30'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-60'
                  }`}
                >
                  {isDeleting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Deleting Account...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Account Permanently</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
