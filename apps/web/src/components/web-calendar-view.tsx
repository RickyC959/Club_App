'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { apiClient } from '@/lib/api';
import {
  formatDateKey,
  MONTH_NAMES,
  DAYS_OF_WEEK,
  getWeekDates,
  getMonthMatrix,
  groupEventsByDate,
  formatWeekRange,
} from '@/lib/calendar';
import { PERKS } from '@clubhub/shared';
import { PerkIcon } from '@/components/perk-badge';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  Star,
  ExternalLink,
  Check,
  X,
  Utensils,
  Briefcase,
  Users,
} from 'lucide-react';

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  start_time: string;
  end_time: string;
  location_name: string;
  location_address?: string;
  flyer_image_url?: string | null;
  perks?: string[];
  going_count?: number;
  interested_count?: number;
  max_capacity?: number | null;
  user_state?: {
    rsvp_status: 'going' | 'interested' | 'none';
    is_hidden?: boolean;
  };
  primary_club?: {
    id: string;
    name: string;
    slug: string;
    avatar_url?: string | null;
    is_verified?: boolean;
  };
}

interface WebCalendarViewProps {
  initialEvents?: CalendarEvent[];
  mode?: 'dashboard' | 'standalone';
}

export function WebCalendarView({ initialEvents, mode = 'dashboard' }: WebCalendarViewProps) {
  const { user } = useAuth();

  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDayKey, setSelectedDayKey] = useState<string>(formatDateKey(new Date()));
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'agenda'>('month');
  const [scope, setScope] = useState<'my_schedule' | 'all_campus'>('my_schedule');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'food' | 'career' | 'social'>('all');

  const [events, setEvents] = useState<CalendarEvent[]>(initialEvents || []);
  const [loading, setLoading] = useState(false);
  const [previewEvent, setPreviewEvent] = useState<CalendarEvent | null>(null);

  useEffect(() => {
    async function fetchCalendarEvents() {
      setLoading(true);
      try {
        if (scope === 'my_schedule' && user) {
          const res = await apiClient.GET('/me/calendar', {
            params: { query: { mode: 'my_schedule' } },
          });
          if (res.data) {
            setEvents(res.data as unknown as CalendarEvent[]);
          }
        } else {
          const hubsRes = await apiClient.GET('/hubs', {});
          const hubsList = (hubsRes.data as any[]) || [];
          const activeHubId = user?.active_hub_id || hubsList[0]?.id;

          if (activeHubId) {
            const res = await apiClient.GET('/hubs/{hub_id}/discover', {
              params: { path: { hub_id: activeHubId } },
            });
            if (res.data) {
              setEvents(res.data as unknown as CalendarEvent[]);
            }
          }
        }
      } catch (err) {
        console.error('Failed fetching calendar data:', err);
      } finally {
        setLoading(false);
      }
    }

    fetchCalendarEvents();
  }, [scope, user?.active_hub_id, user]);

  const handlePrev = () => {
    const next = new Date(currentDate);
    if (viewMode === 'month') {
      next.setMonth(next.getMonth() - 1);
    } else {
      next.setDate(next.getDate() - 7);
    }
    setCurrentDate(next);
  };

  const handleNext = () => {
    const next = new Date(currentDate);
    if (viewMode === 'month') {
      next.setMonth(next.getMonth() + 1);
    } else {
      next.setDate(next.getDate() + 7);
    }
    setCurrentDate(next);
  };

  const handleToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDayKey(formatDateKey(today));
  };

  const handleUpdateRsvp = async (eventId: string, newStatus: 'going' | 'interested' | 'none') => {
    if (!user) return;
    try {
      await apiClient.PUT('/events/{event_id}/state', {
        params: { path: { event_id: eventId } },
        body: { rsvp_status: newStatus },
      });

      setEvents((prev) =>
        prev.map((ev) => {
          if (ev.id === eventId) {
            return {
              ...ev,
              user_state: { ...(ev.user_state || { is_hidden: false }), rsvp_status: newStatus },
            };
          }
          return ev;
        })
      );

      if (previewEvent && previewEvent.id === eventId) {
        setPreviewEvent((prev) =>
          prev
            ? {
                ...prev,
                user_state: { ...(prev.user_state || { is_hidden: false }), rsvp_status: newStatus },
              }
            : null
        );
      }
    } catch (err) {
      console.error('Failed updating RSVP:', err);
    }
  };

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (categoryFilter === 'food') {
        return ev.perks?.includes('free_food') || ev.perks?.includes('free_boba');
      }
      if (categoryFilter === 'career') {
        return (
          ev.perks?.includes('resume_review') ||
          ev.title.toLowerCase().includes('career') ||
          ev.title.toLowerCase().includes('workshop')
        );
      }
      if (categoryFilter === 'social') {
        return (
          ev.perks?.includes('music') ||
          ev.title.toLowerCase().includes('social') ||
          ev.title.toLowerCase().includes('party')
        );
      }
      return true;
    });
  }, [events, categoryFilter]);

  const eventsByDate = useMemo(() => groupEventsByDate(filteredEvents), [filteredEvents]);
  const monthMatrix = useMemo(
    () => getMonthMatrix(currentDate.getFullYear(), currentDate.getMonth()),
    [currentDate]
  );
  const weekDates = useMemo(() => getWeekDates(currentDate), [currentDate]);
  const selectedDayEvents = eventsByDate[selectedDayKey] || [];

  return (
    <div className="rounded-xl bg-surface border border-hairline overflow-hidden flex flex-col w-full">
      {/* Top Calendar Toolbar */}
      <div className="p-4 sm:p-5 border-b border-hairline flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-surface">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 bg-elevated p-1 rounded-lg border border-hairline">
            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 rounded-md text-ink-secondary hover:text-ink-primary hover:bg-surface transition"
              title="Previous"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="px-2.5 py-1 rounded-md text-xs font-medium text-ink-primary hover:bg-surface transition"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 rounded-md text-ink-secondary hover:text-ink-primary hover:bg-surface transition"
              title="Next"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          <h2 className="text-lg sm:text-xl font-semibold text-ink-primary tracking-tight tabular-nums">
            {viewMode === 'week'
              ? formatWeekRange(weekDates)
              : `${MONTH_NAMES[currentDate.getMonth()]} ${currentDate.getFullYear()}`}
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {user && (
            <div className="flex items-center p-1 rounded-lg bg-elevated border border-hairline">
              <button
                type="button"
                onClick={() => setScope('my_schedule')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                  scope === 'my_schedule'
                    ? 'bg-accent-primary text-accent-on-primary font-semibold'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                My RSVPs
              </button>
              <button
                type="button"
                onClick={() => setScope('all_campus')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                  scope === 'all_campus'
                    ? 'bg-accent-primary text-accent-on-primary font-semibold'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                All Campus Events
              </button>
            </div>
          )}

          <div className="flex items-center p-1 rounded-lg bg-elevated border border-hairline">
            {(['month', 'week', 'agenda'] as const).map((vm) => (
              <button
                key={vm}
                type="button"
                onClick={() => setViewMode(vm)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition ${
                  viewMode === vm
                    ? 'bg-accent-primary text-accent-on-primary font-semibold'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {vm}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filter Chips Bar */}
      <div className="px-4 py-2.5 border-b border-hairline bg-app flex items-center justify-between gap-3 text-xs overflow-x-auto">
        <div className="flex items-center gap-1.5">
          <span className="text-ink-secondary font-medium text-[11px] mr-1 hidden sm:inline">Filter:</span>
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-2.5 py-1 rounded-full font-medium transition border ${
              categoryFilter === 'all'
                ? 'bg-accent-soft text-accent-primary border-accent-primary font-semibold'
                : 'border-transparent text-ink-secondary hover:text-ink-primary hover:bg-elevated'
            }`}
          >
            All Categories
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('food')}
            className={`px-2.5 py-1 rounded-full font-medium transition flex items-center gap-1.5 border ${
              categoryFilter === 'food'
                ? 'bg-accent-soft text-accent-primary border-accent-primary font-semibold'
                : 'border-transparent text-ink-secondary hover:text-ink-primary hover:bg-elevated'
            }`}
          >
            <Utensils className="w-3 h-3" strokeWidth={1.5} />
            Free Food
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('career')}
            className={`px-2.5 py-1 rounded-full font-medium transition flex items-center gap-1.5 border ${
              categoryFilter === 'career'
                ? 'bg-accent-soft text-accent-primary border-accent-primary font-semibold'
                : 'border-transparent text-ink-secondary hover:text-ink-primary hover:bg-elevated'
            }`}
          >
            <Briefcase className="w-3 h-3" strokeWidth={1.5} />
            Career &amp; Tech
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('social')}
            className={`px-2.5 py-1 rounded-full font-medium transition flex items-center gap-1.5 border ${
              categoryFilter === 'social'
                ? 'bg-accent-soft text-accent-primary border-accent-primary font-semibold'
                : 'border-transparent text-ink-secondary hover:text-ink-primary hover:bg-elevated'
            }`}
          >
            <Users className="w-3 h-3" strokeWidth={1.5} />
            Socials
          </button>
        </div>

        <div className="text-[11px] text-ink-secondary font-medium shrink-0 tabular-nums">
          {loading ? 'Updating...' : `${filteredEvents.length} events loaded`}
        </div>
      </div>

      {/* VIEW MODE 1: MONTH CALENDAR GRID */}
      {viewMode === 'month' && (
        <div className="flex flex-col flex-1">
          <div className="grid grid-cols-7 border-b border-hairline bg-elevated text-center py-2 text-xs font-semibold text-ink-secondary">
            {DAYS_OF_WEEK.map((day) => (
              <div key={day}>{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 auto-rows-fr bg-surface divide-x divide-y divide-hairline min-h-[580px]">
            {monthMatrix.map((cell) => {
              const dayEvents = eventsByDate[cell.dateKey] || [];
              const isSelected = selectedDayKey === cell.dateKey;

              return (
                <div
                  key={cell.dateKey}
                  onClick={() => setSelectedDayKey(cell.dateKey)}
                  className={`p-1.5 sm:p-2 min-h-[100px] sm:min-h-[115px] flex flex-col justify-between transition cursor-pointer select-none relative ${
                    cell.isCurrentMonth ? 'bg-surface' : 'bg-app text-ink-muted'
                  } ${isSelected ? 'ring-2 ring-inset ring-accent-primary bg-accent-soft/40 z-10' : 'hover:bg-elevated/50'}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-xs font-semibold w-6 h-6 rounded-full flex items-center justify-center tabular-nums ${
                        cell.isToday
                          ? 'bg-accent-primary text-accent-on-primary'
                          : cell.isCurrentMonth
                          ? 'text-ink-primary'
                          : 'text-ink-muted'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-semibold text-accent-primary sm:hidden tabular-nums">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 flex-1 hidden sm:block overflow-hidden">
                    {dayEvents.slice(0, 3).map((ev) => {
                      const startTime = new Date(ev.start_time).toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                      });
                      const isGoing = ev.user_state?.rsvp_status === 'going';
                      const hasFood = ev.perks?.includes('free_food') || ev.perks?.includes('free_boba');

                      return (
                        <div
                          key={ev.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewEvent(ev);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[11px] font-medium truncate flex items-center gap-1 transition border ${
                            isGoing
                              ? 'bg-status-success-tint text-status-success border-hairline'
                              : hasFood
                              ? 'bg-status-warning-tint text-status-warning border-hairline'
                              : 'bg-accent-soft text-accent-primary border-hairline'
                          }`}
                          title={`${startTime} • ${ev.title}`}
                        >
                          <span className="text-[9px] font-mono opacity-80 shrink-0 tabular-nums">
                            {startTime.replace(' ', '')}
                          </span>
                          <span className="truncate">{ev.title}</span>
                        </div>
                      );
                    })}

                    {dayEvents.length > 3 && (
                      <div className="text-[10px] font-medium text-ink-secondary px-1 tabular-nums">
                        +{dayEvents.length - 3} more
                      </div>
                    )}
                  </div>

                  <div className="sm:hidden flex items-center justify-center gap-0.5 mt-auto">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <span
                        key={ev.id}
                        className={`w-1.5 h-1.5 rounded-full ${
                          ev.user_state?.rsvp_status === 'going' ? 'bg-status-success' : 'bg-accent-primary'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-4 sm:p-5 border-t border-hairline bg-app">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary tabular-nums">
                Events on {selectedDayKey} ({selectedDayEvents.length})
              </h3>
              <span className="text-[11px] text-ink-secondary">Tap any event for quick RSVP &amp; details</span>
            </div>

            {selectedDayEvents.length === 0 ? (
              <p className="text-xs text-ink-secondary py-3">No events scheduled for this day.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {selectedDayEvents.map((ev) => {
                  const startTime = new Date(ev.start_time).toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                  });
                  const isGoing = ev.user_state?.rsvp_status === 'going';

                  return (
                    <div
                      key={ev.id}
                      onClick={() => setPreviewEvent(ev)}
                      className="p-3 rounded-xl bg-surface border border-hairline hover:border-accent-primary transition cursor-pointer flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 truncate">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-mono font-semibold text-accent-primary tabular-nums">{startTime}</span>
                          {isGoing && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-status-success-tint text-status-success font-semibold">
                              Going
                            </span>
                          )}
                        </div>
                        <h4 className="text-xs font-semibold text-ink-primary truncate">{ev.title}</h4>
                        <p className="text-[11px] text-ink-secondary truncate">
                          {ev.primary_club?.name || 'Club'} • {ev.location_name}
                        </p>
                      </div>

                      <ChevronRight className="w-4 h-4 text-ink-muted shrink-0 mt-1" strokeWidth={1.5} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW MODE 2: WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-hairline bg-surface min-h-[550px]">
          {weekDates.map((day) => {
            const dayEvents = eventsByDate[day.dateKey] || [];
            return (
              <div
                key={day.dateKey}
                onClick={() => setSelectedDayKey(day.dateKey)}
                className={`p-3 flex flex-col justify-between transition ${
                  day.isToday ? 'bg-accent-soft/30' : 'bg-surface'
                }`}
              >
                <div className="pb-3 border-b border-hairline mb-3 text-center sm:text-left">
                  <div className="flex sm:flex-col items-center sm:items-start justify-between gap-1">
                    <span className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">
                      {day.dayName}
                    </span>
                    <span
                      className={`text-sm font-semibold w-7 h-7 rounded-full flex items-center justify-center tabular-nums ${
                        day.isToday ? 'bg-accent-primary text-accent-on-primary' : 'text-ink-primary'
                      }`}
                    >
                      {day.dayNumber}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 flex-1 overflow-y-auto">
                  {dayEvents.length === 0 ? (
                    <p className="text-[11px] text-ink-muted text-center py-4">No events</p>
                  ) : (
                    dayEvents.map((ev) => {
                      const startTime = new Date(ev.start_time).toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                      });
                      const isGoing = ev.user_state?.rsvp_status === 'going';

                      return (
                        <div
                          key={ev.id}
                          onClick={() => setPreviewEvent(ev)}
                          className="p-2.5 rounded-xl bg-app border border-hairline hover:border-accent-primary transition cursor-pointer space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono font-semibold text-accent-primary tabular-nums">{startTime}</span>
                            {isGoing && (
                              <span className="text-[9px] font-semibold text-status-success flex items-center gap-0.5">
                                <Check className="w-2.5 h-2.5" strokeWidth={2} /> Going
                              </span>
                            )}
                          </div>
                          <h5 className="text-xs font-semibold text-ink-primary line-clamp-2 leading-tight">{ev.title}</h5>
                          <p className="text-[10px] text-ink-secondary truncate">{ev.location_name}</p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW MODE 3: AGENDA LIST VIEW */}
      {viewMode === 'agenda' && (
        <div className="p-5 space-y-6">
          {filteredEvents.length === 0 ? (
            <div className="py-16 text-center text-xs text-ink-secondary">
              No events found for this filter.
            </div>
          ) : (
            Object.keys(eventsByDate)
              .sort()
              .map((dateKey) => {
                const dateEvents = eventsByDate[dateKey];
                const d = new Date(dateEvents[0].start_time);
                const formattedDateHeader = d.toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                });

                return (
                  <div key={dateKey} className="space-y-3">
                    <div className="flex items-center gap-2 border-b border-hairline pb-1.5">
                      <CalendarIcon className="w-4 h-4 text-accent-primary" strokeWidth={1.5} />
                      <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                        {formattedDateHeader}
                      </h3>
                      <span className="text-[10px] text-ink-secondary font-mono tabular-nums">({dateEvents.length})</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {dateEvents.map((ev) => {
                        const startTime = new Date(ev.start_time).toLocaleTimeString('en-US', {
                          hour: 'numeric',
                          minute: '2-digit',
                        });
                        const endTime = new Date(ev.end_time).toLocaleTimeString('en-US', {
                          hour: 'numeric',
                          minute: '2-digit',
                        });
                        const isGoing = ev.user_state?.rsvp_status === 'going';

                        return (
                          <div
                            key={ev.id}
                            onClick={() => setPreviewEvent(ev)}
                            className="p-4 rounded-xl bg-app border border-hairline hover:border-accent-primary transition cursor-pointer flex items-start justify-between gap-3"
                          >
                            <div className="space-y-1.5 flex-1 truncate">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-mono font-semibold text-accent-primary tabular-nums">
                                  {startTime} – {endTime}
                                </span>
                                {isGoing && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-status-success-tint text-status-success font-semibold flex items-center gap-1">
                                    <Check className="w-2.5 h-2.5" strokeWidth={2} /> Going
                                  </span>
                                )}
                              </div>
                              <h4 className="text-sm font-semibold text-ink-primary truncate">{ev.title}</h4>
                              <p className="text-xs text-ink-secondary truncate">
                                {ev.primary_club?.name || 'Club'} • {ev.location_name}
                              </p>
                            </div>

                            <button
                              type="button"
                              className="px-2.5 py-1 rounded-lg bg-surface border border-hairline text-xs font-medium text-ink-primary hover:border-accent-primary shrink-0 mt-1"
                            >
                              Details
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
          )}
        </div>
      )}

      {/* Quick Event Preview Modal */}
      {previewEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="w-full max-w-lg rounded-xl bg-surface border border-hairline p-6 shadow-modal space-y-5 relative">
            <button
              type="button"
              onClick={() => setPreviewEvent(null)}
              className="absolute top-4 right-4 text-ink-secondary hover:text-ink-primary p-1 rounded-lg"
            >
              <X className="w-5 h-5" strokeWidth={1.5} />
            </button>

            <div>
              {previewEvent.primary_club && (
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-semibold text-accent-primary">
                    {previewEvent.primary_club.name}
                  </span>
                  {previewEvent.primary_club.is_verified && (
                    <span className="text-[10px] text-status-success inline-flex items-center gap-0.5 font-medium">
                      <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} /> Verified
                    </span>
                  )}
                </div>
              )}
              <h3 className="text-xl font-semibold text-ink-primary tracking-tight">{previewEvent.title}</h3>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-app border border-hairline space-y-1">
                <p className="text-[10px] text-ink-secondary uppercase tracking-wider font-semibold">Date &amp; Time</p>
                <p className="font-semibold text-ink-primary tabular-nums">
                  {new Date(previewEvent.start_time).toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </p>
                <p className="text-accent-primary font-mono text-[11px] tabular-nums">
                  {new Date(previewEvent.start_time).toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}{' '}
                  –{' '}
                  {new Date(previewEvent.end_time).toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-app border border-hairline space-y-1">
                <p className="text-[10px] text-ink-secondary uppercase tracking-wider font-semibold">Venue</p>
                <p className="font-semibold text-ink-primary truncate">{previewEvent.location_name}</p>
                {previewEvent.location_address && (
                  <p className="text-ink-secondary text-[11px] truncate">{previewEvent.location_address}</p>
                )}
              </div>
            </div>

            {previewEvent.perks && previewEvent.perks.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {previewEvent.perks.map((p) => {
                  const perk = PERKS[p as keyof typeof PERKS];
                  if (!perk) return null;
                  return (
                    <span
                      key={p}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-elevated border border-hairline text-ink-primary inline-flex items-center gap-1"
                    >
                      <PerkIcon perkId={p} className="w-3 h-3 text-accent-primary" />
                      {perk.label}
                    </span>
                  );
                })}
              </div>
            )}

            {user && (
              <div className="p-4 rounded-xl bg-app border border-hairline space-y-2">
                <p className="text-xs font-semibold text-ink-primary">Change RSVP Status</p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateRsvp(previewEvent.id, 'going')}
                    className={`py-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1 ${
                      previewEvent.user_state?.rsvp_status === 'going'
                        ? 'bg-status-success text-accent-on-primary'
                        : 'bg-surface border border-hairline text-ink-primary hover:bg-elevated'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Going
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateRsvp(previewEvent.id, 'interested')}
                    className={`py-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1 ${
                      previewEvent.user_state?.rsvp_status === 'interested'
                        ? 'bg-accent-primary text-accent-on-primary'
                        : 'bg-surface border border-hairline text-ink-primary hover:bg-elevated'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" strokeWidth={1.5} /> Interested
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateRsvp(previewEvent.id, 'none')}
                    className="py-2 rounded-lg text-xs font-medium bg-surface border border-hairline text-ink-secondary hover:text-ink-primary transition"
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <Link
                href={`/e/${previewEvent.id}`}
                className="px-4 py-2 rounded-lg bg-accent-primary hover:bg-accent-hover font-semibold text-xs text-accent-on-primary transition flex items-center gap-1.5"
              >
                <span>Full Event Page &amp; Pass</span>
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>

              <button
                type="button"
                onClick={() => setPreviewEvent(null)}
                className="text-xs text-ink-secondary hover:text-ink-primary px-3 py-2"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
