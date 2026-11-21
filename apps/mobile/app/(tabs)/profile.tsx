import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Modal,
  ActivityIndicator,
  Switch,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useAuth } from '../../lib/auth-context';
import { apiClient, getApiBaseUrl } from '../../lib/api';
import {
  getAppSettings,
  saveAppSettings,
  AppSettings,
  ACCENT_COLOR_OPTIONS,
  DEFAULT_APP_SETTINGS,
} from '../../lib/storage';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, refreshUser, isLoading } = useAuth();

  const [hubs, setHubs] = useState<any[]>([]);
  const [loadingHubs, setLoadingHubs] = useState(false);
  const [showHubModal, setShowHubModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [syncUrl, setSyncUrl] = useState('');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [refreshing, setRefreshing] = useState(false);

  // Tablet Viewport
  const { width: windowWidth } = useWindowDimensions();
  const isTablet = windowWidth >= 768;

  // GitHub-style Danger Zone Deletion
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmationInput, setDeleteConfirmationInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    async function loadSettings() {
      const s = await getAppSettings();
      setSettings(s);
    }
    loadSettings();
  }, []);

  const handleUpdateSetting = async (partial: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
    try {
      await saveAppSettings(partial);
    } catch (err) {
      console.error('Failed saving setting:', err);
    }
  };

  const loadHubs = async () => {
    setLoadingHubs(true);
    try {
      const res = await apiClient.GET('/hubs', {});
      if (res.data) {
        setHubs(res.data as any[]);
      }
    } catch (err) {
      console.error('Failed loading hubs:', err);
    } finally {
      setLoadingHubs(false);
    }
  };

  useEffect(() => {
    loadHubs();
  }, []);

  useEffect(() => {
    if (user?.calendar_sync_token) {
      const base = getApiBaseUrl();
      setSyncUrl(`${base}/calendar/${user.calendar_sync_token}.ics`);
    } else {
      setSyncUrl('');
    }
  }, [user]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refreshUser(),
        loadHubs(),
        getAppSettings().then(setSettings),
      ]);
    } catch (e) {
      // ignore
    } finally {
      setRefreshing(false);
    }
  };

  const currentHub = hubs.find((h) => h.id === user?.active_hub_id) || hubs[0];

  const handleSelectHub = async (hubId: string) => {
    setShowHubModal(false);
    try {
      await apiClient.PATCH('/users/me', {
        body: { active_hub_id: hubId },
      });
      await refreshUser();
      Alert.alert('Hub Changed', 'Your active campus hub has been updated.');
    } catch (err) {
      console.error('Failed changing hub:', err);
      Alert.alert('Error', 'Could not update your active hub.');
    }
  };

  const handleOpenCalendar = () => {
    if (!syncUrl) return;
    // Replace http:// or https:// with webcal://
    const webcalUrl = syncUrl.replace(/^https?:\/\//, 'webcal://');
    Linking.openURL(webcalUrl).catch(() => {
      Alert.alert(
        'Calendar Feed URL',
        `Copy this link into your calendar app:\n\n${syncUrl}`
      );
    });
  };

  const handleCopyFeed = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
    Alert.alert(
      'Calendar Sync URL',
      `Add this URL as a subscription calendar:\n\n${syncUrl}`,
      [{ text: 'OK' }]
    );
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of ClubHub?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => {
          logout();
          router.replace('/(onboarding)/auth');
        },
      },
    ]);
  };

  const normalizedDeleteInput = deleteConfirmationInput.trim().toLowerCase();
  const isDeleteAllowed =
    normalizedDeleteInput === 'delete my account' ||
    (Boolean(user?.email) && normalizedDeleteInput === (user?.email || '').toLowerCase());

  const handleConfirmDelete = async () => {
    if (!isDeleteAllowed || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await apiClient.DELETE('/users/me', {
        body: {
          confirmation: deleteConfirmationInput.trim(),
        },
      });
      if (res.error) {
        setDeleteError((res.error as any)?.detail || 'Failed to delete account. Please try again.');
        setIsDeleting(false);
        return;
      }
      setShowDeleteModal(false);
      await logout();
      Alert.alert(
        'Account Deleted',
        'Your ClubHub account and all associated personal data have been permanently removed.'
      );
      router.replace('/(onboarding)/auth');
    } catch (err: any) {
      setDeleteError(err?.message || 'A network error occurred while deleting your account.');
      setIsDeleting(false);
    }
  };

  if (isLoading && !user) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={settings.accentColor || '#6366F1'} />
        <Text style={styles.loadingText}>Loading your ClubHub profile...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="person-circle-outline" size={64} color="#64748B" />
        <Text style={styles.unauthTitle}>Not Signed In</Text>
        <Text style={styles.unauthSubtitle}>
          Sign in to synchronize your campus events, club memberships, and calendar passes.
        </Text>
        <TouchableOpacity
          style={[styles.signInButton, { backgroundColor: settings.accentColor || '#6366F1' }]}
          onPress={() => router.replace('/(onboarding)/auth')}
          activeOpacity={0.8}
        >
          <Text style={styles.signInButtonText}>Sign In / Join Campus</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, isTablet && styles.contentTablet]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={settings.accentColor || '#6366F1'}
          colors={[settings.accentColor || '#6366F1']}
        />
      }
    >
      {/* User Header Card */}
      <View style={styles.profileHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(user?.name || user?.email || 'U').substring(0, 2).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.userName}>{user?.name || 'ClubHub Explorer'}</Text>
        <Text style={styles.userEmail}>{user?.email}</Text>
        {Boolean(user?.edu_email) ? (
          <View style={styles.eduBadge}>
            <Ionicons name="school" size={13} color="#38BDF8" />
            <Text style={styles.eduBadgeText}>{user.edu_email}</Text>
          </View>
        ) : null}
      </View>

      {/* Hub Switcher Row */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Active Hub</Text>
        <TouchableOpacity
          style={styles.cardRow}
          activeOpacity={0.8}
          onPress={() => setShowHubModal(true)}
        >
          <View style={styles.cardRowLeft}>
            <View style={styles.iconCircle}>
              <Ionicons name="business" size={20} color="#818CF8" />
            </View>
            <View>
              <Text style={styles.cardRowTitle}>{currentHub?.name || 'Boston University'}</Text>
              <Text style={styles.cardRowSubtitle}>
                {currentHub?.type === 'university' ? 'Campus Hub' : 'City Hub'} • Tap to switch
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#64748B" />
        </TouchableOpacity>
      </View>

      {/* 1-TAP CALENDAR SYNC FEED */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Calendar Sync</Text>
        <View style={styles.syncCard}>
          <View style={styles.syncHeader}>
            <View style={styles.syncIconContainer}>
              <Ionicons name="calendar" size={24} color="#818CF8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.syncTitle}>Live iCal Feed</Text>
              <Text style={styles.syncSubtitle}>
                Syncs all your RSVPs and followed club events automatically.
              </Text>
            </View>
          </View>

          <View style={styles.urlBox}>
            <Text style={styles.urlText} numberOfLines={1} ellipsizeMode="middle">
              {syncUrl || 'Generating feed URL...'}
            </Text>
          </View>

          <View style={styles.syncActions}>
            <TouchableOpacity
              style={styles.syncBtnPrimary}
              onPress={handleOpenCalendar}
              activeOpacity={0.8}
            >
              <Ionicons name="cloud-download-outline" size={16} color="#FFFFFF" />
              <Text style={styles.syncBtnPrimaryText}>Subscribe on Device</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.syncBtnSecondary}
              onPress={handleCopyFeed}
              activeOpacity={0.8}
            >
              <Ionicons
                name={copied ? 'checkmark' : 'copy-outline'}
                size={16}
                color="#818CF8"
              />
              <Text style={styles.syncBtnSecondaryText}>
                {copied ? 'Copied' : 'Share URL'}
              </Text>
            </TouchableOpacity>
          </View>
          {/* Continuous Subscription Disclosure (FTC & California ARL) */}
          <Text style={styles.syncDisclosures}>
            Continuous Subscription: Synchronizes RSVP'd events continuously to your calendar app. Free campus tier ($0.00). Cancel or revoke anytime in Danger Zone below.
          </Text>
        </View>
      </View>

      {/* APP CUSTOMIZATION & PREFERENCES */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderBetween}>
          <Text style={styles.sectionTitle}>App Preferences & Customization</Text>
          <View style={[styles.savedBadge, { borderColor: settings.accentColor }]}>
            <Text style={[styles.savedBadgeText, { color: settings.accentColor }]}>Saved</Text>
          </View>
        </View>

        <View style={styles.settingsCard}>
          {/* Accent Color */}
          <View style={styles.settingItem}>
            <View style={styles.settingLabelRow}>
              <Ionicons name="color-palette-outline" size={18} color={settings.accentColor} />
              <Text style={styles.settingLabel}>Theme Accent Color</Text>
            </View>
            <View style={styles.colorPaletteRow}>
              {ACCENT_COLOR_OPTIONS.map((c) => {
                const isSelected = settings.accentColor === c.hex;
                return (
                  <TouchableOpacity
                    key={c.hex}
                    style={[
                      styles.colorCircle,
                      { backgroundColor: c.hex },
                      isSelected && styles.colorCircleSelected,
                    ]}
                    onPress={() => handleUpdateSetting({ accentColor: c.hex })}
                    activeOpacity={0.8}
                  >
                    {isSelected && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Default Calendar View */}
          <View style={styles.settingDivider} />
          <View style={styles.settingItem}>
            <View style={styles.settingLabelRow}>
              <Ionicons name="calendar-outline" size={18} color="#94A3B8" />
              <Text style={styles.settingLabel}>Default Calendar View</Text>
            </View>
            <View style={styles.segmentContainer}>
              {(['agenda', 'week', 'month'] as const).map((viewKey) => {
                const active = settings.defaultView === viewKey;
                return (
                  <TouchableOpacity
                    key={viewKey}
                    style={[
                      styles.segmentBtn,
                      active && { backgroundColor: settings.accentColor },
                    ]}
                    onPress={() => handleUpdateSetting({ defaultView: viewKey })}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.segmentBtnText, active && styles.segmentBtnTextActive]}>
                      {viewKey.charAt(0).toUpperCase() + viewKey.slice(1)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Default Filter */}
          <View style={styles.settingDivider} />
          <View style={styles.settingItem}>
            <View style={styles.settingLabelRow}>
              <Ionicons name="filter-outline" size={18} color="#94A3B8" />
              <Text style={styles.settingLabel}>Default Schedule Filter</Text>
            </View>
            <View style={styles.segmentContainer}>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  settings.defaultFilter === 'all_followed' && { backgroundColor: settings.accentColor },
                ]}
                onPress={() => handleUpdateSetting({ defaultFilter: 'all_followed' })}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.segmentBtnText,
                    settings.defaultFilter === 'all_followed' && styles.segmentBtnTextActive,
                  ]}
                >
                  All Followed
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  settings.defaultFilter === 'my_schedule' && { backgroundColor: settings.accentColor },
                ]}
                onPress={() => handleUpdateSetting({ defaultFilter: 'my_schedule' })}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.segmentBtnText,
                    settings.defaultFilter === 'my_schedule' && styles.segmentBtnTextActive,
                  ]}
                >
                  My Schedule
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Day-of Announcements Switch */}
          <View style={styles.settingDivider} />
          <View style={styles.settingSwitchRow}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <View style={styles.settingLabelRow}>
                <Ionicons name="notifications-outline" size={18} color="#94A3B8" />
                <Text style={styles.settingLabel}>Day-of Announcements</Text>
              </View>
              <Text style={styles.settingSubtext}>
                Receive urgent push updates and room changes on event days
              </Text>
            </View>
            <Switch
              value={Boolean(settings.dayOfAnnouncements)}
              onValueChange={(val) => handleUpdateSetting({ dayOfAnnouncements: val })}
              trackColor={{ false: '#334155', true: settings.accentColor }}
              thumbColor={Boolean(settings.dayOfAnnouncements) ? '#FFFFFF' : '#94A3B8'}
            />
          </View>

          {/* Event Reminders */}
          <View style={styles.settingDivider} />
          <View style={styles.settingItem}>
            <View style={styles.settingLabelRow}>
              <Ionicons name="alarm-outline" size={18} color="#94A3B8" />
              <Text style={styles.settingLabel}>Event Reminders</Text>
            </View>
            <Text style={styles.settingSubtext}>Notification lead time for your RSVPs</Text>
            <View style={[styles.segmentContainer, { marginTop: 8 }]}>
              {([
                { key: '1h', label: '1h Before' },
                { key: '24h', label: '24h Before' },
                { key: 'none', label: 'None' },
              ] as const).map((opt) => {
                const active = settings.eventReminders === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      styles.segmentBtn,
                      active && { backgroundColor: settings.accentColor },
                    ]}
                    onPress={() => handleUpdateSetting({ eventReminders: opt.key })}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.segmentBtnText, active && styles.segmentBtnTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Privacy: Public Attendee Roster */}
          <View style={styles.settingDivider} />
          <View style={styles.settingSwitchRow}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <View style={styles.settingLabelRow}>
                <Ionicons name="eye-outline" size={18} color="#94A3B8" />
                <Text style={styles.settingLabel}>Public Attendee Roster</Text>
              </View>
              <Text style={styles.settingSubtext}>
                Show your name & avatar in attendee lists for events you attend
              </Text>
            </View>
            <Switch
              value={Boolean(settings.showOnPublicRoster)}
              onValueChange={(val) => handleUpdateSetting({ showOnPublicRoster: val })}
              trackColor={{ false: '#334155', true: settings.accentColor }}
              thumbColor={Boolean(settings.showOnPublicRoster) ? '#FFFFFF' : '#94A3B8'}
            />
          </View>
        </View>
      </View>

      {/* WEB STUDIO DESKTOP QR LOGIN */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Officer Tools</Text>
        <TouchableOpacity
          style={styles.cardRow}
          activeOpacity={0.8}
          onPress={() => router.push('/qr-scanner')}
        >
          <View style={styles.cardRowLeft}>
            <View style={[styles.iconCircle, { backgroundColor: '#312E81' }]}>
              <Ionicons name="qr-code-outline" size={20} color="#A5B4FC" />
            </View>
            <View>
              <Text style={styles.cardRowTitle}>Scan QR for Web Studio</Text>
              <Text style={styles.cardRowSubtitle}>
                Instantly sign in on your laptop browser
              </Text>
            </View>
          </View>
          <Ionicons name="scan-outline" size={20} color="#818CF8" />
        </TouchableOpacity>
      </View>

      {/* INTEREST TAGS */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderBetween}>
          <Text style={styles.sectionTitle}>Your Interests</Text>
          <TouchableOpacity onPress={() => router.push('/(onboarding)/interests')}>
            <Text style={styles.editLink}>Edit</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.tagsContainer}>
          {(user?.interest_tags && user.interest_tags.length > 0) ? (
            user.interest_tags.map((tag, idx) => (
              <View key={idx} style={styles.tagBadge}>
                <Text style={styles.tagText}>#{tag}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.noTagsText}>No interests selected. Tap Edit to personalize.</Text>
          )}
        </View>
      </View>

      {/* SIGN OUT */}
      <View style={styles.section}>
        <TouchableOpacity
          style={styles.signOutBtn}
          onPress={handleSignOut}
          activeOpacity={0.8}
        >
          <Ionicons name="log-out-outline" size={18} color="#EF4444" />
          <Text style={styles.signOutBtnText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      {/* DANGER ZONE: ACCOUNT DELETION */}
      <View style={styles.section}>
        <View style={styles.dangerZoneCard}>
          <View style={styles.dangerHeaderRow}>
            <Ionicons name="warning-outline" size={20} color="#EF4444" />
            <Text style={styles.dangerTitle}>Danger Zone</Text>
          </View>
          <Text style={styles.dangerDescription}>
            Permanently delete your ClubHub account, cancel all event RSVPs, revoke your digital passes, and remove club memberships.
          </Text>
          <TouchableOpacity
            style={styles.deleteAccountBtn}
            onPress={() => {
              setDeleteConfirmationInput('');
              setDeleteError(null);
              setShowDeleteModal(true);
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="trash-outline" size={18} color="#EF4444" />
            <Text style={styles.deleteAccountBtnText}>Delete Account & Data</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.versionText}>ClubHub Mobile v1.0.0 (Build 42)</Text>

      {/* Hub Switcher Modal */}
      <Modal
        visible={showHubModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowHubModal(false)}
      >
        <View style={[styles.modalOverlay, isTablet && styles.modalOverlayTablet]}>
          <View style={[styles.modalContent, isTablet && styles.modalContentTablet]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Campus Hub</Text>
              <TouchableOpacity onPress={() => setShowHubModal(false)}>
                <Ionicons name="close" size={22} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            {loadingHubs && hubs.length === 0 ? (
              <View style={styles.hubLoadingBox}>
                <ActivityIndicator size="small" color="#818CF8" />
                <Text style={styles.hubLoadingText}>Loading campus hubs...</Text>
              </View>
            ) : hubs.length === 0 ? (
              <View style={styles.hubLoadingBox}>
                <Text style={styles.hubLoadingText}>Could not load campus hubs.</Text>
                <TouchableOpacity style={styles.retryBtn} onPress={loadHubs} activeOpacity={0.8}>
                  <Ionicons name="refresh" size={14} color="#818CF8" />
                  <Text style={styles.retryBtnText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : (
              hubs.map((hub) => {
                const isSelected = hub.id === currentHub?.id;
                return (
                  <TouchableOpacity
                    key={hub.id}
                    style={[styles.hubOption, isSelected && styles.hubOptionSelected]}
                    onPress={() => handleSelectHub(hub.id)}
                  >
                    <View>
                      <Text style={[styles.hubOptionName, isSelected && styles.hubOptionNameSelected]}>
                        {hub.name}
                      </Text>
                      <Text style={styles.hubOptionDomain}>{hub.email_domain || hub.slug}</Text>
                    </View>
                    {isSelected && <Ionicons name="checkmark" size={20} color="#818CF8" />}
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </View>
      </Modal>

      {/* GitHub-Style Account Deletion Modal */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isDeleting) setShowDeleteModal(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.modalOverlay, isTablet && styles.modalOverlayTablet]}
        >
          <View style={[styles.deleteModalContent, isTablet && styles.modalContentTablet]}>
            <View style={styles.deleteModalHeader}>
              <View style={styles.deleteModalHeaderLeft}>
                <View style={styles.deleteShieldIcon}>
                  <Ionicons name="shield-outline" size={22} color="#EF4444" />
                </View>
                <View>
                  <Text style={styles.deleteModalTitle}>Delete Account</Text>
                  <Text style={styles.deleteModalSubtitle}>Irreversible destructive action</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setShowDeleteModal(false)}
                disabled={isDeleting}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <View style={styles.consequencesCard}>
              <Text style={styles.consequencesHeading}>You are about to permanently delete:</Text>
              <View style={styles.consequenceItem}>
                <Ionicons name="close-circle-outline" size={16} color="#EF4444" />
                <Text style={styles.consequenceText}>All event RSVPs (Going & Interested) canceled</Text>
              </View>
              <View style={styles.consequenceItem}>
                <Ionicons name="close-circle-outline" size={16} color="#EF4444" />
                <Text style={styles.consequenceText}>Digital check-in passes and QR codes invalidated</Text>
              </View>
              <View style={styles.consequenceItem}>
                <Ionicons name="close-circle-outline" size={16} color="#EF4444" />
                <Text style={styles.consequenceText}>Live calendar sync feed token revoked</Text>
              </View>
              <View style={styles.consequenceItem}>
                <Ionicons name="close-circle-outline" size={16} color="#EF4444" />
                <Text style={styles.consequenceText}>All club memberships and officer roles removed</Text>
              </View>
            </View>

            <Text style={styles.confirmationInstruction}>
              To confirm deletion, type <Text style={styles.boldConfirmationTarget}>delete my account</Text> below:
            </Text>

            <TextInput
              style={styles.confirmationInput}
              value={deleteConfirmationInput}
              onChangeText={setDeleteConfirmationInput}
              placeholder='Type "delete my account"'
              placeholderTextColor="#64748B"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isDeleting}
            />

            {Boolean(deleteError) ? (
              <View style={styles.deleteErrorBox}>
                <Ionicons name="alert-circle" size={16} color="#F87171" />
                <Text style={styles.deleteErrorText}>{deleteError}</Text>
              </View>
            ) : null}

            <View style={styles.deleteModalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowDeleteModal(false)}
                disabled={isDeleting}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.confirmDeleteBtn,
                  !isDeleteAllowed && styles.confirmDeleteBtnDisabled,
                ]}
                onPress={handleConfirmDelete}
                disabled={!isDeleteAllowed || isDeleting}
                activeOpacity={0.8}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="trash" size={16} color="#FFFFFF" />
                    <Text style={styles.confirmDeleteBtnText}>Delete Permanently</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  content: {
    paddingBottom: 50,
  },
  profileHeader: {
    alignItems: 'center',
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#312E81',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#6366F1',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 26,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  userName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  userEmail: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 2,
  },
  eduBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
    gap: 6,
  },
  eduBadgeText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '600',
  },
  section: {
    marginTop: 24,
    paddingHorizontal: 16,
  },
  sectionHeaderBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  editLink: {
    color: '#818CF8',
    fontSize: 13,
    fontWeight: '600',
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardRowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  cardRowSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  syncCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  syncHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  syncIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#312E81',
    justifyContent: 'center',
    alignItems: 'center',
  },
  syncTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  syncSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
    lineHeight: 16,
  },
  urlBox: {
    backgroundColor: '#0F172A',
    borderRadius: 8,
    padding: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  urlText: {
    fontSize: 11,
    fontFamily: 'Courier',
    color: '#94A3B8',
  },
  syncActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  syncBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6366F1',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  syncBtnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  syncBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#818CF8',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  syncBtnSecondaryText: {
    color: '#818CF8',
    fontSize: 13,
    fontWeight: '600',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagBadge: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  tagText: {
    color: '#A5B4FC',
    fontSize: 12,
    fontWeight: '500',
  },
  noTagsText: {
    color: '#64748B',
    fontSize: 13,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 12,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    gap: 8,
  },
  signOutBtnText: {
    color: '#EF4444',
    fontSize: 15,
    fontWeight: '600',
  },
  versionText: {
    textAlign: 'center',
    color: '#475569',
    fontSize: 11,
    marginTop: 32,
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
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  hubOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  hubOptionSelected: {
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  hubOptionName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  hubOptionNameSelected: {
    color: '#818CF8',
  },
  hubOptionDomain: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  savedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
  },
  savedBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  settingsCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  settingItem: {
    paddingVertical: 4,
  },
  settingLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  settingLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  settingSubtext: {
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 16,
    marginTop: 2,
  },
  settingDivider: {
    height: 1,
    backgroundColor: '#334155',
    marginVertical: 14,
  },
  colorPaletteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  colorCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorCircleSelected: {
    borderWidth: 3,
    borderColor: '#FFFFFF',
    transform: [{ scale: 1.1 }],
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 4,
    gap: 4,
    marginTop: 6,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  segmentBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
  segmentBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  settingSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    color: '#94A3B8',
    fontSize: 14,
    marginTop: 12,
  },
  unauthTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 16,
    marginBottom: 8,
  },
  unauthSubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  signInButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  signInButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  hubLoadingBox: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 8,
  },
  hubLoadingText: {
    color: '#94A3B8',
    fontSize: 13,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    marginTop: 6,
  },
  retryBtnText: {
    color: '#818CF8',
    fontSize: 13,
    fontWeight: '600',
  },
  // Tablet Responsive Containers
  contentTablet: {
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  modalOverlayTablet: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContentTablet: {
    maxWidth: 520,
    width: '100%',
    borderRadius: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  // Danger Zone
  dangerZoneCard: {
    backgroundColor: 'rgba(239, 68, 68, 0.05)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.25)',
    padding: 16,
  },
  dangerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  dangerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#EF4444',
  },
  dangerDescription: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 18,
    marginBottom: 14,
  },
  deleteAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 12,
    paddingVertical: 12,
  },
  deleteAccountBtnText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '700',
  },
  // Delete Modal
  deleteModalContent: {
    backgroundColor: '#1E293B',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 36,
  },
  deleteModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  deleteModalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  deleteShieldIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  deleteModalSubtitle: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 2,
  },
  consequencesCard: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
    padding: 14,
    marginBottom: 16,
  },
  consequencesHeading: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FCA5A5',
    marginBottom: 10,
  },
  consequenceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  consequenceText: {
    fontSize: 13,
    color: '#E2E8F0',
    flex: 1,
  },
  confirmationInstruction: {
    fontSize: 13,
    color: '#94A3B8',
    marginBottom: 8,
  },
  boldConfirmationTarget: {
    fontWeight: '700',
    color: '#F8FAFC',
  },
  confirmationInput: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#F8FAFC',
    fontSize: 15,
    marginBottom: 14,
  },
  deleteErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    padding: 10,
    borderRadius: 8,
    marginBottom: 14,
  },
  deleteErrorText: {
    color: '#F87171',
    fontSize: 12,
    flex: 1,
  },
  deleteModalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#334155',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '600',
  },
  confirmDeleteBtn: {
    flex: 1.3,
    flexDirection: 'row',
    backgroundColor: '#DC2626',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  confirmDeleteBtnDisabled: {
    backgroundColor: '#475569',
    opacity: 0.5,
  },
  confirmDeleteBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  syncDisclosures: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 8,
    lineHeight: 15,
  },
});
