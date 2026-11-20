'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiClient } from '@/lib/api';
import {
  Users,
  CheckCircle2,
  Clock,
  Send,
  Download,
  QrCode,
  ArrowLeft,
  Search,
  UserCheck,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';

export default function EventCommandCenterPage() {
  const params = useParams();
  const router = useRouter();
  const clubSlug = params?.clubSlug as string;
  const eventId = params?.id as string;

  const [event, setEvent] = useState<any>(null);
  const [attendees, setAttendees] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Day-of update message
  const [announcementMsg, setAnnouncementMsg] = useState('');
  const [sendingUpdate, setSendingUpdate] = useState(false);
  const [announcementSuccess, setAnnouncementSuccess] = useState(false);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [evRes, attRes] = await Promise.all([
          apiClient.GET('/events/{event_id}', {
            params: { path: { event_id: eventId } },
          }),
          apiClient.GET('/events/{event_id}/attendees', {
            params: { path: { event_id: eventId } },
          }),
        ]);
        if (evRes.data) setEvent(evRes.data as any);
        if (attRes.data) setAttendees((attRes.data as any[]) || []);
      } catch (err) {
        console.error('Command center load err:', err);
      } finally {
        setLoading(false);
      }
    }

    if (eventId) {
      loadData();
    }
  }, [eventId]);

  const handleManualCheckIn = async (userId: string) => {
    try {
      await apiClient.POST('/events/{event_id}/checkin', {
        params: { path: { event_id: eventId } },
        body: { user_id: userId },
      });
      // Refresh attendees
      const attRes = await apiClient.GET('/events/{event_id}/attendees', {
        params: { path: { event_id: eventId } },
      });
      if (attRes.data) setAttendees(attRes.data);
      if (event) setEvent({ ...event, checked_in_count: (event.checked_in_count || 0) + 1 });
    } catch (err) {
      console.error('Manual check-in failed:', err);
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementMsg.trim()) return;
    setSendingUpdate(true);
    setAnnouncementSuccess(false);

    try {
      await apiClient.POST('/events/{event_id}/announcements', {
        params: { path: { event_id: eventId } },
        body: { message: announcementMsg },
      });
      setAnnouncementMsg('');
      setAnnouncementSuccess(true);
      setTimeout(() => setAnnouncementSuccess(false), 4000);
    } catch (err) {
      console.error('Announcement err:', err);
    } finally {
      setSendingUpdate(false);
    }
  };

  const filteredAttendees = attendees.filter((a) => {
    const q = searchQuery.toLowerCase();
    return (
      a.user.name?.toLowerCase().includes(q) ||
      a.user.email?.toLowerCase().includes(q) ||
      a.rsvp_status?.toLowerCase().includes(q)
    );
  });

  if (loading || !event) {
    return (
      <div className="p-12 flex justify-center">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const startDate = new Date(event.start_time);
  const capacityPercent = event.max_capacity
    ? Math.min(100, Math.round((event.going_count / event.max_capacity) * 100))
    : null;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href={`/studio/${clubSlug}/events`}
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-indigo-400">
                {startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
              <span className="text-xs text-slate-500">•</span>
              <span className="text-xs text-slate-400">{event.location_name}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">{event.title}</h1>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <Link
            href={`/studio/${clubSlug}/events/${eventId}/projector`}
            target="_blank"
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-emerald-600/20 transition"
          >
            <QrCode className="w-4 h-4" />
            <span>Launch Projector QR</span>
          </Link>

          <Link
            href={`/e/${eventId}`}
            target="_blank"
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition"
          >
            <span>Public Page</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 shadow-lg">
          <p className="text-xs font-semibold text-slate-400">Confirmed (Going)</p>
          <p className="text-3xl font-extrabold text-emerald-400 mt-2">{event.going_count || 0}</p>
          <p className="text-[11px] text-slate-500 mt-1">Ready for check-in</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 shadow-lg">
          <p className="text-xs font-semibold text-slate-400">Interested</p>
          <p className="text-3xl font-extrabold text-indigo-400 mt-2">{event.interested_count || 0}</p>
          <p className="text-[11px] text-slate-500 mt-1">High conversion potential</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 shadow-lg">
          <p className="text-xs font-semibold text-slate-400">Checked In</p>
          <p className="text-3xl font-extrabold text-cyan-400 mt-2">{event.checked_in_count || 0}</p>
          <p className="text-[11px] text-slate-500 mt-1">Verified present</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 shadow-lg">
          <p className="text-xs font-semibold text-slate-400">Capacity</p>
          <p className="text-3xl font-extrabold text-white mt-2">
            {event.max_capacity ? `${capacityPercent}%` : '∞'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {event.max_capacity ? `${event.going_count} / ${event.max_capacity} spots` : 'No spot limit'}
          </p>
        </div>
      </div>

      {/* Day-Of Targeted Announcement Composer */}
      <div className="p-6 rounded-2xl bg-slate-900/40 border border-slate-800/80 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Send className="w-4 h-4 text-indigo-400" />
              <span>Send Day-Of Update / Room Change</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Strictly notifies users marked <strong>Going</strong> and <strong>Interested</strong> via push notification (anti-spam default).
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">
            {280 - announcementMsg.length} chars left
          </span>
        </div>

        {announcementSuccess && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Update sent successfully to all RSVP'd attendees!</span>
          </div>
        )}

        <form onSubmit={handleSendAnnouncement} className="space-y-3">
          <textarea
            rows={2}
            maxLength={280}
            value={announcementMsg}
            onChange={(e) => setAnnouncementMsg(e.target.value)}
            placeholder="e.g. Room moved to CDS 1101! Pizza just arrived, enter from Commonwealth Ave entrance."
            className="w-full p-3.5 rounded-xl bg-slate-800/80 border border-slate-700 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500 transition"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={sendingUpdate || !announcementMsg.trim()}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition flex items-center gap-2 disabled:opacity-50 shadow-lg shadow-indigo-600/20"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sendingUpdate ? 'Sending...' : 'Dispatch Update Push'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Attendee Roster Table with Search & CSV Export */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">Attendee Roster ({attendees.length})</h2>
            <p className="text-xs text-slate-400">View RSVPs, manual door check-in, and export attendance records.</p>
          </div>

          <div className="flex items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search attendees..."
                className="pl-9 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500"
              />
            </div>

            {/* CSV Download Link */}
            <a
              href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'}/events/${eventId}/attendees.csv`}
              download
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </a>
          </div>
        </div>

        {/* Table */}
        <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900/40 shadow-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/80 border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3.5">Attendee</th>
                <th className="p-3.5">Email</th>
                <th className="p-3.5">RSVP Status</th>
                <th className="p-3.5">Check-In Status</th>
                <th className="p-3.5 text-right">Door Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredAttendees.map((att) => {
                const isCheckedIn = !!att.checked_in_at;
                return (
                  <tr key={att.id} className="hover:bg-slate-800/30 transition">
                    <td className="p-3.5 font-semibold text-white flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] text-slate-300">
                        {att.user.name?.[0] || 'U'}
                      </div>
                      <span>{att.user.name}</span>
                    </td>
                    <td className="p-3.5 text-slate-400 font-mono text-[11px]">{att.user.email}</td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                          att.rsvp_status === 'going'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : att.rsvp_status === 'waitlisted'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                        }`}
                      >
                        {att.rsvp_status}
                      </span>
                    </td>
                    <td className="p-3.5">
                      {isCheckedIn ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Checked In
                        </span>
                      ) : (
                        <span className="text-slate-500">Not arrived</span>
                      )}
                    </td>
                    <td className="p-3.5 text-right">
                      {!isCheckedIn ? (
                        <button
                          onClick={() => handleManualCheckIn(att.user.id)}
                          className="px-2.5 py-1 rounded bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 text-[11px] font-semibold transition"
                        >
                          Check In
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-500 font-mono">
                          {new Date(att.checked_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredAttendees.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500">
                    No attendees match search query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
