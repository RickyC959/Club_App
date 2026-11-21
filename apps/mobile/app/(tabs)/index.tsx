import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Modal,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatCoHostLabel } from '@clubhub/shared';

export default function CalendarScreen() {
  const router = useRouter();
  const { user, managedClubs } = useAuth();

  const [mode, setMode] = useState<'my_schedule' | 'all_followed'>('all_followed');
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);

  // Quick-Triage Bottom Sheet State
  const [triageEvent, setTriageEvent] = useState<any>(null);

  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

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
    loadCalendar();
  }, [mode, user]);

  const handleUpdateRsvp = async (eventId: string, rsvp_status: 'going' | 'interested' | 'none', is_hidden = false) => {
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

  return (
    <View style={styles.container}>
      {/* Top Header Bar */}
      <View style={styles.header}>
        {/* Hub Switcher Pill */}
        <TouchableOpacity style={styles.hubPill} activeOpacity={0.7}>
          <Text style={styles.hubPillText}>BU (Boston Univ) ▾</Text>
        </TouchableOpacity>

        {/* Contextual Officer + Button */}
        {isOfficer && (
          <TouchableOpacity
            style={styles.createBtn}
            onPress={() => router.push('/create-event')}
            activeOpacity={0.7}
          >
            <Ionicons name="add" size={20} color="#FFFFFF" />
            <Text style={styles.createBtnText}>Event</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Segmented Control: My Schedule vs All Followed */}
      <View style={styles.segmentedContainer}>
        <TouchableOpacity
          style={[styles.segmentBtn, mode === 'all_followed' && styles.segmentBtnActive]}
          onPress={() => setMode('all_followed')}
        >
          <Text style={[styles.segmentText, mode === 'all_followed' && styles.segmentTextActive]}>
            All Followed Clubs
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentBtn, mode === 'my_schedule' && styles.segmentBtnActive]}
          onPress={() => setMode('my_schedule')}
        >
          <Text style={[styles.segmentText, mode === 'my_schedule' && styles.segmentTextActive]}>
            My Schedule
          </Text>
        </TouchableOpacity>
      </View>

      {/* Horizontal Mon–Sun Strip */}
      <View style={styles.weekStrip}>
        {daysOfWeek.map((day, idx) => (
          <TouchableOpacity
            key={day}
            style={[styles.dayItem, selectedDayIndex === idx && styles.dayItemActive]}
            onPress={() => setSelectedDayIndex(idx)}
          >
            <Text style={[styles.dayLabel, selectedDayIndex === idx && styles.dayLabelActive]}>
              {day}
            </Text>
            <Text style={[styles.dayNumber, selectedDayIndex === idx && styles.dayNumberActive]}>
              {17 + idx}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Chronological Agenda List */}
      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#6366F1" />
        </View>
      ) : events.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="calendar-outline" size={48} color="#475569" />
          <Text style={styles.emptyTitle}>
            {mode === 'my_schedule' ? 'No RSVPs Yet' : 'No Events This Week'}
          </Text>
          <Text style={styles.emptySubtitle}>
            {mode === 'my_schedule'
              ? 'Switch to All Followed or Discover to RSVP to events.'
              : 'Follow active clubs in the Discover tab to fill your calendar.'}
          </Text>
          <TouchableOpacity
            style={styles.discoverBtn}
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
          renderItem={({ item }) => {
            const startDate = new Date(item.start_time);
            const isConfirmed =
              item.user_state?.rsvp_status === 'going' ||
              item.user_state?.rsvp_status === 'interested';

            const coHosts = [item.primary_club, ...(item.co_hosts || [])].filter(Boolean);
            const coHostLabel = formatCoHostLabel(coHosts);

            return (
              <TouchableOpacity
                style={[styles.eventCard, isConfirmed ? styles.eventCardSolid : styles.eventCardMuted]}
                onPress={() => router.push(`/event/${item.id}`)}
                onLongPress={() => setTriageEvent(item)}
                activeOpacity={0.8}
              >
                {/* Time Strip */}
                <View style={styles.timeColumn}>
                  <Text style={styles.timeText}>
                    {startDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                  </Text>
                  <View style={[styles.statusDot, isConfirmed && styles.statusDotActive]} />
                </View>

                {/* Card Content */}
                <View style={styles.cardContent}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={styles.clubName} numberOfLines={1}>
                      {coHostLabel || item.primary_club?.name}
                    </Text>
                    {item.user_state?.rsvp_status && item.user_state.rsvp_status !== 'none' && (
                      <View style={styles.rsvpBadge}>
                        <Text style={styles.rsvpBadgeText}>{item.user_state.rsvp_status}</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.eventTitle} numberOfLines={2}>
                    {item.title}
                  </Text>

                  <View style={styles.cardFooter}>
                    <Text style={styles.locationText} numberOfLines={1}>
                      📍 {item.location_name}
                    </Text>
                    <Text style={styles.attendeesText}>
                      👥 {item.going_count || 0}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Quick-Triage Bottom Sheet Modal */}
      {triageEvent && (
        <Modal transparent animationType="slide" visible={!!triageEvent}>
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setTriageEvent(null)}
          >
            <View style={styles.bottomSheet}>
              <View style={styles.sheetHandle} />
              <Text style={styles.sheetTitle} numberOfLines={1}>
                {triageEvent.title}
              </Text>
              <Text style={styles.sheetSubtitle}>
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
                  style={[styles.triageBtn, styles.triageBtnInterested]}
                  onPress={() => handleUpdateRsvp(triageEvent.id, 'interested')}
                >
                  <Ionicons name="star" size={18} color="#FFFFFF" />
                  <Text style={styles.triageBtnText}>Interested</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.triageBtn, styles.triageBtnHide]}
                  onPress={() => handleUpdateRsvp(triageEvent.id, 'none', true)}
                >
                  <Ionicons name="eye-off" size={18} color="#94A3B8" />
                  <Text style={styles.triageBtnTextHide}>Hide from Calendar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </Modal>
      )}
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
    paddingVertical: 12,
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
    marginBottom: 12,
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
  weekStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  dayItem: {
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  dayItemActive: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#4F46E5',
  },
  dayLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  dayLabelActive: {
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
  statusDotActive: {
    backgroundColor: '#10B981',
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
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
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
});
