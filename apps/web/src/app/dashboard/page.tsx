'use client';

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Navbar } from '@/components/navbar';
import { WebCalendarView } from '@/components/web-calendar-view';
import { useAuth } from '@/lib/auth-context';
import { useWebTheme } from '@/lib/theme-context';
import { apiClient } from '@/lib/api';
import {
  THEME_PALETTE_META,
  ThemePaletteKey,
  ColorModePreference,
} from '@clubhub/shared';
import {
  Calendar as CalendarIcon,
  Users,
  Search,
  Compass,
  Shield,
  Download,
  Copy,
  Check,
  CheckCircle2,
  Star,
  ChevronRight,
  Heart,
  LayoutGrid,
  List,
  Settings,
  AlertTriangle,
  Trash2,
  X,
  GraduationCap,
  Utensils,
  Briefcase,
  SlidersHorizontal,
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
  const { palette, colorMode, setPalette, setColorMode } = useWebTheme();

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

  const loadDashboardData = async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const calRes = await apiClient.GET('/me/calendar', {
        params: { query: { mode: 'my_schedule' } },
      });
      if (calRes.data) {
        setScheduleEvents(calRes.data as unknown as EventItem[]);
      }

      const hubId = user.active_hub_id;
      if (hubId) {
        const [feedRes, clubsRes] = await Promise.all([
          apiClient.GET('/hubs/{hub_id}/discover', {
            params: { path: { hub_id: hubId } },
          }),
          apiClient.GET('/clubs', {
            params: { query: { hub_id: hubId } },
          }),
        ]);
        if (feedRes.data) {
          setFeedEvents(feedRes.data as unknown as EventItem[]);
        }
        if (clubsRes.data) {
          setClubs(clubsRes.data as unknown as ClubItem[]);
        }
      }
    } catch (err) {
      console.error('Failed loading dashboard data:', err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadDashboardData();
    }
  }, [user]);

  const handleUpdateRsvp = async (eventId: string, newStatus: 'going' | 'interested' | 'none') => {
    try {
      await apiClient.PUT('/events/{event_id}/state', {
        params: { path: { event_id: eventId } },
        body: { rsvp_status: newStatus },
      });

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
      <div className="min-h-screen bg-app text-ink-primary flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-app text-ink-primary flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto space-y-4">
          <CalendarIcon className="w-12 h-12 text-ink-muted" strokeWidth={1.5} />
          <h2 className="text-xl font-semibold text-ink-primary">Student Sign-In Required</h2>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Sign in with your university or personal email to access your personal schedule, sync iCal feeds, and manage club RSVPs.
          </p>
          <Link
            href="/login?redirect=/dashboard"
            className="px-6 py-2.5 rounded-lg bg-accent-primary hover:bg-accent-hover font-semibold text-xs text-accent-on-primary transition"
          >
            Sign In / Join Campus
          </Link>
        </div>
      </div>
    );
  }

  const isOfficer = managedClubs && managedClubs.length > 0;

  return (
    <div className="min-h-screen bg-app text-ink-primary flex flex-col">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-6">
        {/* Student Welcome Header Card */}
        <div className="p-6 rounded-xl bg-surface border border-hairline flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-accent-soft border border-hairline flex items-center justify-center font-semibold text-accent-primary text-lg shrink-0">
              {(user.name || user.email || 'U').substring(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-semibold text-ink-primary tracking-tight">
                  {user.name || 'Campus Student'}
                </h1>
                {user.edu_email && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-accent-soft text-accent-primary border border-hairline inline-flex items-center gap-1">
                    <GraduationCap className="w-3 h-3" strokeWidth={1.5} />
                    {user.edu_email.split('@')[1]}
                  </span>
                )}
              </div>
              <p className="text-xs text-ink-secondary mt-0.5">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3.5 py-2 rounded-lg bg-app border border-hairline text-center">
              <p className="text-sm font-semibold text-status-success tabular-nums">{scheduleEvents.length}</p>
              <p className="text-[10px] font-medium text-ink-secondary uppercase tracking-wider">My RSVPs</p>
            </div>

            <div className="px-3.5 py-2 rounded-lg bg-app border border-hairline text-center">
              <p className="text-sm font-semibold text-accent-primary tabular-nums">
                {clubs.filter((c) => Boolean(c.user_role)).length}
              </p>
              <p className="text-[10px] font-medium text-ink-secondary uppercase tracking-wider">Followed Clubs</p>
            </div>

            {isOfficer && (
              <Link
                href="/studio"
                className="px-4 py-2 rounded-lg bg-elevated hover:border-accent-primary text-ink-primary border border-hairline font-medium text-xs transition flex items-center gap-1.5"
              >
                <Shield className="w-3.5 h-3.5 text-accent-secondary" strokeWidth={1.5} />
                Launch Officer Studio
              </Link>
            )}
          </div>
        </div>

        {/* 1-Tap Calendar Subscription Card */}
        <div className="p-5 rounded-xl bg-surface border border-hairline space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-accent-soft flex items-center justify-center text-accent-primary shrink-0">
                <CalendarIcon className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-ink-primary flex items-center gap-2">
                  <span>1-Tap Live Calendar Feed</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-status-success-tint text-status-success font-semibold">
                    Active
                  </span>
                </h3>
                <p className="text-xs text-ink-secondary">
                  Subscribe once to sync all your RSVPs automatically with Apple Calendar, Google Calendar, or Outlook.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-1.5">
              <div className="flex items-center gap-2">
                <a
                  href={webcalUrl}
                  className="px-3 py-1.5 rounded-lg bg-accent-primary hover:bg-accent-hover font-semibold text-xs text-accent-on-primary transition flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Subscribe on Laptop</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopySyncUrl}
                  className="px-3 py-1.5 rounded-lg bg-elevated hover:border-accent-primary text-ink-primary font-medium text-xs border border-hairline transition flex items-center gap-1.5"
                >
                  {copiedSyncUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-status-success" strokeWidth={1.5} />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Copy iCal Link</span>
                    </>
                  )}
                </button>
              </div>

              <p className="text-[10px] text-ink-secondary text-left sm:text-right max-w-xs leading-tight">
                <strong>Continuous Subscription:</strong> Syncs events automatically until revoked. Free plan ($0.00/yr). Cancel anytime in Account Settings.
              </p>
            </div>
          </div>
        </div>

        {/* Main Tab Controls */}
        <div className="flex items-center gap-2 border-b border-hairline pb-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition flex items-center gap-2 shrink-0 ${
              activeTab === 'schedule'
                ? 'bg-accent-primary text-accent-on-primary font-semibold'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated'
            }`}
          >
            <CalendarIcon className="w-4 h-4" strokeWidth={1.5} />
            <span className="tabular-nums">My Schedule ({scheduleEvents.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition flex items-center gap-2 shrink-0 ${
              activeTab === 'feed'
                ? 'bg-accent-primary text-accent-on-primary font-semibold'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated'
            }`}
          >
            <Compass className="w-4 h-4" strokeWidth={1.5} />
            <span>Campus Feed</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('clubs')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition flex items-center gap-2 shrink-0 ${
              activeTab === 'clubs'
                ? 'bg-accent-primary text-accent-on-primary font-semibold'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated'
            }`}
          >
            <Users className="w-4 h-4" strokeWidth={1.5} />
            <span>Clubs Directory</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition flex items-center gap-2 shrink-0 ${
              activeTab === 'settings'
                ? 'bg-accent-primary text-accent-on-primary font-semibold'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated'
            }`}
          >
            <Settings className="w-4 h-4" strokeWidth={1.5} />
            <span>Account Settings</span>
          </button>
        </div>

        {/* TAB 1: MY SCHEDULE */}
        {activeTab === 'schedule' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-surface border border-hairline">
                <button
                  type="button"
                  onClick={() => setScheduleViewType('calendar')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-1.5 ${
                    scheduleViewType === 'calendar'
                      ? 'bg-accent-primary text-accent-on-primary font-semibold'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Interactive Calendar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleViewType('cards')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-1.5 ${
                    scheduleViewType === 'cards'
                      ? 'bg-accent-primary text-accent-on-primary font-semibold'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <List className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Agenda Cards</span>
                </button>
              </div>

              {scheduleViewType === 'cards' ? (
                <div className="flex items-center gap-1 p-1 rounded-lg bg-surface border border-hairline">
                  <button
                    type="button"
                    onClick={() => setScheduleFilter('upcoming')}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition tabular-nums ${
                      scheduleFilter === 'upcoming'
                        ? 'bg-accent-primary text-accent-on-primary font-semibold'
                        : 'text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    Upcoming ({scheduleEvents.filter((ev) => new Date(ev.end_time) >= new Date()).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleFilter('past')}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                      scheduleFilter === 'past'
                        ? 'bg-accent-primary text-accent-on-primary font-semibold'
                        : 'text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    Past History
                  </button>
                </div>
              ) : (
                <span className="text-xs text-ink-secondary">
                  Month, Week &amp; Agenda views with 1-click RSVP
                </span>
              )}
            </div>

            {scheduleViewType === 'calendar' ? (
              <WebCalendarView initialEvents={scheduleEvents} mode="dashboard" />
            ) : loadingData ? (
              <div className="py-16 text-center text-xs text-ink-secondary">Loading your schedule...</div>
            ) : filteredSchedule.length === 0 ? (
              <div className="py-16 text-center rounded-xl border border-hairline bg-surface p-8 space-y-3">
                <CalendarIcon className="w-10 h-10 text-ink-muted mx-auto" strokeWidth={1.5} />
                <h3 className="text-sm font-semibold text-ink-primary">No {scheduleFilter} RSVPs</h3>
                <p className="text-xs text-ink-secondary max-w-sm mx-auto">
                  Browse the campus feed or explore public club events to add workshops and socials to your calendar.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('feed')}
                  className="px-4 py-2 rounded-lg bg-accent-primary hover:bg-accent-hover text-xs font-semibold text-accent-on-primary transition"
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
                      className="p-5 rounded-xl bg-surface border border-hairline hover:border-accent-primary transition flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono text-accent-primary font-semibold tabular-nums">
                            {formattedDate} • {formattedTime}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 ${
                              status === 'going'
                                ? 'bg-status-success-tint text-status-success'
                                : 'bg-status-warning-tint text-status-warning'
                            }`}
                          >
                            {status === 'going' ? (
                              <>
                                <Check className="w-2.5 h-2.5" strokeWidth={2} /> Going
                              </>
                            ) : (
                              <>
                                <Star className="w-2.5 h-2.5" strokeWidth={1.5} /> Interested
                              </>
                            )}
                          </span>
                        </div>

                        <Link href={`/e/${ev.id}`} className="block group">
                          <h4 className="text-base font-semibold text-ink-primary group-hover:text-accent-primary transition-colors line-clamp-1">
                            {ev.title}
                          </h4>
                          <p className="text-xs text-ink-secondary truncate mt-0.5">
                            {ev.primary_club?.name || 'Club'} • {ev.location_name}
                          </p>
                        </Link>
                      </div>

                      <div className="pt-3 border-t border-hairline flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleUpdateRsvp(ev.id, 'going')}
                            className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                              status === 'going'
                                ? 'bg-status-success text-accent-on-primary'
                                : 'bg-elevated text-ink-secondary hover:text-ink-primary'
                            }`}
                          >
                            Going
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateRsvp(ev.id, 'interested')}
                            className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                              status === 'interested'
                                ? 'bg-accent-primary text-accent-on-primary'
                                : 'bg-elevated text-ink-secondary hover:text-ink-primary'
                            }`}
                          >
                            Interested
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateRsvp(ev.id, 'none')}
                            className="px-2.5 py-1 rounded-lg bg-elevated text-ink-secondary hover:text-status-destructive transition"
                            title="Cancel RSVP"
                          >
                            Remove
                          </button>
                        </div>

                        <Link
                          href={`/e/${ev.id}`}
                          className="font-semibold text-accent-primary hover:underline flex items-center gap-1"
                        >
                          Pass &amp; Info <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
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
              <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0">
                <button
                  type="button"
                  onClick={() => setFeedFilter('all')}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition border ${
                    feedFilter === 'all'
                      ? 'bg-accent-primary text-accent-on-primary border-accent-primary font-semibold'
                      : 'bg-surface border-hairline text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  All Campus Events
                </button>
                <button
                  type="button"
                  onClick={() => setFeedFilter('food')}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition flex items-center gap-1.5 border ${
                    feedFilter === 'food'
                      ? 'bg-accent-primary text-accent-on-primary border-accent-primary font-semibold'
                      : 'bg-surface border-hairline text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <Utensils className="w-3 h-3" strokeWidth={1.5} />
                  Free Food
                </button>
                <button
                  type="button"
                  onClick={() => setFeedFilter('career')}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition flex items-center gap-1.5 border ${
                    feedFilter === 'career'
                      ? 'bg-accent-primary text-accent-on-primary border-accent-primary font-semibold'
                      : 'bg-surface border-hairline text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <Briefcase className="w-3 h-3" strokeWidth={1.5} />
                  Career &amp; Workshops
                </button>
                <button
                  type="button"
                  onClick={() => setFeedFilter('social')}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition flex items-center gap-1.5 border ${
                    feedFilter === 'social'
                      ? 'bg-accent-primary text-accent-on-primary border-accent-primary font-semibold'
                      : 'bg-surface border-hairline text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <Users className="w-3 h-3" strokeWidth={1.5} />
                  Socials &amp; Mixers
                </button>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-2.5" strokeWidth={1.5} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter campus feed..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-surface border border-hairline text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-accent-primary"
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
                    className="rounded-xl bg-surface border border-hairline overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-[16/9] w-full bg-elevated">
                        {ev.flyer_image_url ? (
                          <img src={ev.flyer_image_url} alt={ev.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-elevated text-ink-secondary text-xs font-medium px-4 text-center">
                            {ev.title}
                          </div>
                        )}
                        <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-surface border border-hairline text-[10px] font-semibold text-ink-primary tabular-nums">
                          {formattedDate}
                        </div>
                      </div>

                      <div className="p-4 space-y-2">
                        <p className="text-xs font-semibold text-accent-primary truncate">
                          {ev.primary_club?.name || 'Club'}
                        </p>
                        <Link href={`/e/${ev.id}`}>
                          <h4 className="text-sm font-semibold text-ink-primary hover:text-accent-primary transition line-clamp-1">
                            {ev.title}
                          </h4>
                        </Link>
                        <p className="text-xs text-ink-secondary line-clamp-2 leading-relaxed">{ev.description}</p>
                      </div>
                    </div>

                    <div className="p-4 border-t border-hairline flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleUpdateRsvp(ev.id, isGoing ? 'none' : 'going')}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1 ${
                            isGoing
                              ? 'bg-status-success text-accent-on-primary'
                              : 'bg-accent-primary hover:bg-accent-hover text-accent-on-primary'
                          }`}
                        >
                          {isGoing ? (
                            <>
                              <Check className="w-3 h-3" strokeWidth={2} /> Going
                            </>
                          ) : (
                            '+ RSVP'
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleUpdateRsvp(ev.id, isInterested ? 'none' : 'interested')}
                          className={`p-1.5 rounded-lg text-xs transition border ${
                            isInterested
                              ? 'bg-accent-soft border-accent-primary text-accent-primary'
                              : 'bg-elevated border-hairline text-ink-secondary hover:text-ink-primary'
                          }`}
                          title="Star as Interested"
                        >
                          <Star className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      </div>

                      <Link
                        href={`/e/${ev.id}`}
                        className="text-xs text-ink-secondary hover:text-ink-primary font-medium flex items-center gap-1"
                      >
                        Details <ChevronRight className="w-3 h-3" strokeWidth={1.5} />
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
              <h3 className="text-base font-semibold text-ink-primary">Registered Campus Organizations</h3>
              <p className="text-xs text-ink-secondary mt-0.5">
                Follow clubs to have their workshops and social events automatically appear in your schedule feed.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {clubs.map((club) => {
                const isFollowed = Boolean(club.user_role);

                return (
                  <div
                    key={club.id}
                    className="p-5 rounded-xl bg-surface border border-hairline flex flex-col justify-between space-y-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-full bg-accent-soft border border-hairline overflow-hidden shrink-0 flex items-center justify-center font-semibold text-accent-primary text-base">
                        {club.avatar_url ? (
                          <img src={club.avatar_url} alt={club.name} className="w-full h-full object-cover" />
                        ) : (
                          club.name[0]
                        )}
                      </div>

                      <div className="truncate flex-1">
                        <Link href={`/c/${club.slug}`}>
                          <h4 className="text-sm font-semibold text-ink-primary hover:text-accent-primary transition-colors truncate">
                            {club.name}
                          </h4>
                        </Link>
                        {club.is_verified && (
                          <span className="text-[10px] text-accent-primary font-medium inline-flex items-center gap-1 mt-0.5">
                            <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} /> Verified Campus Club
                          </span>
                        )}
                        <p className="text-xs text-ink-secondary line-clamp-2 mt-1">
                          {club.description || 'Student organization on campus.'}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-hairline flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => handleToggleFollowClub(club)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 border ${
                          isFollowed
                            ? 'bg-elevated border-hairline text-ink-primary hover:border-status-destructive hover:text-status-destructive'
                            : 'bg-accent-primary border-accent-primary hover:bg-accent-hover text-accent-on-primary'
                        }`}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${isFollowed ? 'fill-current text-accent-primary' : ''}`}
                          strokeWidth={1.5}
                        />
                        <span>{isFollowed ? 'Following' : 'Follow Club'}</span>
                      </button>

                      <Link
                        href={`/c/${club.slug}`}
                        className="text-xs font-medium text-ink-secondary hover:text-ink-primary flex items-center gap-1"
                      >
                        Profile <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: ACCOUNT SETTINGS, APPEARANCE & DANGER ZONE */}
        {activeTab === 'settings' && (
          <div className="space-y-6 max-w-3xl">
            {/* Account Info Card */}
            <div className="p-6 rounded-xl bg-surface border border-hairline space-y-5">
              <div>
                <h3 className="text-base font-semibold text-ink-primary">Account Profile</h3>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Your university identity and campus affiliation profile
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-app border border-hairline">
                  <span className="text-[10px] font-semibold text-ink-secondary uppercase tracking-wider block">
                    Full Name
                  </span>
                  <p className="text-sm font-semibold text-ink-primary mt-1">{user.name || 'Student'}</p>
                </div>

                <div className="p-4 rounded-lg bg-app border border-hairline">
                  <span className="text-[10px] font-semibold text-ink-secondary uppercase tracking-wider block">
                    Primary Email
                  </span>
                  <p className="text-sm font-semibold text-ink-primary mt-1">{user.email}</p>
                </div>

                <div className="p-4 rounded-lg bg-app border border-hairline">
                  <span className="text-[10px] font-semibold text-ink-secondary uppercase tracking-wider block">
                    Verified Campus Email
                  </span>
                  <p className="text-sm font-semibold text-accent-primary mt-1">
                    {user.edu_email || 'Not connected'}
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-app border border-hairline">
                  <span className="text-[10px] font-semibold text-ink-secondary uppercase tracking-wider block">
                    Account Status
                  </span>
                  <p className="text-sm font-semibold text-status-success mt-1">Active Campus Member</p>
                </div>
              </div>
            </div>

            {/* Quiet Appearance Settings Card */}
            <div className="p-6 rounded-xl bg-surface border border-hairline space-y-5">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-ink-secondary" strokeWidth={1.5} />
                <div>
                  <h3 className="text-base font-semibold text-ink-primary">Appearance</h3>
                  <p className="text-xs text-ink-secondary">
                    Choose your color mode and surface palette
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {/* Color Mode Segmented Control */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-ink-secondary block">Color Mode</label>
                  <div className="inline-flex w-full sm:w-auto p-1 rounded-lg bg-elevated border border-hairline gap-1">
                    {(['system', 'light', 'dark'] as ColorModePreference[]).map((mKey) => {
                      const active = colorMode === mKey;
                      return (
                        <button
                          key={mKey}
                          type="button"
                          onClick={() => setColorMode(mKey)}
                          className={`flex-1 sm:flex-none px-4 py-1.5 rounded-md text-xs font-medium capitalize transition ${
                            active
                              ? 'bg-accent-primary text-accent-on-primary font-semibold'
                              : 'text-ink-secondary hover:text-ink-primary'
                          }`}
                        >
                          {mKey}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Theme Palette Swatches */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-ink-secondary block">Theme Palette</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(['botanical', 'coastal'] as ThemePaletteKey[]).map((pKey) => {
                      const meta = THEME_PALETTE_META[pKey];
                      const selected = palette === pKey;
                      return (
                        <button
                          key={pKey}
                          type="button"
                          onClick={() => setPalette(pKey)}
                          className={`p-3.5 rounded-lg border text-left transition flex items-center justify-between gap-3 ${
                            selected
                              ? 'bg-accent-soft border-accent-primary'
                              : 'bg-app border-hairline hover:border-ink-muted'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex items-center gap-1 shrink-0">
                              {meta.swatches.map((hex, idx) => (
                                <span
                                  key={idx}
                                  className="w-3.5 h-3.5 rounded-full border border-hairline inline-block"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-ink-primary truncate">{meta.label}</p>
                              <p className="text-[11px] text-ink-secondary truncate">{meta.name}</p>
                            </div>
                          </div>
                          {selected && <Check className="w-4 h-4 text-accent-primary shrink-0" strokeWidth={1.5} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* DANGER ZONE CARD */}
            <div id="delete-account" className="p-6 rounded-xl bg-surface border border-status-destructive/40 space-y-4">
              <div className="flex items-center gap-2.5 text-status-destructive">
                <AlertTriangle className="w-5 h-5 shrink-0" strokeWidth={1.5} />
                <h3 className="text-base font-semibold text-status-destructive">Danger Zone</h3>
              </div>

              <p className="text-xs text-ink-secondary leading-relaxed">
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
                  className="px-4 py-2 rounded-lg bg-status-destructive-tint hover:bg-status-destructive hover:text-accent-on-primary text-status-destructive border border-status-destructive/40 text-xs font-semibold transition flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                  <span>Delete Account &amp; Data</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Account Deletion Modal */}
        {showDeleteModal && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
            <div
              className="relative w-full max-w-lg bg-surface border border-hairline rounded-xl p-6 shadow-modal space-y-5"
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-modal-title"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-status-destructive-tint flex items-center justify-center text-status-destructive shrink-0">
                    <AlertTriangle className="w-5 h-5" strokeWidth={1.5} />
                  </div>
                  <div>
                    <h3 id="delete-modal-title" className="text-base font-semibold text-ink-primary">
                      Delete Account &amp; Personal Data
                    </h3>
                    <p className="text-xs text-status-destructive font-medium">Irreversible destructive action</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => !isDeleting && setShowDeleteModal(false)}
                  disabled={isDeleting}
                  className="text-ink-secondary hover:text-ink-primary p-1 rounded-lg transition"
                >
                  <X className="w-5 h-5" strokeWidth={1.5} />
                </button>
              </div>

              <div className="p-4 rounded-lg bg-app border border-hairline space-y-2.5">
                <p className="text-xs font-semibold text-ink-primary">
                  You are about to permanently delete:
                </p>
                <ul className="text-xs text-ink-secondary space-y-1.5 list-disc list-inside">
                  <li>All event RSVPs (Going &amp; Interested) will be permanently canceled</li>
                  <li>Digital check-in passes and QR entry codes will be invalidated</li>
                  <li>Live calendar sync feed token will be revoked immediately</li>
                  <li>All club memberships and officer roles will be removed</li>
                </ul>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-ink-secondary block">
                  To confirm, type <span className="font-semibold text-ink-primary bg-elevated px-1.5 py-0.5 rounded">delete my account</span> below:
                </label>
                <input
                  type="text"
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  placeholder='Type "delete my account"'
                  disabled={isDeleting}
                  autoComplete="off"
                  autoCapitalize="none"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-app border border-hairline text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-status-destructive transition"
                />
              </div>

              {deleteError && (
                <div className="p-3 rounded-lg bg-status-destructive-tint border border-status-destructive/40 text-xs text-status-destructive flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>{deleteError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  disabled={isDeleting}
                  className="px-4 py-2 rounded-lg bg-elevated border border-hairline hover:border-ink-muted text-xs font-medium text-ink-primary transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  disabled={!isDeleteAllowed || isDeleting}
                  className={`px-5 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-2 ${
                    isDeleteAllowed && !isDeleting
                      ? 'bg-status-destructive text-accent-on-primary'
                      : 'bg-elevated text-ink-muted cursor-not-allowed opacity-60'
                  }`}
                >
                  {isDeleting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span>Deleting Account...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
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
        <div className="min-h-screen bg-app text-ink-primary flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
