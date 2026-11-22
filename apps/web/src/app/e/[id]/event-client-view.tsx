'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/navbar';
import { useAuth } from '@/lib/auth-context';
import { apiClient, setAuthToken } from '@/lib/api';
import { PERKS, formatCoHostLabel } from '@clubhub/shared';
import {
  Calendar,
  MapPin,
  Users,
  Share2,
  Sparkles,
  Download,
  ExternalLink,
  CheckCircle2,
  Star,
  XCircle,
  Mail,
  ArrowRight,
  Clock,
  Shield,
  Copy,
  Check,
  Flag,
} from 'lucide-react';

interface EventClientViewProps {
  initialEvent: any;
}

export function EventClientView({ initialEvent }: EventClientViewProps) {
  const router = useRouter();
  const { user, login } = useAuth();

  const [event, setEvent] = useState(initialEvent);
  const [userRsvp, setUserRsvp] = useState<'going' | 'interested' | 'none'>(
    initialEvent.user_state?.rsvp_status || 'none'
  );
  const [loadingRsvp, setLoadingRsvp] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Quick RSVP Modal state for guests
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [guestEmail, setGuestEmail] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestSubmitting, setGuestSubmitting] = useState(false);
  const [guestSuccess, setGuestSuccess] = useState(false);

  // Fetch fresh user state if logged in
  useEffect(() => {
    async function refreshState() {
      if (user) {
        try {
          const res = await apiClient.GET('/events/{event_id}', {
            params: { path: { event_id: initialEvent.id } },
          });
          if (res.data) {
            setEvent(res.data);
            if ((res.data as any).user_state?.rsvp_status) {
              setUserRsvp((res.data as any).user_state.rsvp_status);
            }
          }
        } catch {
          // ignore
        }
      }
    }
    refreshState();
  }, [user, initialEvent.id]);

  const handleUpdateRsvp = async (newStatus: 'going' | 'interested' | 'none') => {
    if (!user) {
      setShowGuestModal(true);
      return;
    }

    setLoadingRsvp(true);
    const prevStatus = userRsvp;
    setUserRsvp(newStatus); // Optimistic

    try {
      await apiClient.PUT('/events/{event_id}/state', {
        params: { path: { event_id: event.id } },
        body: { rsvp_status: newStatus },
      });

      // Update count locally
      setEvent((prev: any) => {
        let going = prev.going_count;
        let interested = prev.interested_count;
        if (prevStatus === 'going') going = Math.max(0, going - 1);
        if (prevStatus === 'interested') interested = Math.max(0, interested - 1);
        if (newStatus === 'going') going += 1;
        if (newStatus === 'interested') interested += 1;
        return { ...prev, going_count: going, interested_count: interested };
      });
    } catch (err) {
      console.error('Failed updating RSVP:', err);
      setUserRsvp(prevStatus);
    } finally {
      setLoadingRsvp(false);
    }
  };

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestEmail.trim()) return;

    setGuestSubmitting(true);
    try {
      const loggedIn = await login(guestEmail.trim(), guestName.trim() || undefined);
      if (loggedIn) {
        // Now submit RSVP
        await apiClient.PUT('/events/{event_id}/state', {
          params: { path: { event_id: event.id } },
          body: { rsvp_status: 'going' },
        });

        setUserRsvp('going');
        setEvent((prev: any) => ({
          ...prev,
          going_count: prev.going_count + 1,
        }));
        setGuestSuccess(true);
        setTimeout(() => {
          setShowGuestModal(false);
        }, 1500);
      }
    } catch (err) {
      console.error('Guest RSVP failed:', err);
    } finally {
      setGuestSubmitting(false);
    }
  };

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const startDate = new Date(event.start_time);
  const endDate = new Date(event.end_time);

  const formattedDate = startDate.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const formattedTime = `${startDate.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })} – ${endDate.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })}`;

  const allHosts = [event.primary_club, ...(event.co_hosts || [])].filter(Boolean);
  const coHostLabel = formatCoHostLabel(allHosts);

  // Google Calendar URL generator
  const gcalTitle = encodeURIComponent(event.title);
  const gcalDetails = encodeURIComponent(event.description || '');
  const gcalLocation = encodeURIComponent(
    `${event.location_name || ''}${event.location_address ? ', ' + event.location_address : ''}`.trim()
  );
  const gcalDates = `${startDate.toISOString().replace(/-|:|\.\d\d\d/g, '')}/${endDate
    .toISOString()
    .replace(/-|:|\.\d\d\d/g, '')}`;
  const googleCalendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${gcalTitle}&dates=${gcalDates}&details=${gcalDetails}&location=${gcalLocation}`;

  // Direct Apple / ICS download link
  const icsDownloadUrl = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'}/calendar/${
    user?.calendar_sync_token || 'public'
  }.ics`;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      {/* Smart Mobile App Deep Link Banner */}
      <div className="bg-indigo-950/80 border-b border-indigo-800/40 px-4 py-2.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="text-lg">📱</span>
            <p className="text-xs text-indigo-200">
              Have the ClubHub App? Open for live check-in pass & room change alerts.
            </p>
          </div>
          <a
            href={`clubhub://event/${event.id}`}
            className="px-3 py-1 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition whitespace-nowrap shadow-sm"
          >
            Open in App
          </a>
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex-1 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Event Flyer & Perks (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 shadow-2xl relative aspect-[3/4] max-h-[520px]">
              {event.flyer_image_url ? (
                <img
                  src={event.flyer_image_url}
                  alt={event.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-tr from-slate-900 via-indigo-950/30 to-slate-900 text-slate-500 p-8 text-center">
                  <Calendar className="w-16 h-16 mb-4 text-indigo-400/40" />
                  <p className="font-semibold text-sm text-slate-300">{event.title}</p>
                  <p className="text-xs text-slate-500 mt-1">Official Campus Event</p>
                </div>
              )}
            </div>

            {/* Perks Strip */}
            {event.perks && event.perks.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {event.perks.map((p: string) => {
                  const perkKey = p as keyof typeof PERKS;
                  const perk = PERKS[perkKey];
                  if (!perk) return null;
                  return (
                    <span
                      key={p}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-900 border border-slate-800 text-slate-200 shadow-sm"
                    >
                      <span>{perk.icon}</span>
                      <span>{perk.label}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Event Details & In-Place RSVP (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              {/* Host Club Row */}
              {event.primary_club && (
                <div className="flex items-center gap-2 mb-3">
                  <Link
                    href={`/c/${event.primary_club.slug}`}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-400 hover:text-indigo-300 transition"
                  >
                    {event.primary_club.avatar_url && (
                      <img
                        src={event.primary_club.avatar_url}
                        alt={event.primary_club.name}
                        className="w-6 h-6 rounded-full object-cover border border-indigo-500/30"
                      />
                    )}
                    <span>{coHostLabel || event.primary_club.name}</span>
                  </Link>
                  {event.primary_club.is_verified && (
                    <span className="text-xs text-sky-400">✓ Verified</span>
                  )}
                </div>
              )}

              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white mb-4">
                {event.title}
              </h1>

              {/* Date, Time & Venue Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-slate-400">Date & Time</p>
                    <p className="text-xs sm:text-sm font-bold text-white">{formattedDate}</p>
                    <p className="text-xs text-indigo-300 font-mono mt-0.5">{formattedTime}</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-slate-400">Location</p>
                    <p className="text-xs sm:text-sm font-bold text-white">{event.location_name}</p>
                    {event.location_address && (
                      <p className="text-xs text-slate-400 truncate mt-0.5">{event.location_address}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Attendance & Capacity Meter */}
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-indigo-400" />
                <span className="text-xs sm:text-sm font-bold text-white">
                  {event.going_count} Going
                </span>
                <span className="text-xs text-slate-400">({event.interested_count} interested)</span>
              </div>
              {event.max_capacity && (
                <div className="text-right">
                  <span className="text-xs text-slate-400">Capacity: </span>
                  <span className="text-xs font-bold text-white">
                    {event.going_count} / {event.max_capacity}
                  </span>
                </div>
              )}
            </div>

            {/* Interactive RSVP Action Panel */}
            <div className="p-5 rounded-2xl bg-gradient-to-b from-indigo-950/30 to-slate-900 border border-indigo-500/20 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white">Are you attending?</h3>
                  <p className="text-xs text-slate-400">
                    {userRsvp === 'going'
                      ? "You're confirmed for this event!"
                      : userRsvp === 'interested'
                      ? "Marked as interested in your schedule."
                      : 'RSVP to get your entry pass and sync to your calendar.'}
                  </p>
                </div>

                {userRsvp === 'going' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Going
                  </span>
                )}
              </div>

              {/* RSVP Action Buttons */}
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  disabled={loadingRsvp}
                  onClick={() => handleUpdateRsvp('going')}
                  className={`py-3 px-3 rounded-xl font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-sm ${
                    userRsvp === 'going'
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white ring-2 ring-emerald-400/50'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>I'm Going</span>
                </button>

                <button
                  type="button"
                  disabled={loadingRsvp}
                  onClick={() => handleUpdateRsvp('interested')}
                  className={`py-3 px-3 rounded-xl font-semibold text-xs sm:text-sm transition flex items-center justify-center gap-2 ${
                    userRsvp === 'interested'
                      ? 'bg-amber-600 hover:bg-amber-500 text-white ring-2 ring-amber-400/50'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  <Star className="w-4 h-4" />
                  <span>Interested</span>
                </button>

                <button
                  type="button"
                  disabled={loadingRsvp}
                  onClick={() => handleUpdateRsvp('none')}
                  className={`py-3 px-3 rounded-xl font-medium text-xs sm:text-sm transition flex items-center justify-center gap-1.5 ${
                    userRsvp === 'none'
                      ? 'bg-slate-800/40 text-slate-500'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <XCircle className="w-4 h-4" />
                  <span>Can't Go</span>
                </button>
              </div>

              {/* Calendar Export & Share Actions */}
              <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <a
                    href={googleCalendarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                  >
                    <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Add to Google Calendar</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Link Copied!' : 'Share Event'}</span>
                  </button>
                </div>

                {user && (
                  <Link
                    href="/dashboard"
                    className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold"
                  >
                    View in My Schedule →
                  </Link>
                )}
              </div>
            </div>

            {/* About Event Description */}
            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">About this Event</h3>
              <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line bg-slate-900/40 p-4 rounded-xl border border-slate-800/60">
                {event.description || 'No description provided by the hosts.'}
              </p>
            </div>

            {/* UGC Safety & Content Reporting (Apple Guideline 1.2 & DMCA Compliance) */}
            <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-blue-400" />
                Community Standards & Safety Protected
              </span>
              <a
                href={`mailto:safety@clubhub.app?subject=Report%20Event%20${encodeURIComponent(event.id)}&body=Event%20Title:%20${encodeURIComponent(event.title)}%0AEvent%20ID:%20${event.id}%0ALink:%20https://clubhub.app/e/${event.id}%0A%0APlease%20describe%20the%20safety%20or%20content%20issue:`}
                className="inline-flex items-center gap-1.5 text-slate-400 hover:text-red-400 transition"
                title="Flag this event for review by moderation team within 24 hours"
              >
                <Flag className="w-3.5 h-3.5 text-slate-400" />
                Report Event
              </a>
            </div>
          </div>
        </div>
      </main>

      {/* Guest Quick-RSVP Modal (Frictionless In-Page Signup) */}
      {showGuestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-xs font-semibold mb-2">
                  <Sparkles className="w-3.5 h-3.5" /> 5-Second Quick RSVP
                </div>
                <h3 className="text-lg font-bold text-white">RSVP for {event.title}</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Enter your email to confirm your attendance. No password required.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuestModal(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                ✕
              </button>
            </div>

            {guestSuccess ? (
              <div className="py-6 text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto animate-bounce" />
                <h4 className="text-base font-bold text-white">You're on the list!</h4>
                <p className="text-xs text-slate-400">Added to your ClubHub schedule and calendar.</p>
              </div>
            ) : (
              <form onSubmit={handleGuestSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Campus or Personal Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                    <input
                      type="email"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      placeholder="student@bu.edu"
                      required
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Your Name (Optional)</label>
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={guestSubmitting}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-xs text-white transition shadow-lg shadow-indigo-600/30 disabled:opacity-50"
                >
                  {guestSubmitting ? 'Confirming RSVP...' : 'Confirm RSVP & Add to Schedule'}
                </button>

                <p className="text-[11px] text-slate-500 text-center">
                  By continuing, you'll receive event updates and live check-in access.
                </p>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
