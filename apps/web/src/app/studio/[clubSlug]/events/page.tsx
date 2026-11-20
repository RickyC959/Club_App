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
  ExternalLink,
  ChevronRight,
  Sparkles,
  Users,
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
          <h1 className="text-2xl font-bold tracking-tight text-white">Events Management</h1>
          <p className="text-xs text-slate-400 mt-1">
            Create, schedule, and review attendance for your club's events.
          </p>
        </div>

        <Link
          href={`/studio/${clubSlug}/events/new`}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold text-white text-xs shadow-lg shadow-indigo-600/20 transition self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" />
          <span>+ Create Event</span>
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        {(['upcoming', 'drafts', 'past'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold capitalize transition ${
              activeTab === tab
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Table / List */}
      {loading ? (
        <div className="p-12 flex justify-center">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-slate-800/80 bg-slate-900/40">
          <Calendar className="w-10 h-10 text-slate-700 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-300">No {activeTab} events</h3>
          <p className="text-xs text-slate-500 mt-1">Get started by creating an event using AI flyer parsing.</p>
          <Link
            href={`/studio/${clubSlug}/events/new`}
            className="inline-flex items-center gap-2 mt-4 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
          >
            + Create New Event
          </Link>
        </div>
      ) : (
        <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900/40 shadow-xl">
          <div className="divide-y divide-slate-800/80">
            {filteredEvents.map((ev) => {
              const start = new Date(ev.start_time);
              const isCollab = (ev.co_hosts || []).length > 0;

              return (
                <div
                  key={ev.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-800/40 transition group"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-14 h-16 rounded-lg bg-slate-800 overflow-hidden shrink-0 border border-slate-700 relative">
                      {ev.flyer_image_url ? (
                        <img src={ev.flyer_image_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-600">
                          <Calendar className="w-5 h-5" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-indigo-400">
                          {start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} • {start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                        </span>
                        {isCollab && (
                          <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                            Collab
                          </span>
                        )}
                        {ev.status === 'draft' && (
                          <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            Draft
                          </span>
                        )}
                      </div>

                      <h3 className="font-bold text-white text-sm truncate mt-0.5 group-hover:text-indigo-300 transition">
                        {ev.title}
                      </h3>

                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        📍 {ev.location_name}
                      </p>
                    </div>
                  </div>

                  {/* Actions & Stats */}
                  <div className="flex items-center gap-3 shrink-0 self-end sm:self-auto">
                    <div className="text-right pr-2 hidden md:block">
                      <p className="text-xs font-bold text-white flex items-center gap-1 justify-end">
                        <Users className="w-3.5 h-3.5 text-indigo-400" />
                        <span>{ev.going_count || 0} Going</span>
                      </p>
                      <p className="text-[10px] text-slate-400">{ev.interested_count || 0} interested</p>
                    </div>

                    <button
                      onClick={() => handleCopyLink(ev.id)}
                      title="Copy Public Link"
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition text-xs flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span className="text-[11px]">{copiedId === ev.id ? 'Copied!' : 'Link'}</span>
                    </button>

                    <Link
                      href={`/studio/${clubSlug}/events/${ev.id}/projector`}
                      target="_blank"
                      title="Projector QR Code"
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                    </Link>

                    <Link
                      href={`/studio/${clubSlug}/events/${ev.id}`}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600 border border-indigo-500/30 text-indigo-300 hover:text-white text-xs font-semibold transition flex items-center gap-1"
                    >
                      <span>Command Center</span>
                      <ChevronRight className="w-3.5 h-3.5" />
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
