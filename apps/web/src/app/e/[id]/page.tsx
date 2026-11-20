import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiClient } from '@/lib/api';
import { PERKS, formatCoHostLabel } from '@clubhub/shared';
import { Calendar, MapPin, Users, Share2, Sparkles, Download, ExternalLink } from 'lucide-react';

interface Props {
  params: Promise<{ id: string }>;
}

async function getEventData(id: string) {
  try {
    const res = await apiClient.GET('/events/{event_id}', {
      params: { path: { event_id: id } },
    });
    return (res.data as any) || null;
  } catch (err) {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const event = await getEventData(id);

  if (!event) {
    return {
      title: 'Event Not Found — ClubHub',
    };
  }

  const primaryName = event.primary_club?.name || 'Club';
  const title = `${event.title} — ${primaryName} on ClubHub`;
  const description = event.description || `Join ${primaryName} for ${event.title}.`;
  const flyer = event.flyer_image_url || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200';

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: flyer, width: 1200, height: 630, alt: event.title }],
      type: 'article',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [flyer],
    },
  };
}

export default async function EventDetailPage({ params }: Props) {
  const { id } = await params;
  const event = await getEventData(id);

  if (!event) {
    notFound();
  }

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

  const allHosts = [
    event.primary_club,
    ...(event.co_hosts || []),
  ].filter(Boolean);

  const coHostLabel = formatCoHostLabel(allHosts);

  // Google Calendar Link generator
  const gcalTitle = encodeURIComponent(event.title);
  const gcalDetails = encodeURIComponent(event.description || '');
  const gcalLocation = encodeURIComponent(`${event.location_name}, ${event.location_address}`.trim());
  const gcalDates = `${startDate.toISOString().replace(/-|:|\.\d\d\d/g, "")}/${endDate.toISOString().replace(/-|:|\.\d\d\d/g, "")}`;
  const googleCalendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${gcalTitle}&dates=${gcalDates}&details=${gcalDetails}&location=${gcalLocation}`;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      {/* Smart Open-in-App Banner */}
      <div className="bg-indigo-950/80 border-b border-indigo-800/40 px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-xl">📱</span>
            <div>
              <p className="text-xs font-semibold text-white">Have the ClubHub App?</p>
              <p className="text-xs text-indigo-200">Open for 1-tap RSVP, live notifications, and digital pass check-in.</p>
            </div>
          </div>
          <a
            href={`clubhub://event/${event.id}`}
            className="px-3.5 py-1.5 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold transition shadow-sm whitespace-nowrap"
          >
            Open in App
          </a>
        </div>
      </div>

      <header className="border-b border-slate-800 bg-slate-900/40 backdrop-blur sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="font-extrabold text-lg tracking-tight flex items-center gap-2">
            <span className="text-indigo-400">ClubHub</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-xs font-semibold px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Flyer (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 shadow-xl relative aspect-[3/4] max-h-[550px]">
              {event.flyer_image_url ? (
                <img
                  src={event.flyer_image_url}
                  alt={event.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-slate-500 p-8 text-center">
                  <Calendar className="w-16 h-16 mb-4 text-slate-700" />
                  <p className="font-medium text-sm">No flyer attached</p>
                </div>
              )}
            </div>

            {/* Perks Strip */}
            {event.perks && event.perks.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {event.perks.map((p: any) => {
                  const perkKey = p as keyof typeof PERKS;
                  const perk = PERKS[perkKey];
                  if (!perk) return null;
                  return (
                    <span
                      key={p}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800/80 border border-slate-700 text-slate-200"
                    >
                      <span>{perk.icon}</span>
                      <span>{perk.label}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Details & RSVPs (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              {/* Host Clubs Header */}
              <div className="flex items-center gap-2 mb-3">
                {event.primary_club && (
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
                )}
              </div>

              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white mb-4">
                {event.title}
              </h1>

              {/* Time & Location Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-400">Date & Time</p>
                    <p className="text-sm font-semibold text-white">{formattedDate}</p>
                    <p className="text-xs text-indigo-300 font-mono mt-0.5">{formattedTime}</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-400">Location</p>
                    <p className="text-sm font-semibold text-white">{event.location_name}</p>
                    {event.location_address && (
                      <p className="text-xs text-slate-400 truncate mt-0.5">{event.location_address}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Attendance & Capacity Meter */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Users className="w-5 h-5 text-indigo-400" />
                <div>
                  <span className="text-sm font-bold text-white">{event.going_count} Going</span>
                  <span className="text-xs text-slate-400 ml-2">({event.interested_count} interested)</span>
                </div>
              </div>
              {event.max_capacity && (
                <div className="text-right">
                  <span className="text-xs text-slate-400">Capacity: </span>
                  <span className="text-xs font-bold text-white">{event.going_count} / {event.max_capacity}</span>
                </div>
              )}
            </div>

            {/* Description */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">About this Event</h3>
              <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                {event.description || 'No description provided by the hosts.'}
              </p>
            </div>

            {/* Calendar & Share Actions */}
            <div className="pt-6 border-t border-slate-800 flex flex-wrap gap-3">
              <a
                href={googleCalendarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold text-white text-xs transition"
              >
                <Calendar className="w-4 h-4" /> Add to Google Calendar
              </a>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold text-slate-200 text-xs border border-slate-700 transition"
              >
                <Sparkles className="w-4 h-4" /> RSVP on ClubHub
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
