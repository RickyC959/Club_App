'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { apiClient } from '@/lib/api';
import {
  Calendar,
  Sparkles,
  Users,
  LogOut,
  Compass,
  Shield,
  ChevronDown,
  Building2,
  Menu,
  X,
  ExternalLink,
  Settings,
} from 'lucide-react';

interface Hub {
  id: string;
  name: string;
  slug: string;
  type: string;
  email_domain?: string | null;
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, managedClubs, refreshUser } = useAuth();

  const [hubs, setHubs] = useState<Hub[]>([]);
  const [selectedHub, setSelectedHub] = useState<Hub | null>(null);
  const [showHubMenu, setShowHubMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    async function loadHubs() {
      try {
        const res = await apiClient.GET('/hubs', {});
        if (res.data) {
          const list = res.data as unknown as Hub[];
          setHubs(list);
          if (user?.active_hub_id) {
            const found = list.find((h) => h.id === user.active_hub_id);
            if (found) setSelectedHub(found);
            else if (list.length > 0) setSelectedHub(list[0]);
          } else if (list.length > 0) {
            setSelectedHub(list[0]);
          }
        }
      } catch (err) {
        console.error('Failed fetching hubs:', err);
      }
    }
    loadHubs();
  }, [user?.active_hub_id]);

  const handleSelectHub = async (hub: Hub) => {
    setSelectedHub(hub);
    setShowHubMenu(false);
    if (user) {
      try {
        await apiClient.PATCH('/users/me', {
          body: { active_hub_id: hub.id },
        });
        await refreshUser();
      } catch (err) {
        console.error('Failed saving active hub:', err);
      }
    }
  };

  const isOfficer = managedClubs && managedClubs.length > 0;
  const isStudioPage = pathname?.startsWith('/studio');

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800 bg-slate-950/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand & Campus Hub Selector */}
        <div className="flex items-center gap-4 sm:gap-6">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-indigo-400 flex items-center justify-center text-white font-black text-sm shadow-md group-hover:scale-105 transition-transform">
              CH
            </div>
            <span className="font-extrabold text-lg sm:text-xl tracking-tight text-white">
              Club<span className="text-indigo-400">Hub</span>
            </span>
          </Link>

          {/* Hub Switcher Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowHubMenu(!showHubMenu);
                setShowUserMenu(false);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs text-slate-300 hover:text-white transition shadow-sm"
              title="Switch Campus Hub"
            >
              <Building2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span className="max-w-[120px] sm:max-w-[160px] truncate font-medium">
                {selectedHub?.name || 'Boston University'}
              </span>
              <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
            </button>

            {showHubMenu && (
              <div className="absolute left-0 mt-2 w-64 rounded-xl bg-slate-900 border border-slate-800 shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-3 py-1.5 border-b border-slate-800 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Campus & City Hubs
                </div>
                <div className="max-h-60 overflow-y-auto py-1">
                  {hubs.map((hub) => {
                    const isSelected = selectedHub?.id === hub.id;
                    return (
                      <button
                        key={hub.id}
                        type="button"
                        onClick={() => handleSelectHub(hub)}
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-slate-800/80 transition ${
                          isSelected ? 'text-indigo-400 font-semibold bg-indigo-500/10' : 'text-slate-300'
                        }`}
                      >
                        <div className="truncate">
                          <p className="truncate">{hub.name}</p>
                          <p className="text-[10px] text-slate-500 font-normal">
                            {hub.type === 'university' ? 'Campus Hub' : 'City Hub'}
                          </p>
                        </div>
                        {isSelected && <span className="text-indigo-400 text-xs">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-1">
          <Link
            href="/"
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              pathname === '/'
                ? 'text-indigo-400 bg-indigo-500/10'
                : 'text-slate-300 hover:text-white hover:bg-slate-900'
            }`}
          >
            Explore
          </Link>

          <Link
            href="/calendar"
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
              pathname?.startsWith('/calendar')
                ? 'text-indigo-400 bg-indigo-500/10'
                : 'text-slate-300 hover:text-white hover:bg-slate-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-indigo-400" />
            Calendar
          </Link>

          {user && (
            <Link
              href="/dashboard"
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                pathname?.startsWith('/dashboard')
                  ? 'text-indigo-400 bg-indigo-500/10'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              My Schedule
            </Link>
          )}

          {isOfficer && (
            <Link
              href="/studio"
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                isStudioPage
                  ? 'text-amber-400 bg-amber-500/10'
                  : 'text-slate-300 hover:text-amber-300 hover:bg-slate-900'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              Officer Studio
            </Link>
          )}
        </nav>

        {/* Right Action Area */}
        <div className="flex items-center gap-2 sm:gap-3">
          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowUserMenu(!showUserMenu);
                  setShowHubMenu(false);
                }}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-full bg-slate-900 border border-slate-800 hover:border-slate-700 transition"
              >
                <div className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-[11px] font-bold text-white uppercase shadow-sm">
                  {(user.name || user.email || 'U').substring(0, 2)}
                </div>
                <span className="text-xs font-medium text-slate-200 hidden sm:inline-block max-w-[100px] truncate">
                  {user.name || user.email.split('@')[0]}
                </span>
                <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-slate-900 border border-slate-800 shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-3.5 py-2.5 border-b border-slate-800">
                    <p className="text-xs font-semibold text-white truncate">{user.name || 'Student'}</p>
                    <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
                  </div>

                  <div className="py-1">
                    <Link
                      href="/dashboard"
                      onClick={() => setShowUserMenu(false)}
                      className="w-full text-left px-3.5 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-800/80 flex items-center gap-2"
                    >
                      <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                      My Schedule & RSVPs
                    </Link>

                    <Link
                      href="/dashboard?tab=settings"
                      onClick={() => setShowUserMenu(false)}
                      className="w-full text-left px-3.5 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-800/80 flex items-center gap-2"
                    >
                      <Settings className="w-3.5 h-3.5 text-slate-400" />
                      Account Settings
                    </Link>

                    {isOfficer && (
                      <Link
                        href={isStudioPage ? '/dashboard' : '/studio'}
                        onClick={() => setShowUserMenu(false)}
                        className="w-full text-left px-3.5 py-2 text-xs text-amber-300 hover:text-amber-200 hover:bg-amber-500/10 flex items-center gap-2"
                      >
                        <Shield className="w-3.5 h-3.5 text-amber-400" />
                        {isStudioPage ? 'Switch to Student View' : 'Launch Officer Studio'}
                      </Link>
                    )}
                  </div>

                  <div className="border-t border-slate-800 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        logout();
                        router.push('/');
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="text-xs font-semibold px-3.5 py-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-slate-900 border border-slate-800 transition"
              >
                Sign In
              </Link>
              <Link
                href="/login"
                className="text-xs font-semibold px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition hidden sm:inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3 h-3" />
                Join Campus
              </Link>
            </div>
          )}

          {/* Mobile menu hamburger toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-800 bg-slate-950 px-4 py-3 space-y-2">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-900"
          >
            Explore Events & Clubs
          </Link>
          <Link
            href="/calendar"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-900"
          >
            Campus Calendar
          </Link>
          {user && (
            <>
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-900"
              >
                My Schedule & RSVPs
              </Link>
              <Link
                href="/dashboard?tab=settings"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-900"
              >
                Account Settings
              </Link>
            </>
          )}
          {isOfficer && (
            <Link
              href="/studio"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-amber-400 hover:bg-slate-900"
            >
              Officer Studio
            </Link>
          )}
          {!user && (
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-semibold text-indigo-400 hover:bg-slate-900"
            >
              Sign In / Register
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
