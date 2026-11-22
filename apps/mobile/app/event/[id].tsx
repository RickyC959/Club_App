import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  Share,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatCoHostLabel } from '@clubhub/shared';
import { useAppTheme } from '../../lib/theme-context';

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { scheme, accentColor } = useAppTheme();
  const primaryColor = accentColor || scheme.primary;

  const [event, setEvent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [flyerZoomed, setFlyerZoomed] = useState(false);

  // Announcement Modal State
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [announcementMsg, setAnnouncementMsg] = useState('');
  const [sendingAnnouncement, setSendingAnnouncement] = useState(false);

  const loadEvent = async () => {
    if (!id) return;
    try {
      const res = await apiClient.GET('/events/{event_id}', {
        params: { path: { event_id: id } },
      });
      if (res.data) {
        setEvent(res.data);
      }
    } catch (err) {
      console.error('Failed loading event:', err);
      Alert.alert('Error', 'Could not load event details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvent();
  }, [id]);

  const handleUpdateRsvp = async (newStatus: 'going' | 'interested' | 'none') => {
    if (!event) return;
    const currentStatus = event.user_state?.rsvp_status || 'none';
    if (currentStatus === newStatus) return;

    // Optimistic calculation
    let newGoing = event.going_count;
    let newInterested = event.interested_count;

    if (currentStatus === 'going') newGoing = Math.max(0, newGoing - 1);
    if (currentStatus === 'interested') newInterested = Math.max(0, newInterested - 1);

    if (newStatus === 'going') newGoing += 1;
    if (newStatus === 'interested') newInterested += 1;

    setEvent((prev: any) => ({
      ...prev,
      going_count: newGoing,
      interested_count: newInterested,
      user_state: {
        ...(prev?.user_state || {}),
        rsvp_status: newStatus,
      },
    }));

    try {
      await apiClient.PUT('/events/{event_id}/state', {
        params: { path: { event_id: id } },
        body: { rsvp_status: newStatus, is_hidden: false },
      });
      await loadEvent();
    } catch (err) {
      console.error('Failed updating RSVP:', err);
      Alert.alert('RSVP Failed', 'Could not update your RSVP status.');
      loadEvent();
    }
  };

  const handleSendAnnouncement = async () => {
    if (!announcementMsg.trim()) return;
    setSendingAnnouncement(true);
    try {
      await apiClient.POST('/events/{event_id}/announcements', {
        params: { path: { event_id: id } },
        body: { message: announcementMsg.trim() },
      });
      setShowAnnouncementModal(false);
      setAnnouncementMsg('');
      Alert.alert(
        'Announcement Sent!',
        'Push notification delivered to all Going & Interested attendees.'
      );
    } catch (err) {
      console.error('Failed sending announcement:', err);
      Alert.alert('Error', 'Could not send announcement.');
    } finally {
      setSendingAnnouncement(false);
    }
  };

  const handleShare = async () => {
    if (!event) return;
    try {
      await Share.share({
        message: `Check out ${event.title} on ClubHub!\nhttps://clubhub.app/e/${event.id}`,
      });
    } catch (err) {
      console.error('Share error:', err);
    }
  };

  const openInMaps = () => {
    if (!event) return;
    const query = encodeURIComponent(`${event.location_name} ${event.location_address || ''}`);
    Linking.openURL(`https://maps.apple.com/?q=${query}`).catch(() => {
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`);
    });
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#818CF8" />
      </View>
    );
  }

  if (!event) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Event not found.</Text>
      </View>
    );
  }

  const startDate = new Date(event.start_time);
  const endDate = new Date(event.end_time);

  const formattedDate = startDate.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const formattedStartTime = startDate.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  const formattedEndTime = endDate.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  const isOfficer = event.can_user_edit || !!event.user_host_role;
  const currentRsvp = event.user_state?.rsvp_status || 'none';
  const isWaitlisted = currentRsvp === 'waitlisted';

  // Capacity calculation
  const hasCapacity = typeof event.max_capacity === 'number' && event.max_capacity > 0;
  const capacityPercent = hasCapacity
    ? Math.min(100, Math.round((event.going_count / event.max_capacity) * 100))
    : 0;
  const isFull = hasCapacity && event.going_count >= event.max_capacity;

  return (
    <View style={[styles.container, { backgroundColor: scheme.background }]}>
      {/* STICKY OFFICER BAR (If user is host officer) */}
      {isOfficer && (
        <View style={[styles.officerBar, { backgroundColor: scheme.surface, borderBottomColor: scheme.border }]}>
          <View style={styles.officerMetrics}>
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: scheme.text }]}>{event.going_count}</Text>
              <Text style={[styles.metricLbl, { color: scheme.textSecondary }]}>Going</Text>
            </View>
            <View style={[styles.metricDivider, { backgroundColor: scheme.border }]} />
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: scheme.text }]}>{event.interested_count}</Text>
              <Text style={[styles.metricLbl, { color: scheme.textSecondary }]}>Interested</Text>
            </View>
            <View style={[styles.metricDivider, { backgroundColor: scheme.border }]} />
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: scheme.text }]}>{event.checked_in_count || 0}</Text>
              <Text style={[styles.metricLbl, { color: scheme.textSecondary }]}>Checked-In</Text>
            </View>
          </View>

          <View style={styles.officerActions}>
            <TouchableOpacity
              style={[styles.officerBtn, { backgroundColor: primaryColor }]}
              onPress={() => setShowAnnouncementModal(true)}
            >
              <Ionicons name="megaphone-outline" size={15} color="#FFFFFF" />
              <Text style={styles.officerBtnText}>Send Update</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.officerBtnSecondary, { borderColor: scheme.border, backgroundColor: scheme.background }]}
              onPress={() => router.push('/qr-scanner')}
            >
              <Ionicons name="scan" size={15} color={primaryColor} />
              <Text style={[styles.officerBtnSecondaryText, { color: primaryColor }]}>Scan Door QR</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Flyer Image with Zoom on Tap */}
        {event.flyer_image_url ? (
          <TouchableOpacity activeOpacity={0.9} onPress={() => setFlyerZoomed(true)}>
            <Image
              source={{ uri: event.flyer_image_url }}
              style={styles.flyerImage}
              resizeMode="cover"
            />
            <View style={styles.zoomHint}>
              <Ionicons name="expand" size={14} color="#FFFFFF" />
              <Text style={styles.zoomHintText}>Tap to inspect</Text>
            </View>
          </TouchableOpacity>
        ) : (
          <View style={styles.flyerPlaceholder}>
            <Ionicons name="calendar-outline" size={48} color="#475569" />
          </View>
        )}

        <View style={styles.detailsContainer}>
          {/* Co-Host Badge Stack (Club A × Club B) */}
          <View style={styles.hostStackContainer}>
            <TouchableOpacity
              style={styles.hostBadge}
              onPress={() => router.push(`/club/${event.primary_club.slug}`)}
            >
              <View style={styles.hostAvatar}>
                {event.primary_club.avatar_url ? (
                  <Image
                    source={{ uri: event.primary_club.avatar_url }}
                    style={styles.avatarImg}
                  />
                ) : (
                  <Text style={styles.avatarText}>
                    {event.primary_club.name.substring(0, 2).toUpperCase()}
                  </Text>
                )}
              </View>
              <Text style={styles.hostName}>{event.primary_club.name}</Text>
            </TouchableOpacity>

            {event.co_hosts && event.co_hosts.map((coHost: any) => (
              <React.Fragment key={coHost.id}>
                <Text style={styles.collabX}>×</Text>
                <TouchableOpacity
                  style={styles.hostBadge}
                  onPress={() => router.push(`/club/${coHost.slug}`)}
                >
                  <View style={styles.hostAvatar}>
                    {coHost.avatar_url ? (
                      <Image source={{ uri: coHost.avatar_url }} style={styles.avatarImg} />
                    ) : (
                      <Text style={styles.avatarText}>
                        {coHost.name.substring(0, 2).toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <Text style={styles.hostName}>{coHost.name}</Text>
                </TouchableOpacity>
              </React.Fragment>
            ))}
          </View>

          {/* Title */}
          <Text style={styles.title}>{event.title}</Text>

          {/* Perks Row */}
          {event.perks && event.perks.length > 0 && (
            <View style={styles.perksRow}>
              {event.perks.map((perk: string, idx: number) => (
                <View key={idx} style={styles.perkBadge}>
                  <Ionicons name="sparkles" size={12} color="#FBBF24" />
                  <Text style={styles.perkBadgeText}>{perk}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Date & Time Card */}
          <View style={styles.infoRow}>
            <View style={styles.infoIconBox}>
              <Ionicons name="calendar-outline" size={20} color="#818CF8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.infoMainText}>{formattedDate}</Text>
              <Text style={styles.infoSubText}>
                {formattedStartTime} – {formattedEndTime}
              </Text>
            </View>
            <TouchableOpacity onPress={handleShare}>
              <Ionicons name="share-outline" size={20} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          {/* Location Card */}
          <TouchableOpacity style={styles.infoRow} onPress={openInMaps} activeOpacity={0.7}>
            <View style={styles.infoIconBox}>
              <Ionicons name="location-outline" size={20} color="#818CF8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.infoMainText}>{event.location_name}</Text>
              {event.location_address ? (
                <Text style={styles.infoSubText}>{event.location_address}</Text>
              ) : null}
            </View>
            <Ionicons name="navigate-outline" size={18} color="#818CF8" />
          </TouchableOpacity>

          {/* Capacity Progress Bar (if capacity set) */}
          {hasCapacity && (
            <View style={styles.capacityCard}>
              <View style={styles.capacityHeader}>
                <Text style={styles.capacityTitle}>Capacity</Text>
                <Text style={styles.capacityCount}>
                  {event.going_count} / {event.max_capacity} spots
                </Text>
              </View>
              <View style={styles.progressBarBg}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${capacityPercent}%`,
                      backgroundColor: isFull ? '#EF4444' : '#6366F1',
                    },
                  ]}
                />
              </View>
              {isFull && (
                <View style={styles.waitlistBanner}>
                  <Ionicons name="time-outline" size={14} color="#F59E0B" />
                  <Text style={styles.waitlistBannerText}>
                    Event full — New RSVPs will join the priority waitlist.
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Description */}
          <View style={styles.descriptionContainer}>
            <Text style={styles.descSectionTitle}>About This Event</Text>
            <Text style={styles.descriptionText}>
              {event.description || 'No description provided.'}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* STICKY RSVP FOOTER */}
      <View style={[styles.stickyFooter, { backgroundColor: scheme.surface, borderTopColor: scheme.border }]}>
        <View style={styles.rsvpButtonGroup}>
          <TouchableOpacity
            style={[
              styles.rsvpBtn,
              { backgroundColor: scheme.background, borderColor: scheme.border },
              currentRsvp === 'going' && styles.rsvpBtnActiveGoing,
            ]}
            onPress={() => handleUpdateRsvp('going')}
            activeOpacity={0.8}
          >
            <Ionicons
              name={currentRsvp === 'going' ? 'checkmark-circle' : 'checkmark-circle-outline'}
              size={18}
              color={currentRsvp === 'going' ? '#FFFFFF' : '#10B981'}
            />
            <Text
              style={[
                styles.rsvpBtnText,
                { color: scheme.textSecondary },
                currentRsvp === 'going' && styles.rsvpBtnTextActive,
              ]}
            >
              {isWaitlisted ? 'Waitlisted' : 'Going'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.rsvpBtn,
              { backgroundColor: scheme.background, borderColor: scheme.border },
              currentRsvp === 'interested' && [styles.rsvpBtnActiveInterested, { backgroundColor: primaryColor, borderColor: primaryColor }],
            ]}
            onPress={() => handleUpdateRsvp('interested')}
            activeOpacity={0.8}
          >
            <Ionicons
              name={currentRsvp === 'interested' ? 'star' : 'star-outline'}
              size={18}
              color={currentRsvp === 'interested' ? '#FFFFFF' : primaryColor}
            />
            <Text
              style={[
                styles.rsvpBtnText,
                { color: scheme.textSecondary },
                currentRsvp === 'interested' && styles.rsvpBtnTextActive,
              ]}
            >
              Interested
            </Text>
          </TouchableOpacity>

          {currentRsvp !== 'none' && (
            <TouchableOpacity
              style={[styles.cancelRsvpBtn, { backgroundColor: scheme.background, borderColor: scheme.border }]}
              onPress={() => handleUpdateRsvp('none')}
            >
              <Ionicons name="close" size={16} color={scheme.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Zoomable Flyer Modal */}
      <Modal
        visible={flyerZoomed}
        transparent
        animationType="fade"
        onRequestClose={() => setFlyerZoomed(false)}
      >
        <View style={styles.zoomedOverlay}>
          <TouchableOpacity
            style={styles.closeZoomBtn}
            onPress={() => setFlyerZoomed(false)}
          >
            <Ionicons name="close-circle" size={32} color="#FFFFFF" />
          </TouchableOpacity>
          {Boolean(event.flyer_image_url) ? (
            <Image
              source={{ uri: event.flyer_image_url }}
              style={styles.zoomedImage}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>

      {/* Push Announcement Composer Modal */}
      <Modal
        visible={showAnnouncementModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAnnouncementModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Day-of Announcement</Text>
                <Text style={styles.modalSub}>
                  Targets {event.going_count + event.interested_count} Going & Interested attendees
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowAnnouncementModal(false)}>
                <Ionicons name="close" size={24} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.announcementInput}
              placeholder="e.g., We moved to Room 204! Free pizza arrived..."
              placeholderTextColor="#64748B"
              multiline
              numberOfLines={4}
              value={announcementMsg}
              onChangeText={setAnnouncementMsg}
            />

            <TouchableOpacity
              style={[
                styles.sendAnnouncementBtn,
                !announcementMsg.trim() && { opacity: 0.5 },
              ]}
              disabled={!announcementMsg.trim() || sendingAnnouncement}
              onPress={handleSendAnnouncement}
            >
              {sendingAnnouncement ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="paper-plane" size={16} color="#FFFFFF" />
                  <Text style={styles.sendAnnouncementBtnText}>Send Push Notification</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  centered: {
    flex: 1,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: '#EF4444',
    fontSize: 16,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  officerBar: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  officerMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 4,
  },
  metricItem: {
    alignItems: 'center',
  },
  metricVal: {
    fontSize: 16,
    fontWeight: '700',
    color: '#818CF8',
  },
  metricLbl: {
    fontSize: 11,
    color: '#94A3B8',
  },
  metricDivider: {
    width: 1,
    height: 20,
    backgroundColor: '#334155',
  },
  officerActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  officerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6366F1',
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  officerBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  officerBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#818CF8',
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  officerBtnSecondaryText: {
    color: '#818CF8',
    fontSize: 12,
    fontWeight: '600',
  },
  flyerImage: {
    width: '100%',
    height: 260,
    backgroundColor: '#1E293B',
  },
  zoomHint: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  zoomHintText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '500',
  },
  flyerPlaceholder: {
    width: '100%',
    height: 180,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailsContainer: {
    padding: 16,
  },
  hostStackContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  hostBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 6,
  },
  hostAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  hostName: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '600',
  },
  collabX: {
    color: '#818CF8',
    fontWeight: '700',
    fontSize: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#F8FAFC',
    lineHeight: 28,
  },
  perksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  perkBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(251, 191, 36, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  perkBadgeText: {
    color: '#FBBF24',
    fontSize: 11,
    fontWeight: '600',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 12,
  },
  infoIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoMainText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  infoSubText: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  capacityCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  capacityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  capacityTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  capacityCount: {
    fontSize: 12,
    color: '#94A3B8',
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#334155',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  waitlistBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  waitlistBannerText: {
    fontSize: 12,
    color: '#F59E0B',
  },
  descriptionContainer: {
    marginTop: 20,
  },
  descSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  descriptionText: {
    fontSize: 14,
    color: '#E2E8F0',
    lineHeight: 22,
  },
  stickyFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#0F172A',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  rsvpButtonGroup: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  rsvpBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 6,
  },
  rsvpBtnActiveGoing: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  rsvpBtnActiveInterested: {
    backgroundColor: '#D97706',
    borderColor: '#D97706',
  },
  rsvpBtnText: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
  },
  rsvpBtnTextActive: {
    color: '#FFFFFF',
  },
  cancelRsvpBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  zoomedOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeZoomBtn: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
  },
  zoomedImage: {
    width: '95%',
    height: '80%',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1E293B',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  modalSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  announcementInput: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 12,
    color: '#F8FAFC',
    fontSize: 14,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  sendAnnouncementBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6366F1',
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 16,
    gap: 8,
  },
  sendAnnouncementBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
