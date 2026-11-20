'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { apiClient } from '@/lib/api';
import { Users2, Check, X, Clock, Calendar, ArrowRight, ShieldCheck } from 'lucide-react';

export default function StudioCollabsPage() {
  const params = useParams();
  const clubSlug = params?.clubSlug as string;

  const [club, setClub] = useState<any>(null);
  const [collabEvents, setCollabEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCollabs() {
      setLoading(true);
      try {
        const cRes = await apiClient.GET('/clubs/{slug}', {
          params: { path: { slug: clubSlug } },
        });
        const cData = cRes.data as any;
        if (cData) {
          setClub(cData);
          const res = await apiClient.GET('/hubs/{hub_id}/discover', {
            params: { path: { hub_id: cData.hub.id } },
          });
          const list = (res.data as any[]) || [];
          // Find events where this club is involved as primary or co-host
          const collabs = list.filter((ev: any) =>
            ev.hosts?.some((h: any) => h.club?.slug === clubSlug && ev.hosts.length > 1)
          );
          setCollabEvents(collabs);
        }
      } catch (err) {
        console.error('Failed loading collabs:', err);
      } finally {
        setLoading(false);
      }
    }

    if (clubSlug) {
      loadCollabs();
    }
  }, [clubSlug]);

  const handleRespond = async (eventId: string, status: 'accepted' | 'declined') => {
    try {
      if (!club?.id) return;
      await apiClient.PATCH('/events/{event_id}/hosts/{club_id}', {
        params: { path: { event_id: eventId, club_id: club.id } },
        body: { status },
      });
      // Refresh
      window.location.reload();
    } catch (err) {
      console.error('Failed responding to collab:', err);
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <Users2 className="w-6 h-6 text-indigo-400" />
          <span>Cross-Club Collaborations</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Review incoming co-host invitations and collaborate with other campus organizations with deduplicated calendar events.
        </p>
      </div>

      {loading ? (
        <div className="p-12 flex justify-center">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : collabEvents.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-slate-800 bg-slate-900/40">
          <Users2 className="w-10 h-10 text-slate-700 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-300">No Active Collaborations</h3>
          <p className="text-xs text-slate-500 mt-1">
            When another club invites {club?.name || 'your club'} as a co-host, the request appears here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {collabEvents.map((ev) => {
            const thisHostRecord = ev.hosts?.find((h: any) => h.club?.slug === clubSlug);
            const isPrimary = thisHostRecord?.role === 'primary';
            const isPending = thisHostRecord?.status === 'pending';
            const startDate = new Date(ev.start_time);

            return (
              <div
                key={ev.id}
                className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-indigo-400">
                      {startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} • {startDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                    </span>
                    <span className="text-slate-600">•</span>
                    <span className="text-xs text-slate-400 font-medium">
                      Primary Host: <strong>{ev.primary_club?.name}</strong>
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-white truncate">{ev.title}</h3>
                  <p className="text-xs text-slate-400 truncate">📍 {ev.location_name}</p>

                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-xs text-slate-500">Your role:</span>
                    <span className="px-2 py-0.2 rounded-full bg-slate-800 text-slate-300 font-semibold text-[11px] capitalize">
                      {thisHostRecord?.role || 'co-host'}
                    </span>
                    <span
                      className={`px-2 py-0.2 rounded-full text-[11px] font-bold capitalize ${
                        thisHostRecord?.status === 'accepted'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : thisHostRecord?.status === 'pending'
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          : 'bg-rose-500/10 text-rose-400'
                      }`}
                    >
                      {thisHostRecord?.status || 'pending'}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-3 shrink-0">
                  {isPending && !isPrimary ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleRespond(ev.id, 'accepted')}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept Collab</span>
                      </button>
                      <button
                        onClick={() => handleRespond(ev.id, 'declined')}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>
                    </div>
                  ) : (
                    <Link
                      href={`/studio/${clubSlug}/events/${ev.id}`}
                      className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition border border-slate-700"
                    >
                      <span>Command Center</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
