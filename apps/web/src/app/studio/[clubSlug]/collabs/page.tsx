'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { apiClient } from '@/lib/api';
import { Users2, Check, X, ArrowRight, MapPin } from 'lucide-react';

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
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary flex items-center gap-2">
          <Users2 className="w-6 h-6 text-accent-primary" strokeWidth={1.5} />
          <span>Cross-Club Collaborations</span>
        </h1>
        <p className="text-xs text-ink-secondary mt-1">
          Review incoming co-host invitations and collaborate with other campus organizations with deduplicated calendar events.
        </p>
      </div>

      {loading ? (
        <div className="p-12 flex justify-center">
          <div className="w-8 h-8 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : collabEvents.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-hairline bg-surface">
          <Users2 className="w-10 h-10 text-ink-muted mx-auto mb-3" strokeWidth={1.5} />
          <h3 className="text-sm font-semibold text-ink-primary">No Active Collaborations</h3>
          <p className="text-xs text-ink-secondary mt-1">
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
                className="p-5 rounded-xl border border-hairline bg-surface flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-accent-primary tabular-nums">
                      {startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} • {startDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                    </span>
                    <span className="text-ink-muted">•</span>
                    <span className="text-xs text-ink-secondary font-medium">
                      Primary Host: <strong className="text-ink-primary">{ev.primary_club?.name}</strong>
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-ink-primary truncate">{ev.title}</h3>
                  <p className="text-xs text-ink-secondary truncate flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-ink-muted shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{ev.location_name}</span>
                  </p>

                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-xs text-ink-secondary">Your role:</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-elevated border border-hairline text-ink-primary font-semibold text-[11px] capitalize">
                      {thisHostRecord?.role || 'co-host'}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize border border-hairline ${
                        thisHostRecord?.status === 'accepted'
                          ? 'bg-status-success-tint text-status-success'
                          : thisHostRecord?.status === 'pending'
                          ? 'bg-status-warning-tint text-status-warning'
                          : 'bg-status-destructive-tint text-status-destructive'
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
                        className="px-3.5 py-1.5 rounded-lg bg-status-success text-accent-on-primary text-xs font-semibold flex items-center gap-1.5 transition"
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>Accept Collab</span>
                      </button>
                      <button
                        onClick={() => handleRespond(ev.id, 'declined')}
                        className="px-3.5 py-1.5 rounded-lg bg-elevated hover:bg-app border border-hairline text-ink-primary text-xs font-semibold flex items-center gap-1 transition"
                      >
                        <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>Decline</span>
                      </button>
                    </div>
                  ) : (
                    <Link
                      href={`/studio/${clubSlug}/events/${ev.id}`}
                      className="px-3.5 py-2 rounded-lg bg-elevated hover:bg-app text-ink-primary text-xs font-semibold flex items-center gap-1.5 transition border border-hairline"
                    >
                      <span>Command Center</span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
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
