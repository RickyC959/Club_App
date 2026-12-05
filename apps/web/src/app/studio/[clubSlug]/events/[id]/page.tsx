'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiClient } from '@/lib/api';
import {
  Users,
  CheckCircle2,
  Send,
  Download,
  QrCode,
  ArrowLeft,
  Search,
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
        <div className="w-8 h-8 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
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
            className="p-2 rounded-lg bg-surface hover:bg-elevated border border-hairline text-ink-secondary hover:text-ink-primary transition"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-accent-primary tabular-nums">
                {startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
              <span className="text-xs text-ink-muted">•</span>
              <span className="text-xs text-ink-secondary">{event.location_name}</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary">{event.title}</h1>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <Link
            href={`/studio/${clubSlug}/events/${eventId}/projector`}
            target="_blank"
            className="px-4 py-2 rounded-lg bg-status-success text-accent-on-primary text-xs font-semibold flex items-center gap-2 transition hover:opacity-90"
          >
            <QrCode className="w-4 h-4" strokeWidth={1.5} />
            <span>Launch Projector QR</span>
          </Link>

          <Link
            href={`/e/${eventId}`}
            target="_blank"
            className="px-3.5 py-2 rounded-lg bg-elevated hover:bg-app text-ink-primary text-xs font-semibold flex items-center gap-1.5 border border-hairline transition"
          >
            <span>Public Page</span>
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 tabular-nums">
        <div className="p-5 rounded-xl bg-surface border border-hairline">
          <p className="text-xs font-semibold text-ink-secondary">Confirmed (Going)</p>
          <p className="text-3xl font-bold text-status-success mt-2">{event.going_count || 0}</p>
          <p className="text-[11px] text-ink-secondary mt-1">Ready for check-in</p>
        </div>

        <div className="p-5 rounded-xl bg-surface border border-hairline">
          <p className="text-xs font-semibold text-ink-secondary">Interested</p>
          <p className="text-3xl font-bold text-accent-primary mt-2">{event.interested_count || 0}</p>
          <p className="text-[11px] text-ink-secondary mt-1">High conversion potential</p>
        </div>

        <div className="p-5 rounded-xl bg-surface border border-hairline">
          <p className="text-xs font-semibold text-ink-secondary">Checked In</p>
          <p className="text-3xl font-bold text-accent-secondary mt-2">{event.checked_in_count || 0}</p>
          <p className="text-[11px] text-ink-secondary mt-1">Verified present</p>
        </div>

        <div className="p-5 rounded-xl bg-surface border border-hairline">
          <p className="text-xs font-semibold text-ink-secondary">Capacity</p>
          <p className="text-3xl font-bold text-ink-primary mt-2">
            {event.max_capacity ? `${capacityPercent}%` : '∞'}
          </p>
          <p className="text-[11px] text-ink-secondary mt-1">
            {event.max_capacity ? `${event.going_count} / ${event.max_capacity} spots` : 'No spot limit'}
          </p>
        </div>
      </div>

      {/* Day-Of Targeted Announcement Composer */}
      <div className="p-6 rounded-xl bg-surface border border-hairline space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink-primary flex items-center gap-2">
              <Send className="w-4 h-4 text-accent-primary" strokeWidth={1.5} />
              <span>Send Day-Of Update / Room Change</span>
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Strictly notifies users marked <strong>Going</strong> and <strong>Interested</strong> via push notification (anti-spam default).
            </p>
          </div>
          <span className="text-xs font-mono text-ink-secondary tabular-nums">
            {280 - announcementMsg.length} chars left
          </span>
        </div>

        {announcementSuccess && (
          <div className="p-3 rounded-lg bg-status-success-tint border border-hairline text-status-success text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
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
            className="w-full p-3.5 rounded-lg bg-elevated border border-hairline text-sm text-ink-primary placeholder-ink-muted outline-none focus:border-accent-primary transition"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={sendingUpdate || !announcementMsg.trim()}
              className="px-5 py-2 rounded-lg bg-accent-primary hover:bg-accent-hover text-accent-on-primary text-xs font-semibold transition flex items-center gap-2 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{sendingUpdate ? 'Sending...' : 'Dispatch Update Push'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Attendee Roster Table with Search & CSV Export */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-ink-primary tracking-[-0.02em] tabular-nums">
              Attendee Roster ({attendees.length})
            </h2>
            <p className="text-xs text-ink-secondary">View RSVPs, manual door check-in, and export attendance records.</p>
          </div>

          <div className="flex items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-2.5" strokeWidth={1.5} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search attendees..."
                className="pl-9 pr-3 py-1.5 rounded-lg bg-surface border border-hairline text-xs text-ink-primary placeholder-ink-muted outline-none focus:border-accent-primary"
              />
            </div>

            {/* CSV Download Link */}
            <a
              href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'}/events/${eventId}/attendees.csv`}
              download
              className="px-3.5 py-2 rounded-lg bg-elevated hover:bg-app border border-hairline text-ink-primary text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Export CSV</span>
            </a>
          </div>
        </div>

        {/* Table */}
        <div className="border border-hairline rounded-xl overflow-hidden bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="bg-elevated border-b border-hairline text-ink-secondary uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3.5">Attendee</th>
                <th className="p-3.5">Email</th>
                <th className="p-3.5">RSVP Status</th>
                <th className="p-3.5">Check-In Status</th>
                <th className="p-3.5 text-right">Door Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {filteredAttendees.map((att) => {
                const isCheckedIn = !!att.checked_in_at;
                return (
                  <tr key={att.id} className="hover:bg-elevated/40 transition">
                    <td className="p-3.5 font-semibold text-ink-primary flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-elevated border border-hairline flex items-center justify-center text-[10px] text-ink-secondary">
                        {att.user.name?.[0] || 'U'}
                      </div>
                      <span>{att.user.name}</span>
                    </td>
                    <td className="p-3.5 text-ink-secondary font-mono text-[11px]">{att.user.email}</td>
                    <td className="p-3.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold capitalize border border-hairline ${
                          att.rsvp_status === 'going'
                            ? 'bg-status-success-tint text-status-success'
                            : att.rsvp_status === 'waitlisted'
                            ? 'bg-status-warning-tint text-status-warning'
                            : 'bg-accent-soft text-accent-primary'
                        }`}
                      >
                        {att.rsvp_status}
                      </span>
                    </td>
                    <td className="p-3.5">
                      {isCheckedIn ? (
                        <span className="inline-flex items-center gap-1 text-status-success font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Checked In
                        </span>
                      ) : (
                        <span className="text-ink-muted">Not arrived</span>
                      )}
                    </td>
                    <td className="p-3.5 text-right tabular-nums">
                      {!isCheckedIn ? (
                        <button
                          onClick={() => handleManualCheckIn(att.user.id)}
                          className="px-2.5 py-1 rounded-lg bg-accent-soft hover:bg-accent-primary text-accent-primary hover:text-accent-on-primary border border-hairline text-[11px] font-semibold transition"
                        >
                          Check In
                        </button>
                      ) : (
                        <span className="text-[11px] text-ink-secondary font-mono">
                          {new Date(att.checked_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredAttendees.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-ink-muted">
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
