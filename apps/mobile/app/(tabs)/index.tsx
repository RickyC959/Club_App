import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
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
  const { tokens } = useAppTheme();

  const [mode, setMode] = useState<'my_schedule' | 'all_followed'>('all_followed');
  const [calendarView, setCalendarView] = useState<'agenda' | 'week' | 'month'>('agenda');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [triageEvent, setTriageEvent] = useState<any>(null);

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
        if (s.defaultView) setCalendarView(s.defaultView);
        if (s.defaultFilter) setMode(s.defaultFilter);
      } catch {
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
  const eventsByDate = useMemo(() => groupEventsByDate(events), [events]);
  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const monthMatrix = useMemo(
    () => getMonthMatrix(selectedDate.getFullYear(), selectedDate.getMonth()),
    [selectedDate]
  );

  const selectedDateKey = formatDateKey(selectedDate);
  const selectedDayEvents = eventsByDate[selectedDateKey] || [];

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

  const handlePrevMonth = () => {
    setSelectedDate(new Date(selectedDate.getFullYear(), selectedDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setSelectedDate(new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 1));
  };

  const handleJumpToToday = () => {
    setSelectedDate(new Date());
  };

  const isSelectedToday = isSameDay(selectedDate, new Date());

  const renderEventCard = (item: any) => {
    const startDate = new Date(item.start_time);
    const rsvp = item.user_state?.rsvp_status;
    const isConfirmed = rsvp === 'going' || rsvp === 'interested';

    const coHosts = [item.primary_club, ...(item.co_hosts || [])].filter(Boolean);
    const coHostLabel = formatCoHostLabel(coHosts);

    const dotColor =
      rsvp === 'going'
        ? tokens.statusSuccess
        : rsvp === 'interested'
        ? tokens.statusWarning
        : tokens.textMuted;

    return (
      <TouchableOpacity
        key={item.id}
        style={[
          styles.eventCard,
          {
            backgroundColor: tokens.bgSurface,
            borderColor: isConfirmed ? tokens.accentPrimary : tokens.borderHairline,
          },
        ]}
        onPress={() => router.push(`/event/${item.id}`)}
        onLongPress={() => setTriageEvent(item)}
        activeOpacity={0.8}
      >
        <View style={[styles.timeColumn, { borderRightColor: tokens.borderHairline }]}>
          <Text style={[styles.timeText, { color: tokens.accentPrimary }]}>
            {startDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </Text>
          <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
        </View>

        <View style={styles.cardContent}>
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.clubName, { color: tokens.textSecondary }]} numberOfLines={1}>
              {coHostLabel || item.primary_club?.name}
            </Text>
            {rsvp && rsvp !== 'none' && (
              <View
                style={[
                  styles.rsvpBadge,
                  {
                    backgroundColor:
                      rsvp === 'going' ? tokens.statusSuccessTint : tokens.statusWarningTint,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.rsvpBadgeText,
                    { color: rsvp === 'going' ? tokens.statusSuccess : tokens.statusWarning },
                  ]}
                >
                  {rsvp}
                </Text>
              </View>
            )}
          </View>

          <Text style={[styles.eventTitle, { color: tokens.textPrimary }]} numberOfLines={2}>
            {item.title}
          </Text>

          <View style={styles.cardFooter}>
            <View style={styles.metaInline}>
              <Ionicons name="location-outline" size={12} color={tokens.textMuted} />
              <Text style={[styles.locationText, { color: tokens.textSecondary }]} numberOfLines={1}>
                {item.location_name}
              </Text>
            </View>
            <View style={styles.metaInline}>
              <Ionicons name="people-outline" size={12} color={tokens.textSecondary} />
              <Text style={[styles.attendeesText, { color: tokens.textSecondary }]}>
                {item.going_count || 0}
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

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
        {hasGoing && <View style={[styles.microDot, { backgroundColor: tokens.statusSuccess }]} />}
        {hasInterested && <View style={[styles.microDot, { backgroundColor: tokens.statusWarning }]} />}
        {hasOther && <View style={[styles.microDot, { backgroundColor: tokens.accentPrimary }]} />}
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: tokens.bgApp }]}>
      <View style={[styles.innerWrapper, isTablet && styles.innerWrapperTablet]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={[styles.hubPill, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
            activeOpacity={0.7}
            onPress={() => router.push('/(tabs)/profile')}
          >
            <Text style={[styles.hubPillText, { color: tokens.textPrimary }]}>BU (Boston Univ)</Text>
            <Ionicons name="chevron-down" size={14} color={tokens.textSecondary} />
          </TouchableOpacity>

          {isOfficer && (
            <TouchableOpacity
              style={[styles.createBtn, { backgroundColor: tokens.accentPrimary }]}
              onPress={() => router.push('/create-event')}
              activeOpacity={0.7}
            >
              <Ionicons name="add" size={17} color={tokens.accentOnPrimary} />
              <Text style={[styles.createBtnText, { color: tokens.accentOnPrimary }]}>Event</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={[styles.segmentedContainer, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}>
          <TouchableOpacity
            style={[styles.segmentBtn, mode === 'all_followed' && { backgroundColor: tokens.accentPrimary }]}
            onPress={() => setMode('all_followed')}
          >
            <Text
              style={[
                styles.segmentText,
                { color: mode === 'all_followed' ? tokens.accentOnPrimary : tokens.textSecondary },
                mode === 'all_followed' && styles.segmentTextActive,
              ]}
            >
              All Followed Clubs
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.segmentBtn, mode === 'my_schedule' && { backgroundColor: tokens.accentPrimary }]}
            onPress={() => setMode('my_schedule')}
          >
            <Text
              style={[
                styles.segmentText,
                { color: mode === 'my_schedule' ? tokens.accentOnPrimary : tokens.textSecondary },
                mode === 'my_schedule' && styles.segmentTextActive,
              ]}
            >
              My Schedule
            </Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.viewSwitcherBar, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
          <TouchableOpacity
            style={[styles.viewTab, calendarView === 'agenda' && { backgroundColor: tokens.accentSoftTint }]}
            onPress={() => setCalendarView('agenda')}
          >
            <Ionicons
              name="list-outline"
              size={15}
              color={calendarView === 'agenda' ? tokens.accentPrimary : tokens.textSecondary}
            />
            <Text
              style={[
                styles.viewTabText,
                { color: calendarView === 'agenda' ? tokens.accentPrimary : tokens.textSecondary },
                calendarView === 'agenda' && styles.viewTabTextActive,
              ]}
            >
              Agenda
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.viewTab, calendarView === 'week' && { backgroundColor: tokens.accentSoftTint }]}
            onPress={() => setCalendarView('week')}
          >
            <Ionicons
              name="calendar-outline"
              size={15}
              color={calendarView === 'week' ? tokens.accentPrimary : tokens.textSecondary}
            />
            <Text
              style={[
                styles.viewTabText,
                { color: calendarView === 'week' ? tokens.accentPrimary : tokens.textSecondary },
                calendarView === 'week' && styles.viewTabTextActive,
              ]}
            >
              Week
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.viewTab, calendarView === 'month' && { backgroundColor: tokens.accentSoftTint }]}
            onPress={() => setCalendarView('month')}
          >
            <Ionicons
              name="grid-outline"
              size={15}
              color={calendarView === 'month' ? tokens.accentPrimary : tokens.textSecondary}
            />
            <Text
              style={[
                styles.viewTabText,
                { color: calendarView === 'month' ? tokens.accentPrimary : tokens.textSecondary },
                calendarView === 'month' && styles.viewTabTextActive,
              ]}
            >
              Month
            </Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <SkeletonCard count={3} />
        ) : (
          <>
            {calendarView === 'agenda' && (
              events.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Ionicons name="calendar-outline" size={44} color={tokens.textMuted} />
                  <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>
                    {mode === 'my_schedule' ? 'No RSVPs Yet' : 'No Events Found'}
                  </Text>
                  <Text style={[styles.emptySubtitle, { color: tokens.textSecondary }]}>
                    {mode === 'my_schedule'
                      ? 'Switch to All Followed or Discover to RSVP to events.'
                      : 'Follow active clubs in the Discover tab to fill your calendar.'}
                  </Text>
                  <TouchableOpacity
                    style={[styles.discoverBtn, { backgroundColor: tokens.accentPrimary }]}
                    onPress={() => router.push('/(tabs)/discover')}
                  >
                    <Text style={[styles.discoverBtnText, { color: tokens.accentOnPrimary }]}>Explore Discover Feed</Text>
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

            {calendarView === 'week' && (
              <View style={styles.viewWrapper}>
                <View style={[styles.navBar, { borderBottomColor: tokens.borderHairline }]}>
                  <TouchableOpacity
                    style={[styles.navArrowBtn, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
                    onPress={handlePrevWeek}
                  >
                    <Ionicons name="chevron-back" size={18} color={tokens.textPrimary} />
                  </TouchableOpacity>

                  <View style={styles.navCenter}>
                    <Text style={[styles.navTitleText, { color: tokens.textPrimary }]}>{formatWeekRange(weekDates)}</Text>
                    {!isSelectedToday && (
                      <TouchableOpacity
                        style={[styles.todayPill, { borderColor: tokens.accentPrimary, backgroundColor: tokens.accentSoftTint }]}
                        onPress={handleJumpToToday}
                      >
                        <Text style={[styles.todayPillText, { color: tokens.accentPrimary }]}>Today</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <TouchableOpacity
                    style={[styles.navArrowBtn, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
                    onPress={handleNextWeek}
                  >
                    <Ionicons name="chevron-forward" size={18} color={tokens.textPrimary} />
                  </TouchableOpacity>
                </View>

                <View style={[styles.weekStrip, { borderBottomColor: tokens.borderHairline }]}>
                  {weekDates.map((day) => {
                    const isSelected = isSameDay(day.date, selectedDate);
                    return (
                      <TouchableOpacity
                        key={day.dateKey}
                        style={[
                          styles.dayItem,
                          isSelected && { backgroundColor: tokens.accentPrimary },
                          day.isToday && !isSelected && {
                            borderWidth: 1,
                            borderColor: tokens.accentPrimary,
                            backgroundColor: tokens.accentSoftTint,
                          },
                        ]}
                        onPress={() => setSelectedDate(day.date)}
                      >
                        <Text
                          style={[
                            styles.dayLabel,
                            { color: isSelected ? tokens.accentOnPrimary : day.isToday ? tokens.accentPrimary : tokens.textSecondary },
                          ]}
                        >
                          {day.dayName}
                        </Text>
                        <Text
                          style={[
                            styles.dayNumber,
                            { color: isSelected ? tokens.accentOnPrimary : day.isToday ? tokens.accentPrimary : tokens.textPrimary },
                          ]}
                        >
                          {day.dayNumber}
                        </Text>
                        {renderDotsForDate(day.dateKey)}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <ScrollView contentContainerStyle={styles.dayInspectorContent}>
                  <View style={styles.inspectorHeader}>
                    <Text style={[styles.inspectorDateText, { color: tokens.textPrimary }]}>
                      {selectedDate.toLocaleDateString(undefined, {
                        weekday: 'long',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </Text>
                    <Text style={[styles.inspectorCountText, { color: tokens.textSecondary }]}>
                      {selectedDayEvents.length} {selectedDayEvents.length === 1 ? 'event' : 'events'}
                    </Text>
                  </View>

                  {selectedDayEvents.length === 0 ? (
                    <View style={[styles.dayEmptyBox, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
                      <Ionicons name="sunny-outline" size={32} color={tokens.textMuted} />
                      <Text style={[styles.dayEmptyTitle, { color: tokens.textPrimary }]}>No events on this day</Text>
                      <Text style={[styles.dayEmptySubtitle, { color: tokens.textSecondary }]}>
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

            {calendarView === 'month' && (
              <ScrollView contentContainerStyle={styles.monthScrollContent}>
                <View style={[styles.navBar, { borderBottomColor: tokens.borderHairline }]}>
                  <TouchableOpacity
                    style={[styles.navArrowBtn, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
                    onPress={handlePrevMonth}
                  >
                    <Ionicons name="chevron-back" size={18} color={tokens.textPrimary} />
                  </TouchableOpacity>

                  <View style={styles.navCenter}>
                    <Text style={[styles.navTitleText, { color: tokens.textPrimary }]}>
                      {MONTH_NAMES[selectedDate.getMonth()]} {selectedDate.getFullYear()}
                    </Text>
                    {!isSelectedToday && (
                      <TouchableOpacity
                        style={[styles.todayPill, { borderColor: tokens.accentPrimary, backgroundColor: tokens.accentSoftTint }]}
                        onPress={handleJumpToToday}
                      >
                        <Text style={[styles.todayPillText, { color: tokens.accentPrimary }]}>Today</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <TouchableOpacity
                    style={[styles.navArrowBtn, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
                    onPress={handleNextMonth}
                  >
                    <Ionicons name="chevron-forward" size={18} color={tokens.textPrimary} />
                  </TouchableOpacity>
                </View>

                <View style={[styles.monthHeaderRow, { borderBottomColor: tokens.borderHairline }]}>
                  {DAYS_OF_WEEK.map((d) => (
                    <Text key={d} style={[styles.monthHeaderCell, { color: tokens.textSecondary }]}>
                      {d}
                    </Text>
                  ))}
                </View>

                <View style={[styles.monthGrid, { borderBottomColor: tokens.borderHairline }]}>
                  {monthMatrix.map((cell) => {
                    const isSelected = isSameDay(cell.date, selectedDate);
                    return (
                      <TouchableOpacity
                        key={cell.dateKey}
                        style={[
                          styles.monthCell,
                          isSelected && { backgroundColor: tokens.accentPrimary },
                          cell.isToday && !isSelected && {
                            borderWidth: 1,
                            borderColor: tokens.accentPrimary,
                            backgroundColor: tokens.accentSoftTint,
                          },
                        ]}
                        onPress={() => setSelectedDate(cell.date)}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.monthCellText,
                            {
                              color: isSelected
                                ? tokens.accentOnPrimary
                                : cell.isToday
                                ? tokens.accentPrimary
                                : cell.isCurrentMonth
                                ? tokens.textPrimary
                                : tokens.textMuted,
                            },
                            (cell.isToday || isSelected) && { fontWeight: '700' },
                          ]}
                        >
                          {cell.dayNumber}
                        </Text>
                        {renderDotsForDate(cell.dateKey)}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.dayInspectorContainer}>
                  <View style={styles.inspectorHeader}>
                    <Text style={[styles.inspectorDateText, { color: tokens.textPrimary }]}>
                      {selectedDate.toLocaleDateString(undefined, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </Text>
                    <Text style={[styles.inspectorCountText, { color: tokens.textSecondary }]}>
                      {selectedDayEvents.length} {selectedDayEvents.length === 1 ? 'event' : 'events'}
                    </Text>
                  </View>

                  {selectedDayEvents.length === 0 ? (
                    <View style={[styles.dayEmptyBox, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
                      <Text style={[styles.dayEmptyTitle, { color: tokens.textPrimary }]}>No events on this date</Text>
                      <Text style={[styles.dayEmptySubtitle, { color: tokens.textSecondary }]}>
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

        {triageEvent && (
          <Modal transparent animationType="slide" visible={!!triageEvent}>
            <TouchableOpacity
              style={[styles.modalOverlay, isTablet && styles.modalOverlayTablet]}
              activeOpacity={1}
              onPress={() => setTriageEvent(null)}
            >
              <View
                style={[
                  styles.bottomSheet,
                  { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline },
                  isTablet && styles.bottomSheetTablet,
                ]}
              >
                <View style={[styles.sheetHandle, { backgroundColor: tokens.borderHairline }]} />
                <Text style={[styles.sheetTitle, { color: tokens.textPrimary }]} numberOfLines={1}>
                  {triageEvent.title}
                </Text>
                <Text style={[styles.sheetSubtitle, { color: tokens.textSecondary }]}>
                  {triageEvent.primary_club?.name} • Quick Calendar Triage
                </Text>

                <View style={styles.sheetActions}>
                  <TouchableOpacity
                    style={[styles.triageBtn, { backgroundColor: tokens.statusSuccess }]}
                    onPress={() => handleUpdateRsvp(triageEvent.id, 'going')}
                  >
                    <Ionicons name="checkmark-circle-outline" size={18} color={tokens.accentOnPrimary} />
                    <Text style={[styles.triageBtnText, { color: tokens.accentOnPrimary }]}>Going</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.triageBtn, { backgroundColor: tokens.accentPrimary }]}
                    onPress={() => handleUpdateRsvp(triageEvent.id, 'interested')}
                  >
                    <Ionicons name="star-outline" size={18} color={tokens.accentOnPrimary} />
                    <Text style={[styles.triageBtnText, { color: tokens.accentOnPrimary }]}>Interested</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.triageBtn, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline, borderWidth: 1 }]}
                    onPress={() => handleUpdateRsvp(triageEvent.id, 'none', true)}
                  >
                    <Ionicons name="eye-off-outline" size={18} color={tokens.textSecondary} />
                    <Text style={[styles.triageBtnTextHide, { color: tokens.textSecondary }]}>Hide from Calendar</Text>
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
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hubPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9999,
    borderWidth: 1,
  },
  hubPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  createBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  segmentedContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    padding: 3,
    marginBottom: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '500',
  },
  segmentTextActive: {
    fontWeight: '600',
  },
  viewSwitcherBar: {
    flexDirection: 'row',
    marginHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    padding: 2,
    marginBottom: 10,
  },
  viewTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 6,
    gap: 5,
  },
  viewTabText: {
    fontSize: 11,
    fontWeight: '500',
  },
  viewTabTextActive: {
    fontWeight: '600',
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
  },
  navArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 9999,
    borderWidth: 1,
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
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  todayPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
    borderWidth: 1,
  },
  todayPillText: {
    fontSize: 10,
    fontWeight: '600',
  },
  weekStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  dayItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    marginHorizontal: 2,
    borderRadius: 8,
    minHeight: 58,
  },
  dayLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  dayNumber: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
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
    borderRadius: 9999,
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
    fontWeight: '600',
  },
  inspectorCountText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  dayEmptyBox: {
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    marginTop: 8,
  },
  dayEmptyTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
  },
  dayEmptySubtitle: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  monthScrollContent: {
    paddingBottom: 40,
  },
  monthHeaderRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  monthHeaderCell: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderBottomWidth: 1,
  },
  monthCell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingVertical: 2,
  },
  monthCellText: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  dayInspectorContainer: {
    padding: 16,
    gap: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 19,
  },
  discoverBtn: {
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  discoverBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  agendaList: {
    padding: 16,
    gap: 12,
  },
  eventCard: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
  },
  timeColumn: {
    width: 60,
    alignItems: 'center',
    paddingRight: 10,
    borderRightWidth: 1,
    justifyContent: 'space-between',
  },
  timeText: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 9999,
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
    fontWeight: '500',
    flex: 1,
  },
  rsvpBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  rsvpBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  eventTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    marginTop: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  metaInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  locationText: {
    fontSize: 11,
    flexShrink: 1,
  },
  attendeesText: {
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderWidth: 1,
    padding: 24,
    paddingBottom: 40,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 9999,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  sheetSubtitle: {
    fontSize: 12,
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
    paddingVertical: 13,
    borderRadius: 8,
  },
  triageBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  triageBtnTextHide: {
    fontSize: 14,
    fontWeight: '500',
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
    borderRadius: 12,
  },
});
