import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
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
  AppSettings,
  ColorModePreference,
  THEME_PALETTE_META,
  ThemePaletteKey,
} from '../../lib/storage';
import { useAppTheme } from '../../lib/theme-context';
import { profileStyles as styles } from '../../assets/styles';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, refreshUser, isLoading } = useAuth();
  const {
    palette,
    colorMode,
    tokens,
    setPalette,
    setColorMode,
    settings,
    updateSettings,
  } = useAppTheme();

  const [hubs, setHubs] = useState<any[]>([]);
  const [loadingHubs, setLoadingHubs] = useState(false);
  const [showHubModal, setShowHubModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [syncUrl, setSyncUrl] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'settings'>('profile');

  const { width: windowWidth } = useWindowDimensions();
  const isTablet = windowWidth >= 768;

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmationInput, setDeleteConfirmationInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleUpdateSetting = async (partial: Partial<AppSettings>) => {
    try {
      await updateSettings(partial);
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
      await Promise.all([refreshUser(), loadHubs()]);
    } catch {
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
      <View style={[styles.centerContainer, { backgroundColor: tokens.bgApp }]}>
        <ActivityIndicator size="large" color={tokens.accentPrimary} />
        <Text style={[styles.loadingText, { color: tokens.textSecondary }]}>Loading your ClubHub profile...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: tokens.bgApp }]}>
        <Ionicons name="person-circle-outline" size={64} color={tokens.textMuted} />
        <Text style={[styles.unauthTitle, { color: tokens.textPrimary }]}>Not Signed In</Text>
        <Text style={[styles.unauthSubtitle, { color: tokens.textSecondary }]}>
          Sign in to synchronize your campus events, club memberships, and calendar passes.
        </Text>
        <TouchableOpacity
          style={[styles.signInButton, { backgroundColor: tokens.accentPrimary }]}
          onPress={() => router.replace('/(onboarding)/auth')}
          activeOpacity={0.8}
        >
          <Text style={[styles.signInButtonText, { color: tokens.accentOnPrimary }]}>Sign In / Join Campus</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: tokens.bgApp }]}
      contentContainerStyle={[styles.content, isTablet && styles.contentTablet]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={tokens.accentPrimary}
          colors={[tokens.accentPrimary]}
        />
      }
    >
      {/* User Header Card */}
      <View style={[styles.profileHeader, { borderBottomColor: tokens.borderHairline }]}>
        <View style={[styles.avatar, { backgroundColor: tokens.accentSoftTint, borderColor: tokens.borderHairline }]}>
          <Text style={[styles.avatarText, { color: tokens.accentPrimary }]}>
            {(user?.name || user?.email || 'U').substring(0, 2).toUpperCase()}
          </Text>
        </View>
        <Text style={[styles.userName, { color: tokens.textPrimary }]}>{user?.name || 'ClubHub Explorer'}</Text>
        <Text style={[styles.userEmail, { color: tokens.textSecondary }]}>{user?.email}</Text>
        {Boolean(user?.edu_email) ? (
          <View style={[styles.eduBadge, { backgroundColor: tokens.accentSoftTint, borderColor: tokens.borderHairline }]}>
            <Ionicons name="school-outline" size={13} color={tokens.accentPrimary} />
            <Text style={[styles.eduBadgeText, { color: tokens.accentPrimary }]}>{user.edu_email}</Text>
          </View>
        ) : null}
      </View>

      {/* Profile / Settings In-Screen Tab Selector */}
      <View style={[styles.profileTabBar, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
        <TouchableOpacity
          style={[
            styles.profileTabBtn,
            activeTab === 'profile' && { backgroundColor: tokens.accentPrimary },
          ]}
          onPress={() => setActiveTab('profile')}
          activeOpacity={0.8}
        >
          <Ionicons
            name="person-outline"
            size={16}
            color={activeTab === 'profile' ? tokens.accentOnPrimary : tokens.textSecondary}
          />
          <Text
            style={[
              styles.profileTabBtnText,
              { color: activeTab === 'profile' ? tokens.accentOnPrimary : tokens.textSecondary },
              activeTab === 'profile' && styles.profileTabBtnTextActive,
            ]}
          >
            Profile
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.profileTabBtn,
            activeTab === 'settings' && { backgroundColor: tokens.accentPrimary },
          ]}
          onPress={() => setActiveTab('settings')}
          activeOpacity={0.8}
        >
          <Ionicons
            name="settings-outline"
            size={16}
            color={activeTab === 'settings' ? tokens.accentOnPrimary : tokens.textSecondary}
          />
          <Text
            style={[
              styles.profileTabBtnText,
              { color: activeTab === 'settings' ? tokens.accentOnPrimary : tokens.textSecondary },
              activeTab === 'settings' && styles.profileTabBtnTextActive,
            ]}
          >
            Settings
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'profile' ? (
        <>
          {/* Hub Switcher Row */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: tokens.textSecondary }]}>Active Hub</Text>
            <TouchableOpacity
              style={[styles.cardRow, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
              activeOpacity={0.8}
              onPress={() => setShowHubModal(true)}
            >
              <View style={styles.cardRowLeft}>
                <View style={[styles.iconCircle, { backgroundColor: tokens.accentSoftTint }]}>
                  <Ionicons name="business-outline" size={20} color={tokens.accentPrimary} />
                </View>
                <View>
                  <Text style={[styles.cardRowTitle, { color: tokens.textPrimary }]}>{currentHub?.name || 'Boston University'}</Text>
                  <Text style={[styles.cardRowSubtitle, { color: tokens.textSecondary }]}>
                    {currentHub?.type === 'university' ? 'Campus Hub' : 'City Hub'} • Tap to switch
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={tokens.textMuted} />
            </TouchableOpacity>
          </View>

          {/* 1-TAP CALENDAR SYNC FEED */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: tokens.textSecondary }]}>Calendar Sync</Text>
            <View style={[styles.syncCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
              <View style={styles.syncHeader}>
                <View style={[styles.syncIconContainer, { backgroundColor: tokens.accentSoftTint }]}>
                  <Ionicons name="calendar-outline" size={22} color={tokens.accentPrimary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.syncTitle, { color: tokens.textPrimary }]}>Live iCal Feed</Text>
                  <Text style={[styles.syncSubtitle, { color: tokens.textSecondary }]}>
                    Syncs all your RSVPs and followed club events automatically.
                  </Text>
                </View>
              </View>

              <View style={[styles.urlBox, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}>
                <Text style={[styles.urlText, { color: tokens.textSecondary }]} numberOfLines={1} ellipsizeMode="middle">
                  {syncUrl || 'Generating feed URL...'}
                </Text>
              </View>

              <View style={styles.syncActions}>
                <TouchableOpacity
                  style={[styles.syncBtnPrimary, { backgroundColor: tokens.accentPrimary }]}
                  onPress={handleOpenCalendar}
                  activeOpacity={0.8}
                >
                  <Ionicons name="cloud-download-outline" size={16} color={tokens.accentOnPrimary} />
                  <Text style={[styles.syncBtnPrimaryText, { color: tokens.accentOnPrimary }]}>Subscribe on Device</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.syncBtnSecondary, { borderColor: tokens.borderHairline, backgroundColor: tokens.bgElevated }]}
                  onPress={handleCopyFeed}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={copied ? 'checkmark' : 'copy-outline'}
                    size={16}
                    color={tokens.accentPrimary}
                  />
                  <Text style={[styles.syncBtnSecondaryText, { color: tokens.textPrimary }]}>
                    {copied ? 'Copied' : 'Share URL'}
                  </Text>
                </TouchableOpacity>
              </View>
              <Text style={[styles.syncDisclosures, { color: tokens.textSecondary }]}>
                Continuous Subscription: Synchronizes RSVP&apos;d events continuously to your calendar app. Free campus tier ($0.00). Cancel or revoke anytime in Danger Zone.
              </Text>
            </View>
          </View>

          {/* WEB STUDIO DESKTOP QR LOGIN */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: tokens.textSecondary }]}>Officer Tools</Text>
            <TouchableOpacity
              style={[styles.cardRow, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
              activeOpacity={0.8}
              onPress={() => router.push('/qr-scanner')}
            >
              <View style={styles.cardRowLeft}>
                <View style={[styles.iconCircle, { backgroundColor: tokens.accentSoftTint }]}>
                  <Ionicons name="qr-code-outline" size={20} color={tokens.accentPrimary} />
                </View>
                <View>
                  <Text style={[styles.cardRowTitle, { color: tokens.textPrimary }]}>Scan QR for Web Studio</Text>
                  <Text style={[styles.cardRowSubtitle, { color: tokens.textSecondary }]}>
                    Instantly sign in on your laptop browser
                  </Text>
                </View>
              </View>
              <Ionicons name="scan-outline" size={20} color={tokens.accentPrimary} />
            </TouchableOpacity>
          </View>

          {/* INTEREST TAGS */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderBetween}>
              <Text style={[styles.sectionTitle, { color: tokens.textSecondary }]}>Your Interests</Text>
              <TouchableOpacity onPress={() => router.push('/(onboarding)/interests')}>
                <Text style={[styles.editLink, { color: tokens.accentPrimary }]}>Edit</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.tagsContainer}>
              {user?.interest_tags && user.interest_tags.length > 0 ? (
                user.interest_tags.map((tag, idx) => (
                  <View key={idx} style={[styles.tagBadge, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
                    <Text style={[styles.tagText, { color: tokens.textSecondary }]}>#{tag}</Text>
                  </View>
                ))
              ) : (
                <Text style={[styles.noTagsText, { color: tokens.textSecondary }]}>No interests selected. Tap Edit to personalize.</Text>
              )}
            </View>
          </View>

          {/* SIGN OUT */}
          <View style={styles.section}>
            <TouchableOpacity
              style={[styles.signOutBtn, { backgroundColor: tokens.statusDestructiveTint, borderColor: tokens.statusDestructive }]}
              onPress={handleSignOut}
              activeOpacity={0.8}
            >
              <Ionicons name="log-out-outline" size={18} color={tokens.statusDestructive} />
              <Text style={[styles.signOutBtnText, { color: tokens.statusDestructive }]}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <>
          {/* APP PREFERENCES */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderBetween}>
              <Text style={[styles.sectionTitle, { color: tokens.textSecondary }]}>Preferences</Text>
              <View style={[styles.savedBadge, { borderColor: tokens.borderHairline, backgroundColor: tokens.accentSoftTint }]}>
                <Text style={[styles.savedBadgeText, { color: tokens.accentPrimary }]}>Saved</Text>
              </View>
            </View>

            <View style={[styles.settingsCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
              {/* Low-profile Appearance Section */}
              <View style={styles.settingItem}>
                <View style={styles.settingLabelRow}>
                  <Ionicons name="contrast-outline" size={17} color={tokens.textSecondary} />
                  <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>Appearance</Text>
                </View>
                <Text style={[styles.settingSubtext, { color: tokens.textSecondary }]}>
                  Color mode and palette applied across your schedule
                </Text>

                {/* Color Mode Segmented Control */}
                <Text style={[styles.settingSubtext, { color: tokens.textSecondary, marginTop: 10, fontWeight: '500' }]}>
                  Color Mode
                </Text>
                <View style={[styles.segmentContainer, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}>
                  {(['system', 'light', 'dark'] as ColorModePreference[]).map((modeKey) => {
                    const active = colorMode === modeKey;
                    const label = modeKey.charAt(0).toUpperCase() + modeKey.slice(1);
                    return (
                      <TouchableOpacity
                        key={modeKey}
                        style={[
                          styles.segmentBtn,
                          active && { backgroundColor: tokens.accentPrimary },
                        ]}
                        onPress={() => setColorMode(modeKey)}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.segmentBtnText,
                            { color: active ? tokens.accentOnPrimary : tokens.textSecondary },
                            active && styles.segmentBtnTextActive,
                          ]}
                        >
                          {label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Theme Palette Swatch Rows */}
                <Text style={[styles.settingSubtext, { color: tokens.textSecondary, marginTop: 14, fontWeight: '500' }]}>
                  Theme Palette
                </Text>
                {(['botanical', 'coastal'] as ThemePaletteKey[]).map((pKey) => {
                  const meta = THEME_PALETTE_META[pKey];
                  const isSelected = palette === pKey;
                  return (
                    <TouchableOpacity
                      key={pKey}
                      style={[
                        styles.paletteRow,
                        {
                          backgroundColor: isSelected ? tokens.accentSoftTint : tokens.bgApp,
                          borderColor: isSelected ? tokens.accentPrimary : tokens.borderHairline,
                        },
                      ]}
                      onPress={() => setPalette(pKey)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.paletteRowLeft}>
                        <View style={styles.swatchGroup}>
                          {meta.swatches.map((hex, idx) => (
                            <View
                              key={idx}
                              style={[
                                styles.swatchDot,
                                { backgroundColor: hex, borderColor: tokens.borderHairline },
                              ]}
                            />
                          ))}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.paletteTitle, { color: tokens.textPrimary }]}>{meta.label}</Text>
                          <Text style={[styles.paletteSubtitle, { color: tokens.textSecondary }]}>{meta.name}</Text>
                        </View>
                      </View>
                      <Ionicons
                        name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                        size={18}
                        color={isSelected ? tokens.accentPrimary : tokens.textMuted}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Default Calendar View */}
              <View style={[styles.settingDivider, { backgroundColor: tokens.borderHairline }]} />
              <View style={styles.settingItem}>
                <View style={styles.settingLabelRow}>
                  <Ionicons name="calendar-outline" size={17} color={tokens.textSecondary} />
                  <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>Default Calendar View</Text>
                </View>
                <View style={[styles.segmentContainer, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}>
                  {(['agenda', 'week', 'month'] as const).map((viewKey) => {
                    const active = settings.defaultView === viewKey;
                    return (
                      <TouchableOpacity
                        key={viewKey}
                        style={[
                          styles.segmentBtn,
                          active && { backgroundColor: tokens.accentPrimary },
                        ]}
                        onPress={() => handleUpdateSetting({ defaultView: viewKey })}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.segmentBtnText,
                            { color: active ? tokens.accentOnPrimary : tokens.textSecondary },
                            active && styles.segmentBtnTextActive,
                          ]}
                        >
                          {viewKey.charAt(0).toUpperCase() + viewKey.slice(1)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Default Filter */}
              <View style={[styles.settingDivider, { backgroundColor: tokens.borderHairline }]} />
              <View style={styles.settingItem}>
                <View style={styles.settingLabelRow}>
                  <Ionicons name="filter-outline" size={17} color={tokens.textSecondary} />
                  <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>Default Schedule Filter</Text>
                </View>
                <View style={[styles.segmentContainer, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}>
                  <TouchableOpacity
                    style={[
                      styles.segmentBtn,
                      settings.defaultFilter === 'all_followed' && { backgroundColor: tokens.accentPrimary },
                    ]}
                    onPress={() => handleUpdateSetting({ defaultFilter: 'all_followed' })}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.segmentBtnText,
                        { color: settings.defaultFilter === 'all_followed' ? tokens.accentOnPrimary : tokens.textSecondary },
                        settings.defaultFilter === 'all_followed' && styles.segmentBtnTextActive,
                      ]}
                    >
                      All Followed
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.segmentBtn,
                      settings.defaultFilter === 'my_schedule' && { backgroundColor: tokens.accentPrimary },
                    ]}
                    onPress={() => handleUpdateSetting({ defaultFilter: 'my_schedule' })}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.segmentBtnText,
                        { color: settings.defaultFilter === 'my_schedule' ? tokens.accentOnPrimary : tokens.textSecondary },
                        settings.defaultFilter === 'my_schedule' && styles.segmentBtnTextActive,
                      ]}
                    >
                      My Schedule
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Day-of Announcements Switch */}
              <View style={[styles.settingDivider, { backgroundColor: tokens.borderHairline }]} />
              <View style={styles.settingSwitchRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <View style={styles.settingLabelRow}>
                    <Ionicons name="notifications-outline" size={17} color={tokens.textSecondary} />
                    <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>Day-of Announcements</Text>
                  </View>
                  <Text style={[styles.settingSubtext, { color: tokens.textSecondary }]}>
                    Receive urgent push updates and room changes on event days
                  </Text>
                </View>
                <Switch
                  value={Boolean(settings.dayOfAnnouncements)}
                  onValueChange={(val) => handleUpdateSetting({ dayOfAnnouncements: val })}
                  trackColor={{ false: tokens.borderHairline, true: tokens.accentPrimary }}
                  thumbColor={Boolean(settings.dayOfAnnouncements) ? tokens.accentOnPrimary : tokens.textSecondary}
                />
              </View>

              {/* Event Reminders */}
              <View style={[styles.settingDivider, { backgroundColor: tokens.borderHairline }]} />
              <View style={styles.settingItem}>
                <View style={styles.settingLabelRow}>
                  <Ionicons name="alarm-outline" size={17} color={tokens.textSecondary} />
                  <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>Event Reminders</Text>
                </View>
                <Text style={[styles.settingSubtext, { color: tokens.textSecondary }]}>Notification lead time for your RSVPs</Text>
                <View style={[styles.segmentContainer, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline, marginTop: 8 }]}>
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
                          active && { backgroundColor: tokens.accentPrimary },
                        ]}
                        onPress={() => handleUpdateSetting({ eventReminders: opt.key })}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.segmentBtnText,
                            { color: active ? tokens.accentOnPrimary : tokens.textSecondary },
                            active && styles.segmentBtnTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Privacy: Public Attendee Roster */}
              <View style={[styles.settingDivider, { backgroundColor: tokens.borderHairline }]} />
              <View style={styles.settingSwitchRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <View style={styles.settingLabelRow}>
                    <Ionicons name="eye-outline" size={17} color={tokens.textSecondary} />
                    <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>Public Attendee Roster</Text>
                  </View>
                  <Text style={[styles.settingSubtext, { color: tokens.textSecondary }]}>
                    Show your name & avatar in attendee lists for events you attend
                  </Text>
                </View>
                <Switch
                  value={Boolean(settings.showOnPublicRoster)}
                  onValueChange={(val) => handleUpdateSetting({ showOnPublicRoster: val })}
                  trackColor={{ false: tokens.borderHairline, true: tokens.accentPrimary }}
                  thumbColor={Boolean(settings.showOnPublicRoster) ? tokens.accentOnPrimary : tokens.textSecondary}
                />
              </View>
            </View>
          </View>

          {/* SIGN OUT */}
          <View style={styles.section}>
            <TouchableOpacity
              style={[styles.signOutBtn, { backgroundColor: tokens.statusDestructiveTint, borderColor: tokens.statusDestructive }]}
              onPress={handleSignOut}
              activeOpacity={0.8}
            >
              <Ionicons name="log-out-outline" size={18} color={tokens.statusDestructive} />
              <Text style={[styles.signOutBtnText, { color: tokens.statusDestructive }]}>Sign Out</Text>
            </TouchableOpacity>
          </View>

          {/* DANGER ZONE: ACCOUNT DELETION */}
          <View style={styles.section}>
            <View style={[styles.dangerZoneCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
              <View style={styles.dangerHeaderRow}>
                <Ionicons name="warning-outline" size={20} color={tokens.statusDestructive} />
                <Text style={[styles.dangerTitle, { color: tokens.statusDestructive }]}>Danger Zone</Text>
              </View>
              <Text style={[styles.dangerDescription, { color: tokens.textSecondary }]}>
                Permanently delete your ClubHub account, cancel all event RSVPs, revoke your digital passes, and remove club memberships.
              </Text>
              <TouchableOpacity
                style={[styles.deleteAccountBtn, { backgroundColor: tokens.statusDestructiveTint, borderColor: tokens.statusDestructive }]}
                onPress={() => {
                  setDeleteConfirmationInput('');
                  setDeleteError(null);
                  setShowDeleteModal(true);
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="trash-outline" size={18} color={tokens.statusDestructive} />
                <Text style={[styles.deleteAccountBtnText, { color: tokens.statusDestructive }]}>Delete Account & Data</Text>
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}

      <Text style={[styles.versionText, { color: tokens.textMuted }]}>ClubHub Mobile v1.0.0 (Build 42)</Text>

      {/* Hub Switcher Modal */}
      <Modal
        visible={showHubModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowHubModal(false)}
      >
        <View style={[styles.modalOverlay, isTablet && styles.modalOverlayTablet]}>
          <View style={[styles.modalContent, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }, isTablet && styles.modalContentTablet]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: tokens.textPrimary }]}>Select Campus Hub</Text>
              <TouchableOpacity onPress={() => setShowHubModal(false)}>
                <Ionicons name="close" size={22} color={tokens.textSecondary} />
              </TouchableOpacity>
            </View>

            {loadingHubs && hubs.length === 0 ? (
              <View style={styles.hubLoadingBox}>
                <ActivityIndicator size="small" color={tokens.accentPrimary} />
                <Text style={[styles.hubLoadingText, { color: tokens.textSecondary }]}>Loading campus hubs...</Text>
              </View>
            ) : hubs.length === 0 ? (
              <View style={styles.hubLoadingBox}>
                <Text style={[styles.hubLoadingText, { color: tokens.textSecondary }]}>Could not load campus hubs.</Text>
                <TouchableOpacity
                  style={[styles.retryBtn, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}
                  onPress={loadHubs}
                  activeOpacity={0.8}
                >
                  <Ionicons name="refresh" size={14} color={tokens.accentPrimary} />
                  <Text style={[styles.retryBtnText, { color: tokens.accentPrimary }]}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : (
              hubs.map((hub) => {
                const isSelected = hub.id === currentHub?.id;
                return (
                  <TouchableOpacity
                    key={hub.id}
                    style={[
                      styles.hubOption,
                      {
                        backgroundColor: isSelected ? tokens.accentSoftTint : tokens.bgApp,
                        borderColor: isSelected ? tokens.accentPrimary : tokens.borderHairline,
                      },
                    ]}
                    onPress={() => handleSelectHub(hub.id)}
                  >
                    <View>
                      <Text
                        style={[
                          styles.hubOptionName,
                          { color: isSelected ? tokens.accentPrimary : tokens.textPrimary },
                          isSelected && { fontWeight: '700' },
                        ]}
                      >
                        {hub.name}
                      </Text>
                      <Text style={[styles.hubOptionDomain, { color: tokens.textSecondary }]}>{hub.email_domain || hub.slug}</Text>
                    </View>
                    {isSelected && <Ionicons name="checkmark" size={20} color={tokens.accentPrimary} />}
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </View>
      </Modal>

      {/* Account Deletion Modal */}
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
          <View style={[styles.deleteModalContent, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }, isTablet && styles.modalContentTablet]}>
            <View style={styles.deleteModalHeader}>
              <View style={styles.deleteModalHeaderLeft}>
                <View style={[styles.deleteShieldIcon, { backgroundColor: tokens.statusDestructiveTint }]}>
                  <Ionicons name="shield-outline" size={22} color={tokens.statusDestructive} />
                </View>
                <View>
                  <Text style={[styles.deleteModalTitle, { color: tokens.textPrimary }]}>Delete Account</Text>
                  <Text style={[styles.deleteModalSubtitle, { color: tokens.statusDestructive }]}>Irreversible destructive action</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setShowDeleteModal(false)}
                disabled={isDeleting}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color={tokens.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={[styles.consequencesCard, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}>
              <Text style={[styles.consequencesHeading, { color: tokens.textPrimary }]}>You are about to permanently delete:</Text>
              <View style={styles.consequenceItem}>
                <Ionicons name="close-circle-outline" size={16} color={tokens.statusDestructive} />
                <Text style={[styles.consequenceText, { color: tokens.textSecondary }]}>All event RSVPs (Going & Interested) canceled</Text>
              </View>
              <View style={styles.consequenceItem}>
                <Ionicons name="close-circle-outline" size={16} color={tokens.statusDestructive} />
                <Text style={[styles.consequenceText, { color: tokens.textSecondary }]}>Digital check-in passes and QR codes invalidated</Text>
              </View>
              <View style={styles.consequenceItem}>
                <Ionicons name="close-circle-outline" size={16} color={tokens.statusDestructive} />
                <Text style={[styles.consequenceText, { color: tokens.textSecondary }]}>Live calendar sync feed token revoked</Text>
              </View>
              <View style={styles.consequenceItem}>
                <Ionicons name="close-circle-outline" size={16} color={tokens.statusDestructive} />
                <Text style={[styles.consequenceText, { color: tokens.textSecondary }]}>All club memberships and officer roles removed</Text>
              </View>
            </View>

            <Text style={[styles.confirmationInstruction, { color: tokens.textSecondary }]}>
              To confirm deletion, type <Text style={[styles.boldConfirmationTarget, { color: tokens.textPrimary }]}>delete my account</Text> below:
            </Text>

            <TextInput
              style={[styles.confirmationInput, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline, color: tokens.textPrimary }]}
              value={deleteConfirmationInput}
              onChangeText={setDeleteConfirmationInput}
              placeholder='Type "delete my account"'
              placeholderTextColor={tokens.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isDeleting}
            />

            {Boolean(deleteError) ? (
              <View style={[styles.deleteErrorBox, { backgroundColor: tokens.statusDestructiveTint }]}>
                <Ionicons name="alert-circle" size={16} color={tokens.statusDestructive} />
                <Text style={[styles.deleteErrorText, { color: tokens.statusDestructive }]}>{deleteError}</Text>
              </View>
            ) : null}

            <View style={styles.deleteModalActions}>
              <TouchableOpacity
                style={[styles.cancelBtn, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}
                onPress={() => setShowDeleteModal(false)}
                disabled={isDeleting}
                activeOpacity={0.8}
              >
                <Text style={[styles.cancelBtnText, { color: tokens.textPrimary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.confirmDeleteBtn,
                  { backgroundColor: tokens.statusDestructive },
                  !isDeleteAllowed && styles.confirmDeleteBtnDisabled,
                ]}
                onPress={handleConfirmDelete}
                disabled={!isDeleteAllowed || isDeleting}
                activeOpacity={0.8}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color={tokens.accentOnPrimary} />
                ) : (
                  <>
                    <Ionicons name="trash-outline" size={16} color={tokens.accentOnPrimary} />
                    <Text style={[styles.confirmDeleteBtnText, { color: tokens.accentOnPrimary }]}>Delete Permanently</Text>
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
