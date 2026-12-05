'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { apiClient } from '@/lib/api';
import {
  Calendar,
  LogOut,
  Shield,
  ChevronDown,
  Building2,
  Menu,
  X,
  Settings,
  Check,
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
    <header className="sticky top-0 z-40 w-full border-b border-hairline bg-surface/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 sm:gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent-primary flex items-center justify-center text-accent-on-primary font-semibold text-sm">
              CH
            </div>
            <span className="font-semibold text-lg tracking-tight text-ink-primary">
              Club<span className="text-accent-primary">Hub</span>
            </span>
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowHubMenu(!showHubMenu);
                setShowUserMenu(false);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-elevated border border-hairline text-xs text-ink-primary hover:border-accent-primary transition"
              title="Switch Campus Hub"
            >
              <Building2 className="w-3.5 h-3.5 text-accent-primary shrink-0" strokeWidth={1.5} />
              <span className="max-w-[120px] sm:max-w-[160px] truncate font-medium">
                {selectedHub?.name || 'Boston University'}
              </span>
              <ChevronDown className="w-3 h-3 text-ink-secondary shrink-0" strokeWidth={1.5} />
            </button>

            {showHubMenu && (
              <div className="absolute left-0 mt-2 w-64 rounded-xl bg-surface border border-hairline shadow-modal py-1.5 z-50">
                <div className="px-3 py-1.5 border-b border-hairline text-[11px] font-semibold text-ink-secondary uppercase tracking-wider">
                  Campus &amp; City Hubs
                </div>
                <div className="max-h-60 overflow-y-auto py-1">
                  {hubs.map((hub) => {
                    const isSelected = selectedHub?.id === hub.id;
                    return (
                      <button
                        key={hub.id}
                        type="button"
                        onClick={() => handleSelectHub(hub)}
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-elevated transition ${
                          isSelected ? 'text-accent-primary font-semibold bg-accent-soft' : 'text-ink-primary'
                        }`}
                      >
                        <div className="truncate">
                          <p className="truncate">{hub.name}</p>
                          <p className="text-[10px] text-ink-secondary font-normal">
                            {hub.type === 'university' ? 'Campus Hub' : 'City Hub'}
                          </p>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-accent-primary shrink-0" strokeWidth={1.5} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <nav className="hidden md:flex items-center gap-1">
          <Link
            href="/"
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              pathname === '/'
                ? 'text-accent-primary bg-accent-soft font-semibold'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated'
            }`}
          >
            Explore
          </Link>

          <Link
            href="/calendar"
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5 ${
              pathname?.startsWith('/calendar')
                ? 'text-accent-primary bg-accent-soft font-semibold'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" strokeWidth={1.5} />
            Calendar
          </Link>

          {user && (
            <Link
              href="/dashboard"
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                pathname?.startsWith('/dashboard')
                  ? 'text-accent-primary bg-accent-soft font-semibold'
                  : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated'
              }`}
            >
              My Schedule
            </Link>
          )}

          {isOfficer && (
            <Link
              href="/studio"
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5 ${
                isStudioPage
                  ? 'text-accent-primary bg-accent-soft font-semibold'
                  : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-accent-secondary" strokeWidth={1.5} />
              Officer Studio
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowUserMenu(!showUserMenu);
                  setShowHubMenu(false);
                }}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-full bg-elevated border border-hairline hover:border-accent-primary transition"
              >
                <div className="w-6 h-6 rounded-full bg-accent-primary flex items-center justify-center text-[11px] font-semibold text-accent-on-primary uppercase">
                  {(user.name || user.email || 'U').substring(0, 2)}
                </div>
                <span className="text-xs font-medium text-ink-primary hidden sm:inline-block max-w-[100px] truncate">
                  {user.name || user.email.split('@')[0]}
                </span>
                <ChevronDown className="w-3 h-3 text-ink-secondary shrink-0" strokeWidth={1.5} />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-surface border border-hairline shadow-modal py-1.5 z-50">
                  <div className="px-3.5 py-2.5 border-b border-hairline">
                    <p className="text-xs font-semibold text-ink-primary truncate">{user.name || 'Student'}</p>
                    <p className="text-[11px] text-ink-secondary truncate">{user.email}</p>
                  </div>

                  <div className="py-1">
                    <Link
                      href="/dashboard"
                      onClick={() => setShowUserMenu(false)}
                      className="w-full text-left px-3.5 py-2 text-xs text-ink-secondary hover:text-ink-primary hover:bg-elevated flex items-center gap-2"
                    >
                      <Calendar className="w-3.5 h-3.5 text-accent-primary" strokeWidth={1.5} />
                      My Schedule &amp; RSVPs
                    </Link>

                    <Link
                      href="/dashboard?tab=settings"
                      onClick={() => setShowUserMenu(false)}
                      className="w-full text-left px-3.5 py-2 text-xs text-ink-secondary hover:text-ink-primary hover:bg-elevated flex items-center gap-2"
                    >
                      <Settings className="w-3.5 h-3.5 text-ink-secondary" strokeWidth={1.5} />
                      Account Settings
                    </Link>

                    {isOfficer && (
                      <Link
                        href={isStudioPage ? '/dashboard' : '/studio'}
                        onClick={() => setShowUserMenu(false)}
                        className="w-full text-left px-3.5 py-2 text-xs text-ink-primary hover:bg-elevated flex items-center gap-2"
                      >
                        <Shield className="w-3.5 h-3.5 text-accent-secondary" strokeWidth={1.5} />
                        {isStudioPage ? 'Switch to Student View' : 'Launch Officer Studio'}
                      </Link>
                    )}
                  </div>

                  <div className="border-t border-hairline pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        logout();
                        router.push('/');
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-status-destructive hover:bg-status-destructive-tint flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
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
                className="text-xs font-medium px-3.5 py-1.5 rounded-lg text-ink-primary hover:bg-elevated border border-hairline transition"
              >
                Sign In
              </Link>
              <Link
                href="/login"
                className="text-xs font-semibold px-3.5 py-1.5 rounded-lg bg-accent-primary hover:bg-accent-hover text-accent-on-primary transition hidden sm:inline-flex items-center gap-1.5"
              >
                Join Campus
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-elevated"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" strokeWidth={1.5} /> : <Menu className="w-5 h-5" strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-b border-hairline bg-surface px-4 py-3 space-y-1">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-sm font-medium text-ink-primary hover:bg-elevated"
          >
            Explore Events &amp; Clubs
          </Link>
          <Link
            href="/calendar"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-sm font-medium text-ink-primary hover:bg-elevated"
          >
            Campus Calendar
          </Link>
          {user && (
            <>
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-ink-primary hover:bg-elevated"
              >
                My Schedule &amp; RSVPs
              </Link>
              <Link
                href="/dashboard?tab=settings"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-ink-primary hover:bg-elevated"
              >
                Account Settings
              </Link>
            </>
          )}
          {isOfficer && (
            <Link
              href="/studio"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-ink-primary hover:bg-elevated"
            >
              Officer Studio
            </Link>
          )}
          {!user && (
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-semibold text-accent-primary hover:bg-elevated"
            >
              Sign In / Register
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
