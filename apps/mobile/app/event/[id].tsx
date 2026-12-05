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
import { useAppTheme } from '../../lib/theme-context';
import { SkeletonDetail } from '../../components/skeleton';

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { tokens } = useAppTheme();

  const [event, setEvent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [flyerZoomed, setFlyerZoomed] = useState(false);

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
        'Announcement Sent',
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
    return <SkeletonDetail />;
  }

  if (!event) {
    return (
      <View style={[styles.centered, { backgroundColor: tokens.bgApp }]}>
        <Text style={[styles.errorText, { color: tokens.statusDestructive }]}>Event not found.</Text>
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

  const hasCapacity = typeof event.max_capacity === 'number' && event.max_capacity > 0;
  const capacityPercent = hasCapacity
    ? Math.min(100, Math.round((event.going_count / event.max_capacity) * 100))
    : 0;
  const isFull = hasCapacity && event.going_count >= event.max_capacity;

  return (
    <View style={[styles.container, { backgroundColor: tokens.bgApp }]}>
      {isOfficer && (
        <View style={[styles.officerBar, { backgroundColor: tokens.bgSurface, borderBottomColor: tokens.borderHairline }]}>
          <View style={styles.officerMetrics}>
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: tokens.textPrimary }]}>{event.going_count}</Text>
              <Text style={[styles.metricLbl, { color: tokens.textSecondary }]}>Going</Text>
            </View>
            <View style={[styles.metricDivider, { backgroundColor: tokens.borderHairline }]} />
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: tokens.textPrimary }]}>{event.interested_count}</Text>
              <Text style={[styles.metricLbl, { color: tokens.textSecondary }]}>Interested</Text>
            </View>
            <View style={[styles.metricDivider, { backgroundColor: tokens.borderHairline }]} />
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: tokens.textPrimary }]}>{event.checked_in_count || 0}</Text>
              <Text style={[styles.metricLbl, { color: tokens.textSecondary }]}>Checked-In</Text>
            </View>
          </View>

          <View style={styles.officerActions}>
            <TouchableOpacity
              style={[styles.officerBtn, { backgroundColor: tokens.accentPrimary }]}
              onPress={() => setShowAnnouncementModal(true)}
            >
              <Ionicons name="megaphone-outline" size={15} color={tokens.accentOnPrimary} />
              <Text style={[styles.officerBtnText, { color: tokens.accentOnPrimary }]}>Send Update</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.officerBtnSecondary, { borderColor: tokens.borderHairline, backgroundColor: tokens.bgElevated }]}
              onPress={() => router.push('/qr-scanner')}
            >
              <Ionicons name="scan-outline" size={15} color={tokens.accentPrimary} />
              <Text style={[styles.officerBtnSecondaryText, { color: tokens.accentPrimary }]}>Scan Door QR</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {event.flyer_image_url ? (
          <TouchableOpacity activeOpacity={0.9} onPress={() => setFlyerZoomed(true)}>
            <Image
              source={{ uri: event.flyer_image_url }}
              style={[styles.flyerImage, { backgroundColor: tokens.bgElevated }]}
              resizeMode="cover"
            />
            <View style={styles.zoomHint}>
              <Ionicons name="expand-outline" size={14} color="#FFFFFF" />
              <Text style={styles.zoomHintText}>Tap to inspect</Text>
            </View>
          </TouchableOpacity>
        ) : (
          <View style={[styles.flyerPlaceholder, { backgroundColor: tokens.bgElevated }]}>
            <Ionicons name="calendar-outline" size={48} color={tokens.textMuted} />
          </View>
        )}

        <View style={styles.detailsContainer}>
          <View style={styles.hostStackContainer}>
            <TouchableOpacity
              style={[styles.hostBadge, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
              onPress={() => router.push(`/club/${event.primary_club.slug}`)}
            >
              <View style={[styles.hostAvatar, { backgroundColor: tokens.accentSoftTint }]}>
                {event.primary_club.avatar_url ? (
                  <Image
                    source={{ uri: event.primary_club.avatar_url }}
                    style={styles.avatarImg}
                  />
                ) : (
                  <Text style={[styles.avatarText, { color: tokens.accentPrimary }]}>
                    {event.primary_club.name.substring(0, 2).toUpperCase()}
                  </Text>
                )}
              </View>
              <Text style={[styles.hostName, { color: tokens.textPrimary }]}>{event.primary_club.name}</Text>
            </TouchableOpacity>

            {event.co_hosts && event.co_hosts.map((coHost: any) => (
              <React.Fragment key={coHost.id}>
                <Text style={[styles.collabX, { color: tokens.textSecondary }]}>×</Text>
                <TouchableOpacity
                  style={[styles.hostBadge, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
                  onPress={() => router.push(`/club/${coHost.slug}`)}
                >
                  <View style={[styles.hostAvatar, { backgroundColor: tokens.accentSoftTint }]}>
                    {coHost.avatar_url ? (
                      <Image source={{ uri: coHost.avatar_url }} style={styles.avatarImg} />
                    ) : (
                      <Text style={[styles.avatarText, { color: tokens.accentPrimary }]}>
                        {coHost.name.substring(0, 2).toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.hostName, { color: tokens.textPrimary }]}>{coHost.name}</Text>
                </TouchableOpacity>
              </React.Fragment>
            ))}
          </View>

          <Text style={[styles.title, { color: tokens.textPrimary }]}>{event.title}</Text>

          {event.perks && event.perks.length > 0 && (
            <View style={styles.perksRow}>
              {event.perks.map((perk: string, idx: number) => (
                <View key={idx} style={[styles.perkBadge, { backgroundColor: tokens.accentSoftTint, borderColor: tokens.borderHairline }]}>
                  <Ionicons name="sparkles-outline" size={12} color={tokens.accentPrimary} />
                  <Text style={[styles.perkBadgeText, { color: tokens.accentPrimary }]}>{perk}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={[styles.infoRow, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
            <View style={[styles.infoIconBox, { backgroundColor: tokens.bgElevated }]}>
              <Ionicons name="calendar-outline" size={18} color={tokens.accentPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.infoMainText, { color: tokens.textPrimary }]}>{formattedDate}</Text>
              <Text style={[styles.infoSubText, { color: tokens.textSecondary }]}>
                {formattedStartTime} – {formattedEndTime}
              </Text>
            </View>
            <TouchableOpacity onPress={handleShare}>
              <Ionicons name="share-outline" size={20} color={tokens.textSecondary} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.infoRow, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
            onPress={openInMaps}
            activeOpacity={0.7}
          >
            <View style={[styles.infoIconBox, { backgroundColor: tokens.bgElevated }]}>
              <Ionicons name="location-outline" size={18} color={tokens.accentPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.infoMainText, { color: tokens.textPrimary }]}>{event.location_name}</Text>
              {event.location_address ? (
                <Text style={[styles.infoSubText, { color: tokens.textSecondary }]}>{event.location_address}</Text>
              ) : null}
            </View>
            <Ionicons name="navigate-outline" size={18} color={tokens.accentPrimary} />
          </TouchableOpacity>

          {hasCapacity && (
            <View style={[styles.capacityCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
              <View style={styles.capacityHeader}>
                <Text style={[styles.capacityTitle, { color: tokens.textPrimary }]}>Capacity</Text>
                <Text style={[styles.capacityCount, { color: tokens.textSecondary }]}>
                  {event.going_count} / {event.max_capacity} spots
                </Text>
              </View>
              <View style={[styles.progressBarBg, { backgroundColor: tokens.bgElevated }]}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${capacityPercent}%`,
                      backgroundColor: isFull ? tokens.statusDestructive : tokens.accentPrimary,
                    },
                  ]}
                />
              </View>
              {isFull && (
                <View style={styles.waitlistBanner}>
                  <Ionicons name="time-outline" size={14} color={tokens.statusWarning} />
                  <Text style={[styles.waitlistBannerText, { color: tokens.statusWarning }]}>
                    Event full — New RSVPs will join the priority waitlist.
                  </Text>
                </View>
              )}
            </View>
          )}

          <View style={styles.descriptionContainer}>
            <Text style={[styles.descSectionTitle, { color: tokens.textSecondary }]}>About This Event</Text>
            <Text style={[styles.descriptionText, { color: tokens.textPrimary }]}>
              {event.description || 'No description provided.'}
            </Text>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.stickyFooter, { backgroundColor: tokens.bgSurface, borderTopColor: tokens.borderHairline }]}>
        <View style={styles.rsvpButtonGroup}>
          <TouchableOpacity
            style={[
              styles.rsvpBtn,
              currentRsvp === 'going'
                ? { backgroundColor: tokens.statusSuccess, borderColor: tokens.statusSuccess }
                : { backgroundColor: tokens.bgApp, borderColor: tokens.borderHairline },
            ]}
            onPress={() => handleUpdateRsvp('going')}
            activeOpacity={0.8}
          >
            <Ionicons
              name={currentRsvp === 'going' ? 'checkmark-circle' : 'checkmark-circle-outline'}
              size={18}
              color={currentRsvp === 'going' ? tokens.accentOnPrimary : tokens.statusSuccess}
            />
            <Text
              style={[
                styles.rsvpBtnText,
                { color: currentRsvp === 'going' ? tokens.accentOnPrimary : tokens.textPrimary },
              ]}
            >
              {isWaitlisted ? 'Waitlisted' : 'Going'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.rsvpBtn,
              currentRsvp === 'interested'
                ? { backgroundColor: tokens.accentPrimary, borderColor: tokens.accentPrimary }
                : { backgroundColor: tokens.bgApp, borderColor: tokens.borderHairline },
            ]}
            onPress={() => handleUpdateRsvp('interested')}
            activeOpacity={0.8}
          >
            <Ionicons
              name={currentRsvp === 'interested' ? 'star' : 'star-outline'}
              size={18}
              color={currentRsvp === 'interested' ? tokens.accentOnPrimary : tokens.accentPrimary}
            />
            <Text
              style={[
                styles.rsvpBtnText,
                { color: currentRsvp === 'interested' ? tokens.accentOnPrimary : tokens.textPrimary },
              ]}
            >
              Interested
            </Text>
          </TouchableOpacity>

          {currentRsvp !== 'none' && (
            <TouchableOpacity
              style={[styles.cancelRsvpBtn, { backgroundColor: tokens.bgApp, borderColor: tokens.borderHairline }]}
              onPress={() => handleUpdateRsvp('none')}
            >
              <Ionicons name="close" size={16} color={tokens.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <Modal
        visible={flyerZoomed}
        transparent
        animationType="fade"
        onRequestClose={() => setFlyerZoomed(false)}
      >
        <View style={styles.zoomedOverlay}>
          <TouchableOpacity style={styles.closeZoomBtn} onPress={() => setFlyerZoomed(false)}>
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

      <Modal
        visible={showAnnouncementModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAnnouncementModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: tokens.textPrimary }]}>Day-of Announcement</Text>
                <Text style={[styles.modalSub, { color: tokens.textSecondary }]}>
                  Targets {event.going_count + event.interested_count} Going &amp; Interested attendees
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowAnnouncementModal(false)}>
                <Ionicons name="close" size={24} color={tokens.textSecondary} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={[
                styles.announcementInput,
                { backgroundColor: tokens.bgApp, borderColor: tokens.borderHairline, color: tokens.textPrimary },
              ]}
              placeholder="e.g., We moved to Room 204. Refreshments available..."
              placeholderTextColor={tokens.textMuted}
              multiline
              numberOfLines={4}
              value={announcementMsg}
              onChangeText={setAnnouncementMsg}
            />

            <TouchableOpacity
              style={[
                styles.sendAnnouncementBtn,
                { backgroundColor: tokens.accentPrimary },
                !announcementMsg.trim() && { opacity: 0.5 },
              ]}
              disabled={!announcementMsg.trim() || sendingAnnouncement}
              onPress={handleSendAnnouncement}
            >
              {sendingAnnouncement ? (
                <ActivityIndicator color={tokens.accentOnPrimary} />
              ) : (
                <>
                  <Ionicons name="paper-plane-outline" size={16} color={tokens.accentOnPrimary} />
                  <Text style={[styles.sendAnnouncementBtnText, { color: tokens.accentOnPrimary }]}>Send Push Notification</Text>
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
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  officerBar: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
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
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  metricLbl: {
    fontSize: 11,
  },
  metricDivider: {
    width: 1,
    height: 20,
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
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  officerBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  officerBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  officerBtnSecondaryText: {
    fontSize: 12,
    fontWeight: '600',
  },
  flyerImage: {
    width: '100%',
    height: 260,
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
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9999,
    borderWidth: 1,
    gap: 6,
  },
  hostAvatar: {
    width: 20,
    height: 20,
    borderRadius: 9999,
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
    fontWeight: '600',
  },
  hostName: {
    fontSize: 12,
    fontWeight: '600',
  },
  collabX: {
    fontWeight: '600',
    fontSize: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
    letterSpacing: -0.4,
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
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9999,
    gap: 4,
  },
  perkBadgeText: {
    fontSize: 11,
    fontWeight: '500',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    gap: 12,
  },
  infoIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoMainText: {
    fontSize: 14,
    fontWeight: '600',
  },
  infoSubText: {
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  capacityCard: {
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
  },
  capacityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  capacityTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  capacityCount: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  progressBarBg: {
    height: 6,
    borderRadius: 9999,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 9999,
  },
  waitlistBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  waitlistBannerText: {
    fontSize: 12,
  },
  descriptionContainer: {
    marginTop: 20,
  },
  descSectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  descriptionText: {
    fontSize: 14,
    lineHeight: 22,
  },
  stickyFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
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
    borderRadius: 8,
    paddingVertical: 12,
    borderWidth: 1,
    gap: 6,
  },
  rsvpBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  cancelRsvpBtn: {
    width: 44,
    height: 44,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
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
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderWidth: 1,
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
    fontWeight: '600',
  },
  modalSub: {
    fontSize: 12,
    marginTop: 2,
  },
  announcementInput: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  sendAnnouncementBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingVertical: 13,
    marginTop: 16,
    gap: 8,
  },
  sendAnnouncementBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
