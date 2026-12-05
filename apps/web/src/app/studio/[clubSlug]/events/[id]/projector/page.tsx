'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { apiClient } from '@/lib/api';
import { Users, Maximize, Minimize, MapPin } from 'lucide-react';

export default function ProjectorCheckInView() {
  const params = useParams();
  const eventId = params?.id as string;

  const [event, setEvent] = useState<any>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    async function loadEvent() {
      try {
        const res = await apiClient.GET('/events/{event_id}', {
          params: { path: { event_id: eventId } },
        });
        if (res.data) setEvent(res.data as any);
      } catch (err) {
        console.error('Failed loading event for projector:', err);
      }
    }

    loadEvent();
    const interval = setInterval(loadEvent, 5000); // Live poll check-in count every 5s
    return () => clearInterval(interval);
  }, [eventId]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
        setIsFullscreen(false);
      }
    }
  };

  if (!event) {
    return (
      <div className="min-h-screen bg-app flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const qrData = `clubhub://event/${eventId}/checkin`;

  return (
    <div className="min-h-screen bg-app text-ink-primary flex flex-col justify-between p-8 sm:p-14 select-none">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-3xl font-bold tracking-[-0.02em] text-accent-primary">ClubHub</span>
          <span className="px-2.5 py-1 rounded-md bg-accent-soft text-accent-primary border border-hairline font-mono text-xs font-semibold uppercase tracking-wider">
            PROJECTOR MODE
          </span>
        </div>

        <button
          onClick={toggleFullscreen}
          className="p-3 rounded-lg bg-surface hover:bg-elevated border border-hairline text-ink-secondary hover:text-ink-primary transition"
          title="Toggle Fullscreen"
        >
          {isFullscreen ? <Minimize className="w-6 h-6" strokeWidth={1.5} /> : <Maximize className="w-6 h-6" strokeWidth={1.5} />}
        </button>
      </div>

      {/* Center QR & Titles */}
      <div className="max-w-4xl mx-auto my-auto text-center space-y-8 flex flex-col items-center">
        <div className="space-y-3">
          <p className="text-xl sm:text-2xl font-semibold text-status-success uppercase tracking-widest">
            Scan with ClubHub App to Check In
          </p>
          <h1 className="text-4xl sm:text-6xl font-bold tracking-[-0.02em] text-ink-primary max-w-3xl">
            {event.title}
          </h1>
          <p className="text-lg text-ink-secondary font-medium flex items-center justify-center gap-2">
            <MapPin className="w-5 h-5 text-ink-muted shrink-0" strokeWidth={1.5} />
            <span>{event.location_name} {event.location_address ? `• ${event.location_address}` : ''}</span>
          </p>
        </div>

        {/* High-Contrast Huge QR Card */}
        <div className="p-8 bg-white rounded-xl border border-hairline flex items-center justify-center">
          <img
            src={`https://api.qrserver.com/v1/create-qr-code/?size=360x360&data=${encodeURIComponent(qrData)}`}
            alt="Check-in QR"
            className="w-72 h-72 sm:w-80 sm:h-80"
          />
        </div>

        {/* Live Attendance Counter */}
        <div className="inline-flex items-center gap-4 px-8 py-3.5 rounded-full bg-surface border border-hairline tabular-nums">
          <Users className="w-6 h-6 text-accent-primary" strokeWidth={1.5} />
          <span className="text-2xl font-bold text-ink-primary">
            {event.checked_in_count || 0}
          </span>
          <span className="text-ink-secondary text-sm font-semibold uppercase tracking-wider">
            Checked In
          </span>
          <span className="text-hairline">|</span>
          <span className="text-ink-secondary text-sm font-semibold">
            {event.going_count || 0} RSVPs
          </span>
        </div>
      </div>

      {/* Footer Instructions */}
      <div className="text-center text-xs text-ink-muted font-mono">
        Scan from the ClubHub iOS / Android app camera scanner or standard mobile camera.
      </div>
    </div>
  );
}
