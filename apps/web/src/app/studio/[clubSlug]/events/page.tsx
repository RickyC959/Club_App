'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { apiClient } from '@/lib/api';
import {
  Calendar,
  PlusCircle,
  Copy,
  QrCode,
  ChevronRight,
  Users,
  MapPin,
} from 'lucide-react';

export default function StudioEventsListPage() {
  const params = useParams();
  const clubSlug = params?.clubSlug as string;

  const [activeTab, setActiveTab] = useState<'upcoming' | 'drafts' | 'past'>('upcoming');
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    async function loadEvents() {
      setLoading(true);
      try {
        const clubRes = await apiClient.GET('/clubs/{slug}', {
          params: { path: { slug: clubSlug } },
        });
        const cData = clubRes.data as any;
        if (cData?.hub?.id) {
          const res = await apiClient.GET('/hubs/{hub_id}/discover', {
            params: { path: { hub_id: cData.hub.id } },
          });
          const list = (res.data as any[]) || [];
          // Filter events hosted by this club
          const clubEvents = list.filter((ev: any) =>
            ev.hosts?.some((h: any) => h.club?.slug === clubSlug)
          );
          setEvents(clubEvents);
        }
      } catch (err) {
        console.error('Failed loading events:', err);
      } finally {
        setLoading(false);
      }
    }

    if (clubSlug) {
      loadEvents();
    }
  }, [clubSlug]);

  const now = new Date();

  const filteredEvents = events.filter((ev) => {
    const end = new Date(ev.end_time);
    if (activeTab === 'drafts') return ev.status === 'draft';
    if (activeTab === 'past') return end < now && ev.status !== 'draft';
    return end >= now && ev.status !== 'draft';
  });

  const handleCopyLink = (id: string) => {
    const url = `${window.location.origin}/e/${id}`;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary">Events Management</h1>
          <p className="text-xs text-ink-secondary mt-1">
            Create, schedule, and review attendance for your club's events.
          </p>
        </div>

        <Link
          href={`/studio/${clubSlug}/events/new`}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent-primary hover:bg-accent-hover font-semibold text-accent-on-primary text-xs transition self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" strokeWidth={1.5} />
          <span>+ Create Event</span>
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-hairline pb-3">
        {(['upcoming', 'drafts', 'past'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold capitalize transition ${
              activeTab === tab
                ? 'bg-accent-primary text-accent-on-primary'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Table / List */}
      {loading ? (
        <div className="p-12 flex justify-center">
          <div className="w-8 h-8 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-hairline bg-surface">
          <Calendar className="w-10 h-10 text-ink-muted mx-auto mb-3" strokeWidth={1.5} />
          <h3 className="text-sm font-semibold text-ink-primary">No {activeTab} events</h3>
          <p className="text-xs text-ink-secondary mt-1">Get started by creating an event using flyer parsing.</p>
          <Link
            href={`/studio/${clubSlug}/events/new`}
            className="inline-flex items-center gap-2 mt-4 px-3.5 py-2 rounded-lg bg-accent-primary hover:bg-accent-hover text-accent-on-primary text-xs font-semibold transition"
          >
            + Create New Event
          </Link>
        </div>
      ) : (
        <div className="border border-hairline rounded-xl overflow-hidden bg-surface">
          <div className="divide-y divide-hairline">
            {filteredEvents.map((ev) => {
              const start = new Date(ev.start_time);
              const isCollab = (ev.co_hosts || []).length > 0;

              return (
                <div
                  key={ev.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-elevated/50 transition group"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-14 h-16 rounded-lg bg-elevated overflow-hidden shrink-0 border border-hairline relative">
                      {ev.flyer_image_url ? (
                        <img src={ev.flyer_image_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-ink-muted">
                          <Calendar className="w-5 h-5" strokeWidth={1.5} />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-accent-primary tabular-nums">
                          {start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} • {start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                        </span>
                        {isCollab && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-accent-soft text-accent-secondary border border-hairline">
                            Collab
                          </span>
                        )}
                        {ev.status === 'draft' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-status-warning-tint text-status-warning border border-hairline">
                            Draft
                          </span>
                        )}
                      </div>

                      <h3 className="font-semibold text-ink-primary text-sm truncate mt-0.5 group-hover:text-accent-primary transition">
                        {ev.title}
                      </h3>

                      <p className="text-xs text-ink-secondary truncate mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-ink-muted shrink-0" strokeWidth={1.5} />
                        <span className="truncate">{ev.location_name}</span>
                      </p>
                    </div>
                  </div>

                  {/* Actions & Stats */}
                  <div className="flex items-center gap-3 shrink-0 self-end sm:self-auto">
                    <div className="text-right pr-2 hidden md:block tabular-nums">
                      <p className="text-xs font-semibold text-ink-primary flex items-center gap-1 justify-end">
                        <Users className="w-3.5 h-3.5 text-accent-primary" strokeWidth={1.5} />
                        <span>{ev.going_count || 0} Going</span>
                      </p>
                      <p className="text-[10px] text-ink-secondary">{ev.interested_count || 0} interested</p>
                    </div>

                    <button
                      onClick={() => handleCopyLink(ev.id)}
                      title="Copy Public Link"
                      className="p-2 rounded-lg bg-elevated hover:bg-app border border-hairline text-ink-secondary hover:text-ink-primary transition text-xs flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span className="text-[11px]">{copiedId === ev.id ? 'Copied!' : 'Link'}</span>
                    </button>

                    <Link
                      href={`/studio/${clubSlug}/events/${ev.id}/projector`}
                      target="_blank"
                      title="Projector QR Code"
                      className="p-2 rounded-lg bg-elevated hover:bg-app border border-hairline text-ink-secondary hover:text-ink-primary transition"
                    >
                      <QrCode className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </Link>

                    <Link
                      href={`/studio/${clubSlug}/events/${ev.id}`}
                      className="px-3 py-1.5 rounded-lg bg-accent-soft hover:bg-accent-primary border border-hairline text-accent-primary hover:text-accent-on-primary text-xs font-semibold transition flex items-center gap-1"
                    >
                      <span>Command Center</span>
                      <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
