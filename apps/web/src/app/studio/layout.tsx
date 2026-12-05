'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import {
  Calendar,
  Users2,
  Settings,
  PlusCircle,
  LogOut,
  ChevronDown,
  Sparkles,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  const { user, managedClubs, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();

  // Determine current active club
  const activeSlug = (params?.clubSlug as string) || (managedClubs[0]?.slug ?? 'bu-hackers');
  const currentClub = managedClubs.find((c) => c.slug === activeSlug) || managedClubs[0];

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/login');
    }
  }, [user, isLoading, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-app flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const pendingCollabs = currentClub?.pending_collab_count || 0;

  const navItems = [
    {
      name: 'Events',
      href: `/studio/${activeSlug}/events`,
      icon: Calendar,
      active: pathname.startsWith(`/studio/${activeSlug}/events`) && !pathname.endsWith('/new'),
    },
    {
      name: 'Collabs',
      href: `/studio/${activeSlug}/collabs`,
      icon: Users2,
      active: pathname.startsWith(`/studio/${activeSlug}/collabs`),
      badge: pendingCollabs > 0 ? pendingCollabs : undefined,
    },
    {
      name: 'Settings & Officers',
      href: `/studio/${activeSlug}/settings`,
      icon: Settings,
      active: pathname.startsWith(`/studio/${activeSlug}/settings`),
    },
  ];

  return (
    <div className="min-h-screen bg-app text-ink-primary flex">
      {/* 240px Persistent Officer Studio Sidebar */}
      <aside className="w-60 border-r border-hairline bg-surface flex flex-col justify-between shrink-0 h-screen sticky top-0">
        <div>
          {/* Logo & Platform Switcher */}
          <div className="p-4 border-b border-hairline flex items-center justify-between">
            <Link href="/" className="font-semibold text-base tracking-[-0.02em] flex items-center gap-1.5">
              <span className="text-accent-primary">ClubHub</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-accent-soft text-accent-primary border border-hairline">STUDIO</span>
            </Link>
          </div>

          {/* Club Switcher Dropdown */}
          <div className="p-3 border-b border-hairline">
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-ink-secondary mb-1 px-1">Active Club</label>
            <div className="relative">
              <select
                value={activeSlug}
                onChange={(e) => router.push(`/studio/${e.target.value}/events`)}
                className="w-full appearance-none pl-3 pr-8 py-2 rounded-lg bg-elevated text-xs font-semibold text-ink-primary border border-hairline outline-none focus:border-accent-primary cursor-pointer"
              >
                {managedClubs.map((club) => (
                  <option key={club.id} value={club.slug}>
                    {club.name}
                  </option>
                ))}
                {managedClubs.length === 0 && (
                  <option value="bu-hackers">BU Open Source & Hackers</option>
                )}
              </select>
              <ChevronDown className="w-4 h-4 text-ink-muted absolute right-2.5 top-2 pointer-events-none" strokeWidth={1.5} />
            </div>
          </div>

          {/* Action: + New Event */}
          <div className="p-3">
            <Link
              href={`/studio/${activeSlug}/events/new`}
              className="w-full py-2 px-3 rounded-lg bg-accent-primary hover:bg-accent-hover font-semibold text-accent-on-primary text-xs flex items-center justify-center gap-2 transition"
            >
              <PlusCircle className="w-4 h-4" strokeWidth={1.5} />
              <span>+ New Event</span>
            </Link>
          </div>

          {/* Nav Items */}
          <nav className="px-3 py-2 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                    item.active
                      ? 'bg-accent-soft text-accent-primary font-semibold'
                      : 'text-ink-secondary hover:bg-elevated hover:text-ink-primary'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" strokeWidth={1.5} />
                    <span>{item.name}</span>
                  </div>
                  {item.badge !== undefined && (
                    <span className="px-1.5 py-0.5 rounded-full bg-status-warning text-accent-on-primary font-semibold text-[10px] tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Info & Footer */}
        <div className="p-3 border-t border-hairline space-y-2">
          {currentClub && (
            <Link
              href={`/c/${currentClub.slug}`}
              target="_blank"
              className="flex items-center gap-1.5 text-[11px] text-ink-secondary hover:text-accent-primary px-2 py-1 transition"
            >
              <span>View Public Page</span>
              <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
            </Link>
          )}

          <div className="flex items-center justify-between p-2 rounded-lg bg-elevated border border-hairline">
            <div className="min-w-0 pr-2">
              <p className="text-xs font-semibold text-ink-primary truncate">{user.name}</p>
              <p className="text-[10px] text-ink-secondary truncate">{user.email}</p>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="p-1.5 rounded text-ink-secondary hover:text-status-destructive hover:bg-surface transition"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Studio Viewport */}
      <main className="flex-1 min-w-0 overflow-y-auto h-screen bg-app">
        {children}
      </main>
    </div>
  );
}
