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
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* 240px Persistent Officer Studio Sidebar */}
      <aside className="w-60 border-r border-slate-800 bg-slate-900/60 flex flex-col justify-between shrink-0 h-screen sticky top-0">
        <div>
          {/* Logo & Platform Switcher */}
          <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
            <Link href="/" className="font-extrabold text-base tracking-tight flex items-center gap-1.5">
              <span className="text-indigo-400">ClubHub</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">STUDIO</span>
            </Link>
          </div>

          {/* Club Switcher Dropdown */}
          <div className="p-3 border-b border-slate-800/80">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1 px-1">Active Club</label>
            <div className="relative">
              <select
                value={activeSlug}
                onChange={(e) => router.push(`/studio/${e.target.value}/events`)}
                className="w-full appearance-none pl-3 pr-8 py-2 rounded-lg bg-slate-800 text-xs font-semibold text-white border border-slate-700 outline-none focus:border-indigo-500 cursor-pointer"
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
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
            </div>
          </div>

          {/* Action: + New Event */}
          <div className="p-3">
            <Link
              href={`/studio/${activeSlug}/events/new`}
              className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold text-white text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 transition"
            >
              <PlusCircle className="w-4 h-4" />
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
                      ? 'bg-slate-800 text-white font-semibold'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.name}</span>
                  </div>
                  {item.badge !== undefined && (
                    <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 font-bold text-[10px]">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Info & Footer */}
        <div className="p-3 border-t border-slate-800/80 space-y-2">
          {currentClub && (
            <Link
              href={`/c/${currentClub.slug}`}
              target="_blank"
              className="flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-indigo-400 px-2 py-1 transition"
            >
              <span>View Public Page</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          )}

          <div className="flex items-center justify-between p-2 rounded-lg bg-slate-800/40 border border-slate-800/60">
            <div className="min-w-0 pr-2">
              <p className="text-xs font-semibold text-white truncate">{user.name}</p>
              <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Studio Viewport */}
      <main className="flex-1 min-w-0 overflow-y-auto h-screen bg-slate-950">
        {children}
      </main>
    </div>
  );
}
