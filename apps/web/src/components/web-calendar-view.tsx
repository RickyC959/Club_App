'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { apiClient } from '@/lib/api';
import {
  DayCell,
  formatDateKey,
  isSameDay,
  MONTH_NAMES,
  DAYS_OF_WEEK,
  getWeekDates,
  getMonthMatrix,
  groupEventsByDate,
  formatWeekRange,
} from '@/lib/calendar';
import { PERKS } from '@clubhub/shared';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Users,
  Sparkles,
  Filter,
  CheckCircle2,
  Star,
  XCircle,
  ExternalLink,
  Download,
  Copy,
  Check,
  Flame,
  X,
  Plus,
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

  // Load events based on scope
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
          // All campus events for the active hub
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

  // Navigate calendar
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

  // RSVP updater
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

  // Filter events by perk/category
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

  // Group events by YYYY-MM-DD
  const eventsByDate = useMemo(() => {
    return groupEventsByDate(filteredEvents);
  }, [filteredEvents]);

  // Month Matrix (7 columns x N rows)
  const monthMatrix = useMemo(() => {
    return getMonthMatrix(currentDate.getFullYear(), currentDate.getMonth());
  }, [currentDate]);

  // Week Dates (7 days Mon - Sun)
  const weekDates = useMemo(() => {
    return getWeekDates(currentDate);
  }, [currentDate]);

  const selectedDayEvents = eventsByDate[selectedDayKey] || [];

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden flex flex-col w-full">
      {/* Top Calendar Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/80">
        {/* Left: Navigation & Date Title */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
            {viewMode === 'week'
              ? formatWeekRange(weekDates)
              : `${MONTH_NAMES[currentDate.getMonth()]} ${currentDate.getFullYear()}`}
          </h2>
        </div>

        {/* Center: Scope Toggle (My Schedule vs All Campus) */}
        <div className="flex items-center gap-2">
          {user && (
            <div className="flex items-center p-1 rounded-xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                onClick={() => setScope('my_schedule')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  scope === 'my_schedule'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                My RSVPs
              </button>
              <button
                type="button"
                onClick={() => setScope('all_campus')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  scope === 'all_campus'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                All Campus Events
              </button>
            </div>
          )}

          {/* Right: View Mode Toggle */}
          <div className="flex items-center p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                viewMode === 'month'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                viewMode === 'week'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Week
            </button>
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                viewMode === 'agenda'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Agenda
            </button>
          </div>
        </div>
      </div>

      {/* Filter Chips Bar */}
      <div className="px-4 py-2.5 border-b border-slate-800/80 bg-slate-950/40 flex items-center justify-between gap-3 text-xs overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 font-medium text-[11px] mr-1 hidden sm:inline">Filter:</span>
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-2.5 py-1 rounded-lg font-semibold transition ${
              categoryFilter === 'all'
                ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            All Categories
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('food')}
            className={`px-2.5 py-1 rounded-lg font-semibold transition flex items-center gap-1 ${
              categoryFilter === 'food'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            🍕 Free Food
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('career')}
            className={`px-2.5 py-1 rounded-lg font-semibold transition flex items-center gap-1 ${
              categoryFilter === 'career'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            💼 Career & Tech
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('social')}
            className={`px-2.5 py-1 rounded-lg font-semibold transition flex items-center gap-1 ${
              categoryFilter === 'social'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            🎉 Socials
          </button>
        </div>

        <div className="text-[11px] text-slate-500 font-medium shrink-0">
          {filteredEvents.length} events loaded
        </div>
      </div>

      {/* VIEW MODE 1: MONTH CALENDAR GRID */}
      {viewMode === 'month' && (
        <div className="flex flex-col flex-1">
          {/* Day of Week Headers */}
          <div className="grid grid-cols-7 border-b border-slate-800 bg-slate-950/60 text-center py-2 text-xs font-bold text-slate-400">
            {DAYS_OF_WEEK.map((day) => (
              <div key={day}>{day}</div>
            ))}
          </div>

          {/* Month Matrix Cells */}
          <div className="grid grid-cols-7 auto-rows-fr bg-slate-900 divide-x divide-y divide-slate-800/80 min-h-[580px]">
            {monthMatrix.map((cell) => {
              const dayEvents = eventsByDate[cell.dateKey] || [];
              const isSelected = selectedDayKey === cell.dateKey;

              return (
                <div
                  key={cell.dateKey}
                  onClick={() => setSelectedDayKey(cell.dateKey)}
                  className={`p-1.5 sm:p-2 min-h-[100px] sm:min-h-[115px] flex flex-col justify-between transition cursor-pointer select-none relative ${
                    cell.isCurrentMonth ? 'bg-slate-900/60' : 'bg-slate-950/30 text-slate-600'
                  } ${isSelected ? 'ring-2 ring-indigo-500/80 bg-indigo-950/20 z-10' : 'hover:bg-slate-800/40'}`}
                >
                  {/* Top Day Number Row */}
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                        cell.isToday
                          ? 'bg-indigo-600 text-white shadow-md'
                          : cell.isCurrentMonth
                          ? 'text-slate-200'
                          : 'text-slate-600'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-bold text-indigo-400 sm:hidden">
                        ● {dayEvents.length}
                      </span>
                    )}
                  </div>

                  {/* Desktop Event Pills */}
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
                          className={`px-1.5 py-0.5 rounded text-[11px] font-medium truncate flex items-center gap-1 transition ${
                            isGoing
                              ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/30'
                              : hasFood
                              ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30'
                              : 'bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20 border border-indigo-500/20'
                          }`}
                          title={`${startTime} • ${ev.title}`}
                        >
                          <span className="text-[9px] font-mono opacity-80 shrink-0">
                            {startTime.replace(' ', '')}
                          </span>
                          <span className="truncate">{ev.title}</span>
                        </div>
                      );
                    })}

                    {dayEvents.length > 3 && (
                      <div className="text-[10px] font-bold text-slate-500 px-1">
                        +{dayEvents.length - 3} more
                      </div>
                    )}
                  </div>

                  {/* Mobile Indicator Dot */}
                  <div className="sm:hidden flex items-center justify-center gap-0.5 mt-auto">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <span
                        key={ev.id}
                        className={`w-1.5 h-1.5 rounded-full ${
                          ev.user_state?.rsvp_status === 'going' ? 'bg-emerald-400' : 'bg-indigo-400'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Day Agenda Drawer (Shows events on the clicked day) */}
          <div className="p-4 sm:p-5 border-t border-slate-800 bg-slate-950/60">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Events on {selectedDayKey} ({selectedDayEvents.length})
              </h3>
              <span className="text-[11px] text-slate-500">Tap any event for quick RSVP & details</span>
            </div>

            {selectedDayEvents.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No events scheduled for this day.</p>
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
                      className="p-3 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500/40 transition cursor-pointer flex items-start justify-between gap-3 shadow-sm"
                    >
                      <div className="space-y-1 truncate">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-mono font-bold text-indigo-400">{startTime}</span>
                          {isGoing && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                              Going
                            </span>
                          )}
                        </div>
                        <h4 className="text-xs font-bold text-white truncate">{ev.title}</h4>
                        <p className="text-[11px] text-slate-400 truncate">
                          {ev.primary_club?.name || 'Club'} • {ev.location_name}
                        </p>
                      </div>

                      <ChevronRight className="w-4 h-4 text-slate-500 shrink-0 mt-1" />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW MODE 2: WEEK VIEW (7 Vertical Columns) */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 bg-slate-900/60 min-h-[550px]">
          {weekDates.map((day) => {
            const dayEvents = eventsByDate[day.dateKey] || [];
            const isSelected = selectedDayKey === day.dateKey;

            return (
              <div
                key={day.dateKey}
                onClick={() => setSelectedDayKey(day.dateKey)}
                className={`p-3 flex flex-col justify-between transition ${
                  day.isToday ? 'bg-indigo-950/20' : 'bg-slate-900/40'
                }`}
              >
                {/* Column Day Header */}
                <div className="pb-3 border-b border-slate-800/80 mb-3 text-center sm:text-left">
                  <div className="flex sm:flex-col items-center sm:items-start justify-between gap-1">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      {day.dayName}
                    </span>
                    <span
                      className={`text-sm font-black w-7 h-7 rounded-full flex items-center justify-center ${
                        day.isToday ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-200'
                      }`}
                    >
                      {day.dayNumber}
                    </span>
                  </div>
                </div>

                {/* Day's Event Cards */}
                <div className="space-y-2.5 flex-1 overflow-y-auto">
                  {dayEvents.length === 0 ? (
                    <p className="text-[11px] text-slate-600 text-center py-4">No events</p>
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
                          className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500/40 transition cursor-pointer space-y-1.5 shadow-sm"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono font-bold text-indigo-400">{startTime}</span>
                            {isGoing && <span className="text-[9px] font-bold text-emerald-400">✓ Going</span>}
                          </div>
                          <h5 className="text-xs font-bold text-white line-clamp-2 leading-tight">{ev.title}</h5>
                          <p className="text-[10px] text-slate-400 truncate">{ev.location_name}</p>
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
            <div className="py-16 text-center text-xs text-slate-400">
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
                    <div className="flex items-center gap-2 border-b border-slate-800 pb-1.5">
                      <CalendarIcon className="w-4 h-4 text-indigo-400" />
                      <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
                        {formattedDateHeader}
                      </h3>
                      <span className="text-[10px] text-slate-500 font-mono">({dateEvents.length})</span>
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
                            className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition cursor-pointer flex items-start justify-between gap-3 shadow-sm"
                          >
                            <div className="space-y-1.5 flex-1 truncate">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-mono font-bold text-indigo-400">
                                  {startTime} – {endTime}
                                </span>
                                {isGoing && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                                    ✓ Going
                                  </span>
                                )}
                              </div>
                              <h4 className="text-sm font-bold text-white truncate">{ev.title}</h4>
                              <p className="text-xs text-slate-400 truncate">
                                {ev.primary_club?.name || 'Club'} • {ev.location_name}
                              </p>
                            </div>

                            <button
                              type="button"
                              className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-semibold text-slate-300 hover:text-white shrink-0 mt-1"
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

      {/* Quick Event Preview Modal (Opens when tapping any event in Month / Week view) */}
      {previewEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-5 relative">
            <button
              type="button"
              onClick={() => setPreviewEvent(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div>
              {previewEvent.primary_club && (
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-bold text-indigo-400">
                    {previewEvent.primary_club.name}
                  </span>
                  {previewEvent.primary_club.is_verified && (
                    <span className="text-[10px] text-sky-400">✓ Verified</span>
                  )}
                </div>
              )}
              <h3 className="text-xl font-black text-white">{previewEvent.title}</h3>
            </div>

            {/* Date, Time & Venue */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Date & Time</p>
                <p className="font-bold text-white">
                  {new Date(previewEvent.start_time).toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </p>
                <p className="text-indigo-300 font-mono text-[11px]">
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

              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Venue</p>
                <p className="font-bold text-white truncate">{previewEvent.location_name}</p>
                {previewEvent.location_address && (
                  <p className="text-slate-400 text-[11px] truncate">{previewEvent.location_address}</p>
                )}
              </div>
            </div>

            {/* Perks */}
            {previewEvent.perks && previewEvent.perks.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {previewEvent.perks.map((p) => {
                  const perk = PERKS[p as keyof typeof PERKS];
                  if (!perk) return null;
                  return (
                    <span
                      key={p}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-800 text-slate-300"
                    >
                      {perk.icon} {perk.label}
                    </span>
                  );
                })}
              </div>
            )}

            {/* In-Modal RSVP Controls */}
            {user && (
              <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800 space-y-2">
                <p className="text-xs font-bold text-white">Change RSVP Status</p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateRsvp(previewEvent.id, 'going')}
                    className={`py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
                      previewEvent.user_state?.rsvp_status === 'going'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Going
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateRsvp(previewEvent.id, 'interested')}
                    className={`py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
                      previewEvent.user_state?.rsvp_status === 'interested'
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" /> Interested
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateRsvp(previewEvent.id, 'none')}
                    className="py-2 rounded-lg text-xs font-semibold bg-slate-800/60 text-slate-400 hover:text-white transition"
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-2">
              <Link
                href={`/e/${previewEvent.id}`}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-xs text-white transition flex items-center gap-1.5 shadow-sm"
              >
                <span>Full Event Page & Pass</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>

              <button
                type="button"
                onClick={() => setPreviewEvent(null)}
                className="text-xs text-slate-400 hover:text-white px-3 py-2"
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
