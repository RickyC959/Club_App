import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Modal,
  ScrollView,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatCoHostLabel } from '@clubhub/shared';
import { getAppSettings } from '../../lib/storage';
import { useAppTheme } from '../../lib/theme-context';
import { SkeletonCard } from '../../components/skeleton';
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
} from '../../lib/calendar';

export default function CalendarScreen() {
  const router = useRouter();
  const { user, managedClubs } = useAuth();
  const { scheme, accentColor } = useAppTheme();
  const primaryColor = accentColor || scheme.primary;

  // Mode: All Followed vs My Schedule
  const [mode, setMode] = useState<'my_schedule' | 'all_followed'>('all_followed');

  // Active View: agenda | week | month
  const [calendarView, setCalendarView] = useState<'agenda' | 'week' | 'month'>('agenda');

  // Selected date anchor
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Quick-Triage Bottom Sheet State
  const [triageEvent, setTriageEvent] = useState<any>(null);

  // Tablet Viewport
  const { width: windowWidth } = useWindowDimensions();
  const isTablet = windowWidth >= 768;

  const loadCalendar = async () => {
    if (!user) {
      setEvents([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.GET('/me/calendar', {
        params: { query: { mode } },
      });
      if (res.data) {
        setEvents(res.data as any[]);
      }
    } catch (err) {
      console.error('Failed loading calendar:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function initSettings() {
      try {
        const s = await getAppSettings();
        if (s.defaultView) {
          setCalendarView(s.defaultView);
        }
        if (s.defaultFilter) {
          setMode(s.defaultFilter);
        }
      } catch (err) {
        // use defaults
      }
    }
    initSettings();
  }, []);

  useEffect(() => {
    loadCalendar();
  }, [mode, user]);

  const handleUpdateRsvp = async (
    eventId: string,
    rsvp_status: 'going' | 'interested' | 'none',
    is_hidden = false
  ) => {
    try {
      await apiClient.PUT('/events/{event_id}/state', {
        params: { path: { event_id: eventId } },
        body: { rsvp_status, is_hidden },
      });
      setTriageEvent(null);
      loadCalendar();
    } catch (err) {
      console.error('RSVP update failed:', err);
    }
  };

  const isOfficer = managedClubs && managedClubs.length > 0;

  // Group events by YYYY-MM-DD
  const eventsByDate = useMemo(() => groupEventsByDate(events), [events]);

  // Week cells for the selected week
  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  // Month grid for the selected month
  const monthMatrix = useMemo(
    () => getMonthMatrix(selectedDate.getFullYear(), selectedDate.getMonth()),
    [selectedDate]
  );

  // Selected day's events
  const selectedDateKey = formatDateKey(selectedDate);
  const selectedDayEvents = eventsByDate[selectedDateKey] || [];

  // Helper navigation for Week View
  const handlePrevWeek = () => {
    const prev = new Date(selectedDate);
    prev.setDate(selectedDate.getDate() - 7);
    setSelectedDate(prev);
  };

  const handleNextWeek = () => {
    const next = new Date(selectedDate);
    next.setDate(selectedDate.getDate() + 7);
    setSelectedDate(next);
  };

  // Helper navigation for Month View
  const handlePrevMonth = () => {
    const prev = new Date(selectedDate.getFullYear(), selectedDate.getMonth() - 1, 1);
    setSelectedDate(prev);
  };

  const handleNextMonth = () => {
    const next = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 1);
    setSelectedDate(next);
  };

  const handleJumpToToday = () => {
    setSelectedDate(new Date());
  };

  const isSelectedToday = isSameDay(selectedDate, new Date());

  // Render Event Card
  const renderEventCard = (item: any) => {
    const startDate = new Date(item.start_time);
    const isConfirmed =
      item.user_state?.rsvp_status === 'going' ||
      item.user_state?.rsvp_status === 'interested';

    const coHosts = [item.primary_club, ...(item.co_hosts || [])].filter(Boolean);
    const coHostLabel = formatCoHostLabel(coHosts);

    return (
      <TouchableOpacity
        key={item.id}
        style={[
          styles.eventCard,
          {
            backgroundColor: scheme.surface,
            borderColor: isConfirmed ? primaryColor : scheme.border,
          },
        ]}
        onPress={() => router.push(`/event/${item.id}`)}
        onLongPress={() => setTriageEvent(item)}
        activeOpacity={0.8}
      >
        {/* Time Strip */}
        <View style={[styles.timeColumn, { borderRightColor: scheme.border }]}>
          <Text style={[styles.timeText, { color: primaryColor }]}>
            {startDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </Text>
          <View
            style={[
              styles.statusDot,
              item.user_state?.rsvp_status === 'going' && styles.statusDotGoing,
              item.user_state?.rsvp_status === 'interested' && styles.statusDotInterested,
            ]}
          />
        </View>

        {/* Card Content */}
        <View style={styles.cardContent}>
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.clubName, { color: scheme.textSecondary }]} numberOfLines={1}>
              {coHostLabel || item.primary_club?.name}
            </Text>
            {item.user_state?.rsvp_status && item.user_state.rsvp_status !== 'none' && (
              <View
                style={[
                  styles.rsvpBadge,
                  item.user_state.rsvp_status === 'going'
                    ? styles.rsvpBadgeGoing
                    : styles.rsvpBadgeInterested,
                ]}
              >
                <Text style={styles.rsvpBadgeText}>{item.user_state.rsvp_status}</Text>
              </View>
            )}
          </View>

          <Text style={[styles.eventTitle, { color: scheme.text }]} numberOfLines={2}>
            {item.title}
          </Text>

          <View style={styles.cardFooter}>
            <Text style={[styles.locationText, { color: scheme.textSecondary }]} numberOfLines={1}>
              📍 {item.location_name}
            </Text>
            <Text style={[styles.attendeesText, { color: primaryColor }]}>👥 {item.going_count || 0}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // Render indicator dots for a day
  const renderDotsForDate = (dateKey: string) => {
    const dayEvts = eventsByDate[dateKey];
    if (!dayEvts || dayEvts.length === 0) return null;

    const hasGoing = dayEvts.some((e) => e.user_state?.rsvp_status === 'going');
    const hasInterested = dayEvts.some((e) => e.user_state?.rsvp_status === 'interested');
    const hasOther = dayEvts.some(
      (e) => !e.user_state?.rsvp_status || e.user_state.rsvp_status === 'none'
    );

    return (
      <View style={styles.dotsRow}>
        {hasGoing && <View style={[styles.microDot, { backgroundColor: '#10B981' }]} />}
        {hasInterested && <View style={[styles.microDot, { backgroundColor: '#F59E0B' }]} />}
        {hasOther && <View style={[styles.microDot, { backgroundColor: primaryColor }]} />}
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: scheme.background }]}>
      <View style={[styles.innerWrapper, isTablet && styles.innerWrapperTablet]}>
        {/* Top Header Bar */}
        <View style={styles.header}>
        {/* Hub Switcher Pill */}
        <TouchableOpacity style={[styles.hubPill, { backgroundColor: scheme.surface, borderColor: scheme.border }]} activeOpacity={0.7}>
          <Text style={[styles.hubPillText, { color: scheme.text }]}>BU (Boston Univ) ▾</Text>
        </TouchableOpacity>

        {/* Contextual Officer + Button */}
        {isOfficer && (
          <TouchableOpacity
            style={[styles.createBtn, { backgroundColor: primaryColor }]}
            onPress={() => router.push('/create-event')}
            activeOpacity={0.7}
          >
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text style={styles.createBtnText}>Event</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Segmented Control: All Followed vs My Schedule */}
      <View style={[styles.segmentedContainer, { backgroundColor: scheme.surface, borderColor: scheme.border }]}>
        <TouchableOpacity
          style={[styles.segmentBtn, mode === 'all_followed' && [styles.segmentBtnActive, { backgroundColor: primaryColor }]]}
          onPress={() => setMode('all_followed')}
        >
          <Text style={[styles.segmentText, { color: scheme.textSecondary }, mode === 'all_followed' && styles.segmentTextActive]}>
            All Followed Clubs
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentBtn, mode === 'my_schedule' && [styles.segmentBtnActive, { backgroundColor: primaryColor }]]}
          onPress={() => setMode('my_schedule')}
        >
          <Text style={[styles.segmentText, { color: scheme.textSecondary }, mode === 'my_schedule' && styles.segmentTextActive]}>
            My Schedule
          </Text>
        </TouchableOpacity>
      </View>

      {/* 3-Way View Switcher: Agenda | Week | Month */}
      <View style={[styles.viewSwitcherBar, { backgroundColor: scheme.surface, borderColor: scheme.border }]}>
        <TouchableOpacity
          style={[styles.viewTab, calendarView === 'agenda' && [styles.viewTabActive, { backgroundColor: `${primaryColor}25` }]]}
          onPress={() => setCalendarView('agenda')}
        >
          <Ionicons
            name="list"
            size={15}
            color={calendarView === 'agenda' ? primaryColor : scheme.textSecondary}
          />
          <Text style={[styles.viewTabText, { color: scheme.textSecondary }, calendarView === 'agenda' && [styles.viewTabTextActive, { color: primaryColor }]]}>
            Agenda
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.viewTab, calendarView === 'week' && [styles.viewTabActive, { backgroundColor: `${primaryColor}25` }]]}
          onPress={() => setCalendarView('week')}
        >
          <Ionicons
            name="calendar-outline"
            size={15}
            color={calendarView === 'week' ? primaryColor : scheme.textSecondary}
          />
          <Text style={[styles.viewTabText, { color: scheme.textSecondary }, calendarView === 'week' && [styles.viewTabTextActive, { color: primaryColor }]]}>
            Week
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.viewTab, calendarView === 'month' && [styles.viewTabActive, { backgroundColor: `${primaryColor}25` }]]}
          onPress={() => setCalendarView('month')}
        >
          <Ionicons
            name="grid-outline"
            size={15}
            color={calendarView === 'month' ? primaryColor : scheme.textSecondary}
          />
          <Text style={[styles.viewTabText, { color: scheme.textSecondary }, calendarView === 'month' && [styles.viewTabTextActive, { color: primaryColor }]]}>
            Month
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <SkeletonCard count={3} />
      ) : (
        <>
          {/* VIEW 1: AGENDA (Continuous chronological list) */}
          {calendarView === 'agenda' && (
            events.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="calendar-outline" size={48} color={scheme.textMuted} />
                <Text style={[styles.emptyTitle, { color: scheme.text }]}>
                  {mode === 'my_schedule' ? 'No RSVPs Yet' : 'No Events Found'}
                </Text>
                <Text style={[styles.emptySubtitle, { color: scheme.textSecondary }]}>
                  {mode === 'my_schedule'
                    ? 'Switch to All Followed or Discover to RSVP to events.'
                    : 'Follow active clubs in the Discover tab to fill your calendar.'}
                </Text>
                <TouchableOpacity
                  style={[styles.discoverBtn, { backgroundColor: primaryColor }]}
                  onPress={() => router.push('/(tabs)/discover')}
                >
                  <Text style={styles.discoverBtnText}>Explore Discover Feed</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <FlatList
                data={events}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.agendaList}
                renderItem={({ item }) => renderEventCard(item)}
                initialNumToRender={8}
                maxToRenderPerBatch={10}
                windowSize={5}
                removeClippedSubviews={Platform.OS === 'android'}
              />
            )
          )}

          {/* VIEW 2: WEEK VIEW */}
          {calendarView === 'week' && (
            <View style={styles.viewWrapper}>
              {/* Week Navigation Header */}
              <View style={[styles.navBar, { borderBottomColor: scheme.border }]}>
                <TouchableOpacity style={[styles.navArrowBtn, { backgroundColor: scheme.surface }]} onPress={handlePrevWeek}>
                  <Ionicons name="chevron-back" size={20} color={scheme.text} />
                </TouchableOpacity>

                <View style={styles.navCenter}>
                  <Text style={[styles.navTitleText, { color: scheme.text }]}>{formatWeekRange(weekDates)}</Text>
                  {!isSelectedToday && (
                    <TouchableOpacity style={[styles.todayPill, { borderColor: primaryColor, backgroundColor: `${primaryColor}20` }]} onPress={handleJumpToToday}>
                      <Text style={[styles.todayPillText, { color: primaryColor }]}>Today</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity style={[styles.navArrowBtn, { backgroundColor: scheme.surface }]} onPress={handleNextWeek}>
                  <Ionicons name="chevron-forward" size={20} color={scheme.text} />
                </TouchableOpacity>
              </View>

              {/* 7-Day Week Strip */}
              <View style={[styles.weekStrip, { borderBottomColor: scheme.border }]}>
                {weekDates.map((day) => {
                  const isSelected = isSameDay(day.date, selectedDate);
                  return (
                    <TouchableOpacity
                      key={day.dateKey}
                      style={[
                        styles.dayItem,
                        isSelected && [styles.dayItemActive, { backgroundColor: primaryColor }],
                        day.isToday && !isSelected && [styles.dayItemToday, { borderColor: primaryColor, backgroundColor: `${primaryColor}15` }],
                      ]}
                      onPress={() => setSelectedDate(day.date)}
                    >
                      <Text
                        style={[
                          styles.dayLabel,
                          { color: scheme.textMuted },
                          isSelected && styles.dayLabelActive,
                          day.isToday && !isSelected && { color: primaryColor },
                        ]}
                      >
                        {day.dayName}
                      </Text>
                      <Text
                        style={[
                          styles.dayNumber,
                          { color: scheme.text },
                          isSelected && styles.dayNumberActive,
                          day.isToday && !isSelected && { color: primaryColor },
                        ]}
                      >
                        {day.dayNumber}
                      </Text>
                      {/* Indicator Dots */}
                      {renderDotsForDate(day.dateKey)}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Day Event List for Selected Day */}
              <ScrollView contentContainerStyle={styles.dayInspectorContent}>
                <View style={styles.inspectorHeader}>
                  <Text style={[styles.inspectorDateText, { color: scheme.text }]}>
                    {selectedDate.toLocaleDateString(undefined, {
                      weekday: 'long',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </Text>
                  <Text style={[styles.inspectorCountText, { color: scheme.textSecondary }]}>
                    {selectedDayEvents.length}{' '}
                    {selectedDayEvents.length === 1 ? 'event' : 'events'}
                  </Text>
                </View>

                {selectedDayEvents.length === 0 ? (
                  <View style={[styles.dayEmptyBox, { backgroundColor: scheme.surface, borderColor: scheme.border }]}>
                    <Ionicons name="sunny-outline" size={32} color={scheme.textMuted} />
                    <Text style={[styles.dayEmptyTitle, { color: scheme.text }]}>No events on this day</Text>
                    <Text style={[styles.dayEmptySubtitle, { color: scheme.textSecondary }]}>
                      {mode === 'my_schedule'
                        ? 'You haven’t RSVP’d to any events for this date.'
                        : 'No events scheduled by your followed clubs.'}
                    </Text>
                  </View>
                ) : (
                  selectedDayEvents.map((ev) => renderEventCard(ev))
                )}
              </ScrollView>
            </View>
          )}

          {/* VIEW 3: MONTH VIEW */}
          {calendarView === 'month' && (
            <ScrollView contentContainerStyle={styles.monthScrollContent}>
              {/* Month Navigation Header */}
              <View style={[styles.navBar, { borderBottomColor: scheme.border }]}>
                <TouchableOpacity style={[styles.navArrowBtn, { backgroundColor: scheme.surface }]} onPress={handlePrevMonth}>
                  <Ionicons name="chevron-back" size={20} color={scheme.text} />
                </TouchableOpacity>

                <View style={styles.navCenter}>
                  <Text style={[styles.navTitleText, { color: scheme.text }]}>
                    {MONTH_NAMES[selectedDate.getMonth()]} {selectedDate.getFullYear()}
                  </Text>
                  {!isSelectedToday && (
                    <TouchableOpacity style={[styles.todayPill, { borderColor: primaryColor, backgroundColor: `${primaryColor}20` }]} onPress={handleJumpToToday}>
                      <Text style={[styles.todayPillText, { color: primaryColor }]}>Today</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity style={[styles.navArrowBtn, { backgroundColor: scheme.surface }]} onPress={handleNextMonth}>
                  <Ionicons name="chevron-forward" size={20} color={scheme.text} />
                </TouchableOpacity>
              </View>

              {/* Days of Week Row */}
              <View style={[styles.monthHeaderRow, { borderBottomColor: scheme.border }]}>
                {DAYS_OF_WEEK.map((d) => (
                  <Text key={d} style={[styles.monthHeaderCell, { color: scheme.textMuted }]}>
                    {d}
                  </Text>
                ))}
              </View>

              {/* Month Grid */}
              <View style={[styles.monthGrid, { borderBottomColor: scheme.border }]}>
                {monthMatrix.map((cell) => {
                  const isSelected = isSameDay(cell.date, selectedDate);
                  return (
                    <TouchableOpacity
                      key={cell.dateKey}
                      style={[
                        styles.monthCell,
                        isSelected && [styles.monthCellSelected, { backgroundColor: primaryColor }],
                        cell.isToday && !isSelected && [styles.monthCellToday, { borderColor: primaryColor, backgroundColor: `${primaryColor}15` }],
                      ]}
                      onPress={() => setSelectedDate(cell.date)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.monthCellText,
                          { color: scheme.text },
                          !cell.isCurrentMonth && { color: scheme.textMuted },
                          cell.isToday && !isSelected && { color: primaryColor, fontWeight: '800' },
                          isSelected && styles.monthCellTextSelected,
                        ]}
                      >
                        {cell.dayNumber}
                      </Text>
                      {/* Dots */}
                      {renderDotsForDate(cell.dateKey)}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Selected Day Inspector */}
              <View style={styles.dayInspectorContainer}>
                <View style={styles.inspectorHeader}>
                  <Text style={[styles.inspectorDateText, { color: scheme.text }]}>
                    {selectedDate.toLocaleDateString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </Text>
                  <Text style={[styles.inspectorCountText, { color: scheme.textSecondary }]}>
                    {selectedDayEvents.length}{' '}
                    {selectedDayEvents.length === 1 ? 'event' : 'events'}
                  </Text>
                </View>

                {selectedDayEvents.length === 0 ? (
                  <View style={[styles.dayEmptyBox, { backgroundColor: scheme.surface, borderColor: scheme.border }]}>
                    <Text style={[styles.dayEmptyTitle, { color: scheme.text }]}>No events on this date</Text>
                    <Text style={[styles.dayEmptySubtitle, { color: scheme.textSecondary }]}>
                      {mode === 'my_schedule'
                        ? 'No saved RSVPs on this date.'
                        : 'No followed club events on this date.'}
                    </Text>
                  </View>
                ) : (
                  selectedDayEvents.map((ev) => renderEventCard(ev))
                )}
              </View>
            </ScrollView>
          )}
        </>
      )}

      {/* Quick-Triage Bottom Sheet Modal */}
      {triageEvent && (
        <Modal transparent animationType="slide" visible={!!triageEvent}>
          <TouchableOpacity
            style={[styles.modalOverlay, isTablet && styles.modalOverlayTablet]}
            activeOpacity={1}
            onPress={() => setTriageEvent(null)}
          >
            <View style={[styles.bottomSheet, { backgroundColor: scheme.surface, borderColor: scheme.border }, isTablet && styles.bottomSheetTablet]}>
              <View style={[styles.sheetHandle, { backgroundColor: scheme.border }]} />
              <Text style={[styles.sheetTitle, { color: scheme.text }]} numberOfLines={1}>
                {triageEvent.title}
              </Text>
              <Text style={[styles.sheetSubtitle, { color: scheme.textSecondary }]}>
                {triageEvent.primary_club?.name} • Quick Calendar Triage
              </Text>

              <View style={styles.sheetActions}>
                <TouchableOpacity
                  style={[styles.triageBtn, styles.triageBtnGoing]}
                  onPress={() => handleUpdateRsvp(triageEvent.id, 'going')}
                >
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.triageBtnText}>Going</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.triageBtn, { backgroundColor: primaryColor }]}
                  onPress={() => handleUpdateRsvp(triageEvent.id, 'interested')}
                >
                  <Ionicons name="star" size={18} color="#FFFFFF" />
                  <Text style={styles.triageBtnText}>Interested</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.triageBtn, { backgroundColor: scheme.border }]}
                  onPress={() => handleUpdateRsvp(triageEvent.id, 'none', true)}
                >
                  <Ionicons name="eye-off" size={18} color={scheme.textSecondary} />
                  <Text style={[styles.triageBtnTextHide, { color: scheme.textSecondary }]}>Hide from Calendar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </Modal>
      )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hubPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  hubPillText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  createBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  segmentedContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 3,
    marginBottom: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#4F46E5',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  segmentTextActive: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  viewSwitcherBar: {
    flexDirection: 'row',
    marginHorizontal: 16,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 2,
    marginBottom: 10,
  },
  viewTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 8,
    gap: 5,
  },
  viewTabActive: {
    backgroundColor: '#312E81',
  },
  viewTabText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94A3B8',
  },
  viewTabTextActive: {
    color: '#F8FAFC',
    fontWeight: '700',
  },
  viewWrapper: {
    flex: 1,
  },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  navArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  navCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navTitleText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  todayPill: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#6366F1',
  },
  todayPillText: {
    color: '#818CF8',
    fontSize: 10,
    fontWeight: '700',
  },
  weekStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  dayItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    marginHorizontal: 2,
    borderRadius: 12,
    minHeight: 58,
  },
  dayItemActive: {
    backgroundColor: '#4F46E5',
  },
  dayItemToday: {
    borderWidth: 1,
    borderColor: '#818CF8',
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
  },
  dayLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  dayLabelActive: {
    color: '#E0E7FF',
  },
  dayLabelToday: {
    color: '#818CF8',
  },
  dayNumber: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#CBD5E1',
    marginTop: 2,
  },
  dayNumberActive: {
    color: '#FFFFFF',
  },
  dayNumberToday: {
    color: '#818CF8',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 3,
    marginTop: 4,
    height: 6,
    alignItems: 'center',
  },
  microDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  dayInspectorContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  inspectorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  inspectorDateText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  inspectorCountText: {
    fontSize: 12,
    color: '#94A3B8',
  },
  dayEmptyBox: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
    marginTop: 8,
  },
  dayEmptyTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F8FAFC',
    marginTop: 8,
  },
  dayEmptySubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },
  monthScrollContent: {
    paddingBottom: 40,
  },
  monthHeaderRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  monthHeaderCell: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  monthCell: {
    width: '14.28%', // 100% / 7
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    paddingVertical: 2,
  },
  monthCellSelected: {
    backgroundColor: '#4F46E5',
  },
  monthCellToday: {
    borderWidth: 1,
    borderColor: '#818CF8',
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
  },
  monthCellText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#E2E8F0',
  },
  monthCellTextMuted: {
    color: '#475569',
  },
  monthCellTextToday: {
    color: '#818CF8',
    fontWeight: '800',
  },
  monthCellTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  dayInspectorContainer: {
    padding: 16,
    gap: 12,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  discoverBtn: {
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: '#4F46E5',
    borderRadius: 12,
  },
  discoverBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  agendaList: {
    padding: 16,
    gap: 12,
  },
  eventCard: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
  },
  eventCardSolid: {
    backgroundColor: '#1E293B',
    borderColor: '#4338CA',
  },
  eventCardMuted: {
    backgroundColor: 'rgba(30, 41, 59, 0.4)',
    borderColor: '#334155',
  },
  timeColumn: {
    width: 60,
    alignItems: 'center',
    paddingRight: 10,
    borderRightWidth: 1,
    borderRightColor: '#334155',
    justifyContent: 'space-between',
  },
  timeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#818CF8',
    textAlign: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#475569',
  },
  statusDotGoing: {
    backgroundColor: '#10B981',
  },
  statusDotInterested: {
    backgroundColor: '#F59E0B',
  },
  cardContent: {
    flex: 1,
    paddingLeft: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  clubName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94A3B8',
    flex: 1,
  },
  rsvpBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rsvpBadgeGoing: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  rsvpBadgeInterested: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  rsvpBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#34D399',
    textTransform: 'uppercase',
  },
  eventTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginTop: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  locationText: {
    fontSize: 11,
    color: '#64748B',
    flex: 1,
  },
  attendeesText: {
    fontSize: 11,
    color: '#818CF8',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: '#1E293B',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#475569',
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  sheetSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
    marginBottom: 20,
  },
  sheetActions: {
    gap: 10,
  },
  triageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  triageBtnGoing: {
    backgroundColor: '#10B981',
  },
  triageBtnInterested: {
    backgroundColor: '#4F46E5',
  },
  triageBtnHide: {
    backgroundColor: '#334155',
  },
  triageBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  triageBtnTextHide: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '600',
  },
  innerWrapper: {
    flex: 1,
    width: '100%',
  },
  innerWrapperTablet: {
    maxWidth: 840,
    alignSelf: 'center',
  },
  modalOverlayTablet: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  bottomSheetTablet: {
    maxWidth: 520,
    width: '100%',
    borderRadius: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
});
