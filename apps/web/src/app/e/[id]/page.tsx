import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { apiClient } from '@/lib/api';
import { EventClientView } from './event-client-view';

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
  const flyer =
    event.flyer_image_url ||
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200';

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

  return <EventClientView initialEvent={event} />;
}
