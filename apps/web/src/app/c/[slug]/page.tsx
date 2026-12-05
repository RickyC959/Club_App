import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiClient } from '@/lib/api';
import { Users, Globe, MessageSquare, Calendar, MapPin, ArrowRight, Shield, Flag, Check } from 'lucide-react';
import { InstagramIcon } from '@/components/icons';
import { Navbar } from '@/components/navbar';

interface Props {
  params: Promise<{ slug: string }>;
}

async function getClubData(slug: string) {
  try {
    const res = await apiClient.GET('/clubs/{slug}', {
      params: { path: { slug } },
    });
    return (res.data as any) || null;
  } catch (err) {
    return null;
  }
}

async function getClubEvents(hubId: string, clubSlug: string) {
  try {
    const res = await apiClient.GET('/hubs/{hub_id}/discover', {
      params: { path: { hub_id: hubId } },
    });
    const list = (res.data as any[]) || [];
    return list.filter((ev: any) =>
      ev.hosts?.some((h: any) => h.club?.slug === clubSlug)
    );
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const club = await getClubData(slug);

  if (!club) {
    return { title: 'Club Not Found — ClubHub' };
  }

  const title = `${club.name} — ClubHub`;
  const description = club.description || `Join ${club.name} on ClubHub.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: club.avatar_url ? [{ url: club.avatar_url }] : [],
    },
  };
}

export default async function ClubDetailPage({ params }: Props) {
  const { slug } = await params;
  const club = await getClubData(slug);

  if (!club) {
    notFound();
  }

  const events = await getClubEvents(club.hub.id, club.slug);

  return (
    <div className="min-h-screen bg-app text-ink-primary pb-20">
      <Navbar />

      {/* Hero Banner */}
      <div className="bg-surface border-b border-hairline pt-12 pb-8 px-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-elevated border border-hairline shrink-0">
            {club.avatar_url ? (
              <img src={club.avatar_url} alt={club.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-3xl font-semibold text-ink-secondary">
                {club.name[0]}
              </div>
            )}
          </div>

          <div className="space-y-2 flex-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-elevated border border-hairline text-ink-secondary text-xs">
              <MapPin className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.5} />
              <span>{club.hub.name}</span>
              {club.is_verified && (
                <span className="inline-flex items-center gap-1 text-status-success font-medium">
                  <Check className="w-3 h-3" strokeWidth={2} /> Verified
                </span>
              )}
            </div>

            <h1 className="text-3xl font-semibold text-ink-primary tracking-[-0.02em]">{club.name}</h1>
            <p className="text-sm text-ink-secondary max-w-2xl leading-[1.5]">{club.description}</p>

            {/* Tags Strip */}
            {club.tags && club.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2 justify-center sm:justify-start">
                {club.tags.map((t: string) => (
                  <span
                    key={t}
                    className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-elevated border border-hairline text-ink-secondary"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}

            {/* Social Links */}
            <div className="flex items-center gap-3 pt-3 justify-center sm:justify-start">
              {club.social_links?.instagram && (
                <a
                  href={club.social_links.instagram}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-lg bg-elevated hover:bg-app border border-hairline text-ink-secondary hover:text-ink-primary transition"
                >
                  <InstagramIcon className="w-4 h-4" />
                </a>
              )}
              {club.social_links?.discord && (
                <a
                  href={club.social_links.discord}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-lg bg-elevated hover:bg-app border border-hairline text-ink-secondary hover:text-ink-primary transition"
                >
                  <MessageSquare className="w-4 h-4" strokeWidth={1.5} />
                </a>
              )}
              {club.social_links?.website && (
                <a
                  href={club.social_links.website}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-lg bg-elevated hover:bg-app border border-hairline text-ink-secondary hover:text-ink-primary transition"
                >
                  <Globe className="w-4 h-4" strokeWidth={1.5} />
                </a>
              )}
            </div>
          </div>

          <div className="shrink-0 flex flex-col items-center sm:items-end gap-1.5">
            <Link
              href="/login"
              className="px-5 py-2.5 rounded-lg bg-accent-primary hover:bg-accent-hover font-semibold text-accent-on-primary text-xs transition text-center"
            >
              + Follow Club
            </Link>
            <p className="text-[10px] text-ink-secondary text-center sm:text-right max-w-xs leading-tight">
              <strong>Continuous Updates:</strong> Following syncs scheduled events to your feed automatically. Unfollow anytime without fees.
            </p>
          </div>
        </div>
      </div>

      {/* Events List */}
      <main className="max-w-5xl mx-auto px-4 py-10">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-ink-primary mb-6 tabular-nums">
          Upcoming Events ({events.length})
        </h2>

        {events.length === 0 ? (
          <div className="p-12 text-center rounded-xl border border-hairline bg-surface">
            <Calendar className="w-10 h-10 text-ink-muted mx-auto mb-3" strokeWidth={1.5} />
            <h3 className="text-sm font-semibold text-ink-primary">No Upcoming Events</h3>
            <p className="text-xs text-ink-secondary mt-1">Check back later or follow this club for announcements.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {events.map((ev: any) => {
              const dt = new Date(ev.start_time);
              return (
                <Link
                  key={ev.id}
                  href={`/e/${ev.id}`}
                  className="group p-4 rounded-xl border border-hairline bg-surface hover:border-accent-primary transition flex gap-4"
                >
                  <div className="w-20 h-24 rounded-lg overflow-hidden bg-elevated border border-hairline shrink-0 relative">
                    {ev.flyer_image_url ? (
                      <img src={ev.flyer_image_url} alt={ev.title} className="w-full h-full object-cover group-hover:scale-[1.02] transition" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-ink-muted">
                        <Calendar className="w-6 h-6" strokeWidth={1.5} />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <p className="text-xs font-semibold text-accent-primary tabular-nums">
                        {dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} • {dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                      </p>
                      <h3 className="font-semibold text-ink-primary text-sm truncate mt-0.5 group-hover:text-accent-primary transition">
                        {ev.title}
                      </h3>
                      <p className="text-xs text-ink-secondary truncate flex items-center gap-1 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.5} /> {ev.location_name}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-xs text-ink-secondary pt-2 border-t border-hairline tabular-nums">
                      <span>{ev.going_count || 0} attending</span>
                      <span className="inline-flex items-center gap-1 text-accent-primary font-semibold group-hover:translate-x-0.5 transition">
                        Details <ArrowRight className="w-3 h-3" strokeWidth={1.5} />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* UGC Safety & Moderation Reporting (Apple Guideline 1.2 Compliance) */}
        <div className="pt-8 mt-12 border-t border-hairline flex flex-wrap items-center justify-between gap-3 text-xs text-ink-secondary">
          <span className="flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-accent-primary" strokeWidth={1.5} />
            ClubHub Campus Guidelines & Safety Enforced
          </span>
          <a
            href={`mailto:safety@clubhub.app?subject=Report%20Club%20${encodeURIComponent(club.slug)}&body=Club%20Name:%20${encodeURIComponent(club.name)}%0AClub%20Slug:%20${club.slug}%0A%0APlease%20describe%20the%20safety%20or%20content%20violation:`}
            className="inline-flex items-center gap-1.5 text-ink-secondary hover:text-status-destructive transition"
            title="Report this club profile or its content to safety team"
          >
            <Flag className="w-3.5 h-3.5" strokeWidth={1.5} />
            Report Club
          </a>
        </div>
      </main>
    </div>
  );
}
