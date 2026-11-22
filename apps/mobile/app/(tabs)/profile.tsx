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
  AppSettings,
  ACCENT_COLOR_OPTIONS,
  THEME_SCHEMES,
  ThemeSchemeKey,
} from '../../lib/storage';
import { useAppTheme } from '../../lib/theme-context';
import { profileStyles as styles, theme } from '../../assets/styles';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, refreshUser, isLoading } = useAuth();
  const {
    scheme,
    accentColor,
    setScheme,
    setAccentColor,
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

  // Tablet Viewport
  const { width: windowWidth } = useWindowDimensions();
  const isTablet = windowWidth >= 768;

  // GitHub-style Danger Zone Deletion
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
      await Promise.all([
        refreshUser(),
        loadHubs(),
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

  const primaryColor = accentColor || scheme.primary;

  if (isLoading && !user) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: scheme.background }]}>
        <ActivityIndicator size="large" color={primaryColor} />
        <Text style={[styles.loadingText, { color: scheme.textSecondary }]}>Loading your ClubHub profile...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: scheme.background }]}>
        <Ionicons name="person-circle-outline" size={64} color={scheme.textMuted} />
        <Text style={[styles.unauthTitle, { color: scheme.text }]}>Not Signed In</Text>
        <Text style={[styles.unauthSubtitle, { color: scheme.textSecondary }]}>
          Sign in to synchronize your campus events, club memberships, and calendar passes.
        </Text>
        <TouchableOpacity
          style={[styles.signInButton, { backgroundColor: primaryColor }]}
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
      style={[styles.container, { backgroundColor: scheme.background }]}
      contentContainerStyle={[styles.content, isTablet && styles.contentTablet]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={primaryColor}
          colors={[primaryColor]}
        />
      }
    >
      {/* User Header Card */}
      <View style={styles.profileHeader}>
        <View style={[styles.avatar, { backgroundColor: scheme.surface, borderColor: primaryColor }]}>
          <Text style={[styles.avatarText, { color: primaryColor }]}>
            {(user?.name || user?.email || 'U').substring(0, 2).toUpperCase()}
          </Text>
        </View>
        <Text style={[styles.userName, { color: scheme.text }]}>{user?.name || 'ClubHub Explorer'}</Text>
        <Text style={[styles.userEmail, { color: scheme.textSecondary }]}>{user?.email}</Text>
        {Boolean(user?.edu_email) ? (
          <View style={[styles.eduBadge, { backgroundColor: scheme.badgeBg, borderColor: scheme.badgeText }]}>
            <Ionicons name="school" size={13} color={scheme.badgeText} />
            <Text style={[styles.eduBadgeText, { color: scheme.badgeText }]}>{user.edu_email}</Text>
          </View>
        ) : null}
      </View>

      {/* Profile / Settings In-Screen Tab Selector */}
      <View style={[styles.profileTabBar, { backgroundColor: scheme.surface, borderColor: scheme.border }]}>
        <TouchableOpacity
          style={[
            styles.profileTabBtn,
            activeTab === 'profile' && [
              styles.profileTabBtnActive,
              { backgroundColor: primaryColor },
            ],
          ]}
          onPress={() => setActiveTab('profile')}
          activeOpacity={0.8}
        >
          <Ionicons
            name="person-outline"
            size={16}
            color={activeTab === 'profile' ? '#FFFFFF' : scheme.textSecondary}
          />
          <Text
            style={[
              styles.profileTabBtnText,
              { color: scheme.textSecondary },
              activeTab === 'profile' && styles.profileTabBtnTextActive,
            ]}
          >
            Profile
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.profileTabBtn,
            activeTab === 'settings' && [
              styles.profileTabBtnActive,
              { backgroundColor: primaryColor },
            ],
          ]}
          onPress={() => setActiveTab('settings')}
          activeOpacity={0.8}
        >
          <Ionicons
            name="settings-outline"
            size={16}
            color={activeTab === 'settings' ? '#FFFFFF' : scheme.textSecondary}
          />
          <Text
            style={[
              styles.profileTabBtnText,
              { color: scheme.textSecondary },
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
            <Text style={[styles.sectionTitle, { color: scheme.text }]}>Active Hub</Text>
            <TouchableOpacity
              style={[styles.cardRow, { backgroundColor: scheme.surface, borderColor: scheme.border }]}
              activeOpacity={0.8}
              onPress={() => setShowHubModal(true)}
            >
              <View style={styles.cardRowLeft}>
                <View style={[styles.iconCircle, { backgroundColor: `${primaryColor}20` }]}>
                  <Ionicons name="business" size={20} color={primaryColor} />
                </View>
                <View>
                  <Text style={[styles.cardRowTitle, { color: scheme.text }]}>{currentHub?.name || 'Boston University'}</Text>
                  <Text style={[styles.cardRowSubtitle, { color: scheme.textSecondary }]}>
                    {currentHub?.type === 'university' ? 'Campus Hub' : 'City Hub'} • Tap to switch
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={scheme.textMuted} />
            </TouchableOpacity>
          </View>

          {/* 1-TAP CALENDAR SYNC FEED */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: scheme.text }]}>Calendar Sync</Text>
            <View style={[styles.syncCard, { backgroundColor: scheme.surface, borderColor: scheme.border }]}>
              <View style={styles.syncHeader}>
                <View style={[styles.syncIconContainer, { backgroundColor: `${primaryColor}20` }]}>
                  <Ionicons name="calendar" size={24} color={primaryColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.syncTitle, { color: scheme.text }]}>Live iCal Feed</Text>
                  <Text style={[styles.syncSubtitle, { color: scheme.textSecondary }]}>
                    Syncs all your RSVPs and followed club events automatically.
                  </Text>
                </View>
              </View>

              <View style={[styles.urlBox, { backgroundColor: scheme.background, borderColor: scheme.border }]}>
                <Text style={[styles.urlText, { color: scheme.textSecondary }]} numberOfLines={1} ellipsizeMode="middle">
                  {syncUrl || 'Generating feed URL...'}
                </Text>
              </View>

              <View style={styles.syncActions}>
                <TouchableOpacity
                  style={[styles.syncBtnPrimary, { backgroundColor: primaryColor }]}
                  onPress={handleOpenCalendar}
                  activeOpacity={0.8}
                >
                  <Ionicons name="cloud-download-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.syncBtnPrimaryText}>Subscribe on Device</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.syncBtnSecondary, { borderColor: scheme.border, backgroundColor: scheme.background }]}
                  onPress={handleCopyFeed}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={copied ? 'checkmark' : 'copy-outline'}
                    size={16}
                    color={primaryColor}
                  />
                  <Text style={[styles.syncBtnSecondaryText, { color: scheme.text }]}>
                    {copied ? 'Copied' : 'Share URL'}
                  </Text>
                </TouchableOpacity>
              </View>
              {/* Continuous Subscription Disclosure (FTC & California ARL) */}
              <Text style={[styles.syncDisclosures, { color: scheme.textMuted }]}>
                Continuous Subscription: Synchronizes RSVP'd events continuously to your calendar app. Free campus tier ($0.00). Cancel or revoke anytime in Danger Zone.
              </Text>
            </View>
          </View>

          {/* WEB STUDIO DESKTOP QR LOGIN */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: scheme.text }]}>Officer Tools</Text>
            <TouchableOpacity
              style={[styles.cardRow, { backgroundColor: scheme.surface, borderColor: scheme.border }]}
              activeOpacity={0.8}
              onPress={() => router.push('/qr-scanner')}
            >
              <View style={styles.cardRowLeft}>
                <View style={[styles.iconCircle, { backgroundColor: `${primaryColor}20` }]}>
                  <Ionicons name="qr-code-outline" size={20} color={primaryColor} />
                </View>
                <View>
                  <Text style={[styles.cardRowTitle, { color: scheme.text }]}>Scan QR for Web Studio</Text>
                  <Text style={[styles.cardRowSubtitle, { color: scheme.textSecondary }]}>
                    Instantly sign in on your laptop browser
                  </Text>
                </View>
              </View>
              <Ionicons name="scan-outline" size={20} color={primaryColor} />
            </TouchableOpacity>
          </View>

          {/* INTEREST TAGS */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderBetween}>
              <Text style={[styles.sectionTitle, { color: scheme.text }]}>Your Interests</Text>
              <TouchableOpacity onPress={() => router.push('/(onboarding)/interests')}>
                <Text style={[styles.editLink, { color: primaryColor }]}>Edit</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.tagsContainer}>
              {user?.interest_tags && user.interest_tags.length > 0 ? (
                user.interest_tags.map((tag, idx) => (
                  <View key={idx} style={[styles.tagBadge, { backgroundColor: scheme.surface, borderColor: scheme.border }]}>
                    <Text style={[styles.tagText, { color: scheme.accent }]}>#{tag}</Text>
                  </View>
                ))
              ) : (
                <Text style={[styles.noTagsText, { color: scheme.textMuted }]}>No interests selected. Tap Edit to personalize.</Text>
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
        </>
      ) : (
        <>
          {/* APP CUSTOMIZATION & PREFERENCES */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderBetween}>
              <Text style={[styles.sectionTitle, { color: scheme.text }]}>App Preferences & Customization</Text>
              <View style={[styles.savedBadge, { borderColor: primaryColor }]}>
                <Text style={[styles.savedBadgeText, { color: primaryColor }]}>Saved</Text>
              </View>
            </View>

            <View style={[styles.settingsCard, { backgroundColor: scheme.surface, borderColor: scheme.border }]}>
              {/* Campus Color Scheme Presets */}
              <View style={styles.settingItem}>
                <View style={styles.settingLabelRow}>
                  <Ionicons name="color-filter-outline" size={18} color={primaryColor} />
                  <Text style={[styles.settingLabel, { color: scheme.text }]}>Campus Theme Schemes</Text>
                </View>
                <Text style={[styles.settingSubtext, { color: scheme.textSecondary }]}>
                  Curated palettes optimized for student focus, reading, creativity, and competition
                </Text>

                <View style={{ marginTop: 12 }}>
                  {(Object.keys(THEME_SCHEMES) as ThemeSchemeKey[]).map((sKey) => {
                    const s = THEME_SCHEMES[sKey];
                    const isSelected = (settings.themeScheme || 'modern_stem') === sKey;
                    return (
                      <TouchableOpacity
                        key={sKey}
                        style={[
                          styles.schemeCard,
                          { backgroundColor: scheme.surface, borderColor: scheme.border },
                          isSelected && [
                            styles.schemeCardActive,
                            { borderColor: s.primary, backgroundColor: `${s.primary}18` },
                          ],
                        ]}
                        onPress={() => setScheme(sKey)}
                        activeOpacity={0.85}
                      >
                        <View style={styles.schemeHeaderRow}>
                          <View style={styles.schemeTitleLeft}>
                            <Ionicons
                              name={s.icon as any}
                              size={18}
                              color={isSelected ? s.primary : scheme.textSecondary}
                            />
                            <Text style={[styles.schemeName, { color: scheme.text }]}>{s.name}</Text>
                          </View>
                          <Ionicons
                            name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                            size={18}
                            color={isSelected ? s.primary : scheme.textMuted}
                          />
                        </View>

                        <Text
                          style={[
                            styles.schemeTagline,
                            { color: isSelected ? s.primary : scheme.textSecondary },
                          ]}
                        >
                          {s.tagline}
                        </Text>
                        <Text style={[styles.schemeDescription, { color: scheme.textSecondary }]}>{s.description}</Text>

                        <View style={styles.schemeSwatchesRow}>
                          {s.swatches.map((colorHex, sIdx) => (
                            <View
                              key={sIdx}
                              style={[styles.schemeSwatch, { backgroundColor: colorHex }]}
                            />
                          ))}
                          <Text style={[styles.schemeSwatchLabel, { color: scheme.textSecondary }]}>
                            {sKey === 'scholarly'
                              ? 'Navy • Gold • Off-White'
                              : sKey === 'modern_stem'
                              ? 'Slate • Blue • Mint'
                              : sKey === 'creative'
                              ? 'Charcoal • Terracotta • Cream'
                              : 'Royal Blue • Orange • Gray'}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Accent Color Override */}
              <View style={[styles.settingDivider, { backgroundColor: scheme.border }]} />
              <View style={styles.settingItem}>
                <View style={styles.settingLabelRow}>
                  <Ionicons name="color-palette-outline" size={18} color={primaryColor} />
                  <Text style={[styles.settingLabel, { color: scheme.text }]}>Custom Accent Swatches</Text>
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
                        onPress={() => setAccentColor(c.hex)}
                        activeOpacity={0.8}
                      >
                        {isSelected && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Default Calendar View */}
              <View style={[styles.settingDivider, { backgroundColor: scheme.border }]} />
              <View style={styles.settingItem}>
                <View style={styles.settingLabelRow}>
                  <Ionicons name="calendar-outline" size={18} color={scheme.textSecondary} />
                  <Text style={[styles.settingLabel, { color: scheme.text }]}>Default Calendar View</Text>
                </View>
                <View style={[styles.segmentContainer, { backgroundColor: scheme.background, borderColor: scheme.border }]}>
                  {(['agenda', 'week', 'month'] as const).map((viewKey) => {
                    const active = settings.defaultView === viewKey;
                    return (
                      <TouchableOpacity
                        key={viewKey}
                        style={[
                          styles.segmentBtn,
                          active && { backgroundColor: primaryColor },
                        ]}
                        onPress={() => handleUpdateSetting({ defaultView: viewKey })}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.segmentBtnText, { color: scheme.textSecondary }, active && styles.segmentBtnTextActive]}>
                          {viewKey.charAt(0).toUpperCase() + viewKey.slice(1)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Default Filter */}
              <View style={[styles.settingDivider, { backgroundColor: scheme.border }]} />
              <View style={styles.settingItem}>
                <View style={styles.settingLabelRow}>
                  <Ionicons name="filter-outline" size={18} color={scheme.textSecondary} />
                  <Text style={[styles.settingLabel, { color: scheme.text }]}>Default Schedule Filter</Text>
                </View>
                <View style={[styles.segmentContainer, { backgroundColor: scheme.background, borderColor: scheme.border }]}>
                  <TouchableOpacity
                    style={[
                      styles.segmentBtn,
                      settings.defaultFilter === 'all_followed' && { backgroundColor: primaryColor },
                    ]}
                    onPress={() => handleUpdateSetting({ defaultFilter: 'all_followed' })}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.segmentBtnText,
                        { color: scheme.textSecondary },
                        settings.defaultFilter === 'all_followed' && styles.segmentBtnTextActive,
                      ]}
                    >
                      All Followed
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.segmentBtn,
                      settings.defaultFilter === 'my_schedule' && { backgroundColor: primaryColor },
                    ]}
                    onPress={() => handleUpdateSetting({ defaultFilter: 'my_schedule' })}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.segmentBtnText,
                        { color: scheme.textSecondary },
                        settings.defaultFilter === 'my_schedule' && styles.segmentBtnTextActive,
                      ]}
                    >
                      My Schedule
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Day-of Announcements Switch */}
              <View style={[styles.settingDivider, { backgroundColor: scheme.border }]} />
              <View style={styles.settingSwitchRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <View style={styles.settingLabelRow}>
                    <Ionicons name="notifications-outline" size={18} color={scheme.textSecondary} />
                    <Text style={[styles.settingLabel, { color: scheme.text }]}>Day-of Announcements</Text>
                  </View>
                  <Text style={[styles.settingSubtext, { color: scheme.textSecondary }]}>
                    Receive urgent push updates and room changes on event days
                  </Text>
                </View>
                <Switch
                  value={Boolean(settings.dayOfAnnouncements)}
                  onValueChange={(val) => handleUpdateSetting({ dayOfAnnouncements: val })}
                  trackColor={{ false: scheme.border, true: primaryColor }}
                  thumbColor={Boolean(settings.dayOfAnnouncements) ? '#FFFFFF' : scheme.textSecondary}
                />
              </View>

              {/* Event Reminders */}
              <View style={[styles.settingDivider, { backgroundColor: scheme.border }]} />
              <View style={styles.settingItem}>
                <View style={styles.settingLabelRow}>
                  <Ionicons name="alarm-outline" size={18} color={scheme.textSecondary} />
                  <Text style={[styles.settingLabel, { color: scheme.text }]}>Event Reminders</Text>
                </View>
                <Text style={[styles.settingSubtext, { color: scheme.textSecondary }]}>Notification lead time for your RSVPs</Text>
                <View style={[styles.segmentContainer, { backgroundColor: scheme.background, borderColor: scheme.border, marginTop: 8 }]}>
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
                          active && { backgroundColor: primaryColor },
                        ]}
                        onPress={() => handleUpdateSetting({ eventReminders: opt.key })}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.segmentBtnText, { color: scheme.textSecondary }, active && styles.segmentBtnTextActive]}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Privacy: Public Attendee Roster */}
              <View style={[styles.settingDivider, { backgroundColor: scheme.border }]} />
              <View style={styles.settingSwitchRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <View style={styles.settingLabelRow}>
                    <Ionicons name="eye-outline" size={18} color={scheme.textSecondary} />
                    <Text style={[styles.settingLabel, { color: scheme.text }]}>Public Attendee Roster</Text>
                  </View>
                  <Text style={[styles.settingSubtext, { color: scheme.textSecondary }]}>
                    Show your name & avatar in attendee lists for events you attend
                  </Text>
                </View>
                <Switch
                  value={Boolean(settings.showOnPublicRoster)}
                  onValueChange={(val) => handleUpdateSetting({ showOnPublicRoster: val })}
                  trackColor={{ false: scheme.border, true: primaryColor }}
                  thumbColor={Boolean(settings.showOnPublicRoster) ? '#FFFFFF' : scheme.textSecondary}
                />
              </View>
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
            <View style={[styles.dangerZoneCard, { backgroundColor: scheme.surface, borderColor: scheme.border }]}>
              <View style={styles.dangerHeaderRow}>
                <Ionicons name="warning-outline" size={20} color="#EF4444" />
                <Text style={[styles.dangerTitle, { color: scheme.text }]}>Danger Zone</Text>
              </View>
              <Text style={[styles.dangerDescription, { color: scheme.textSecondary }]}>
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
        </>
      )}

      <Text style={[styles.versionText, { color: scheme.textMuted }]}>ClubHub Mobile v1.0.0 (Build 42)</Text>

      {/* Hub Switcher Modal */}
      <Modal
        visible={showHubModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowHubModal(false)}
      >
        <View style={[styles.modalOverlay, isTablet && styles.modalOverlayTablet]}>
          <View style={[styles.modalContent, { backgroundColor: scheme.surface, borderColor: scheme.border }, isTablet && styles.modalContentTablet]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: scheme.text }]}>Select Campus Hub</Text>
              <TouchableOpacity onPress={() => setShowHubModal(false)}>
                <Ionicons name="close" size={22} color={scheme.textSecondary} />
              </TouchableOpacity>
            </View>

            {loadingHubs && hubs.length === 0 ? (
              <View style={styles.hubLoadingBox}>
                <ActivityIndicator size="small" color={primaryColor} />
                <Text style={[styles.hubLoadingText, { color: scheme.textSecondary }]}>Loading campus hubs...</Text>
              </View>
            ) : hubs.length === 0 ? (
              <View style={styles.hubLoadingBox}>
                <Text style={[styles.hubLoadingText, { color: scheme.textSecondary }]}>Could not load campus hubs.</Text>
                <TouchableOpacity style={styles.retryBtn} onPress={loadHubs} activeOpacity={0.8}>
                  <Ionicons name="refresh" size={14} color={primaryColor} />
                  <Text style={[styles.retryBtnText, { color: primaryColor }]}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : (
              hubs.map((hub) => {
                const isSelected = hub.id === currentHub?.id;
                return (
                  <TouchableOpacity
                    key={hub.id}
                    style={[styles.hubOption, { backgroundColor: scheme.background, borderColor: scheme.border }, isSelected && { borderColor: primaryColor }]}
                    onPress={() => handleSelectHub(hub.id)}
                  >
                    <View>
                      <Text style={[styles.hubOptionName, { color: scheme.text }, isSelected && { color: primaryColor, fontWeight: '700' }]}>
                        {hub.name}
                      </Text>
                      <Text style={[styles.hubOptionDomain, { color: scheme.textSecondary }]}>{hub.email_domain || hub.slug}</Text>
                    </View>
                    {isSelected && <Ionicons name="checkmark" size={20} color={primaryColor} />}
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
          <View style={[styles.deleteModalContent, { backgroundColor: scheme.surface, borderColor: scheme.border }, isTablet && styles.modalContentTablet]}>
            <View style={styles.deleteModalHeader}>
              <View style={styles.deleteModalHeaderLeft}>
                <View style={styles.deleteShieldIcon}>
                  <Ionicons name="shield-outline" size={22} color="#EF4444" />
                </View>
                <View>
                  <Text style={[styles.deleteModalTitle, { color: scheme.text }]}>Delete Account</Text>
                  <Text style={[styles.deleteModalSubtitle, { color: scheme.textSecondary }]}>Irreversible destructive action</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setShowDeleteModal(false)}
                disabled={isDeleting}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color={scheme.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={[styles.consequencesCard, { backgroundColor: scheme.background, borderColor: scheme.border }]}>
              <Text style={[styles.consequencesHeading, { color: scheme.text }]}>You are about to permanently delete:</Text>
              <View style={styles.consequenceItem}>
                <Ionicons name="close-circle-outline" size={16} color="#EF4444" />
                <Text style={[styles.consequenceText, { color: scheme.textSecondary }]}>All event RSVPs (Going & Interested) canceled</Text>
              </View>
              <View style={styles.consequenceItem}>
                <Ionicons name="close-circle-outline" size={16} color="#EF4444" />
                <Text style={[styles.consequenceText, { color: scheme.textSecondary }]}>Digital check-in passes and QR codes invalidated</Text>
              </View>
              <View style={styles.consequenceItem}>
                <Ionicons name="close-circle-outline" size={16} color="#EF4444" />
                <Text style={[styles.consequenceText, { color: scheme.textSecondary }]}>Live calendar sync feed token revoked</Text>
              </View>
              <View style={styles.consequenceItem}>
                <Ionicons name="close-circle-outline" size={16} color="#EF4444" />
                <Text style={[styles.consequenceText, { color: scheme.textSecondary }]}>All club memberships and officer roles removed</Text>
              </View>
            </View>

            <Text style={[styles.confirmationInstruction, { color: scheme.textSecondary }]}>
              To confirm deletion, type <Text style={[styles.boldConfirmationTarget, { color: scheme.text }]}>delete my account</Text> below:
            </Text>

            <TextInput
              style={[styles.confirmationInput, { backgroundColor: scheme.background, borderColor: scheme.border, color: scheme.text }]}
              value={deleteConfirmationInput}
              onChangeText={setDeleteConfirmationInput}
              placeholder='Type "delete my account"'
              placeholderTextColor={scheme.textMuted}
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
                style={[styles.cancelBtn, { backgroundColor: scheme.background, borderColor: scheme.border }]}
                onPress={() => setShowDeleteModal(false)}
                disabled={isDeleting}
                activeOpacity={0.8}
              >
                <Text style={[styles.cancelBtnText, { color: scheme.text }]}>Cancel</Text>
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
