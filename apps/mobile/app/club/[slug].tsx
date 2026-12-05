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
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { apiClient } from '../../lib/api';
import { useAppTheme } from '../../lib/theme-context';

export default function ClubDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { tokens } = useAppTheme();

  const [club, setClub] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past' | 'about'>('upcoming');

  const loadClub = async () => {
    if (!slug) return;
    try {
      const res = await apiClient.GET('/clubs/{slug}', {
        params: { path: { slug } },
      });
      if (res.data) {
        const clubData = res.data as any;
        setClub(clubData);

        if (clubData.hub?.id) {
          const eventsRes = await apiClient.GET('/hubs/{hub_id}/discover', {
            params: { path: { hub_id: clubData.hub.id } },
          });
          if (eventsRes.data) {
            const list = (eventsRes.data as unknown as any[]) || [];
            setEvents(list.filter((ev: any) => ev.hosts?.some((h: any) => h.club?.slug === slug)));
          }
        }
      }
    } catch (err) {
      console.error('Failed loading club:', err);
      Alert.alert('Error', 'Could not load club details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClub();
  }, [slug]);

  const handleFollowToggle = async () => {
    if (!club) return;
    const isFollowing = !!club.user_role;

    setClub((prev: any) => ({
      ...prev,
      user_role: isFollowing ? null : 'follower',
      follower_count: isFollowing
        ? Math.max(0, (prev.follower_count || 1) - 1)
        : (prev.follower_count || 0) + 1,
    }));

    try {
      if (isFollowing) {
        await apiClient.DELETE('/clubs/{club_id}/follow', {
          params: { path: { club_id: club.id } },
        });
      } else {
        await apiClient.POST('/clubs/{club_id}/follow', {
          params: { path: { club_id: club.id } },
        });
      }
    } catch (err) {
      console.error('Failed toggling follow:', err);
      loadClub();
    }
  };

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: tokens.bgApp }]}>
        <ActivityIndicator size="large" color={tokens.accentPrimary} />
      </View>
    );
  }

  if (!club) {
    return (
      <View style={[styles.centered, { backgroundColor: tokens.bgApp }]}>
        <Text style={[styles.errorText, { color: tokens.statusDestructive }]}>Club not found.</Text>
      </View>
    );
  }

  const now = new Date();
  const upcomingEvents = events.filter((e) => new Date(e.start_time) >= now);
  const pastEvents = events.filter((e) => new Date(e.start_time) < now);

  const isOfficer = club.user_role === 'officer' || club.user_role === 'owner';
  const isFollowing = !!club.user_role;

  return (
    <ScrollView style={[styles.container, { backgroundColor: tokens.bgApp }]} contentContainerStyle={styles.content}>
      <View style={[styles.headerCard, { backgroundColor: tokens.bgSurface, borderBottomColor: tokens.borderHairline }]}>
        <View style={[styles.avatar, { backgroundColor: tokens.accentSoftTint, borderColor: tokens.borderHairline }]}>
          {club.avatar_url ? (
            <Image source={{ uri: club.avatar_url }} style={styles.avatarImg} />
          ) : (
            <Text style={[styles.avatarText, { color: tokens.accentPrimary }]}>
              {club.name.substring(0, 2).toUpperCase()}
            </Text>
          )}
        </View>

        <View style={styles.nameRow}>
          <Text style={[styles.clubName, { color: tokens.textPrimary }]}>{club.name}</Text>
          {club.is_verified && (
            <Ionicons name="checkmark-circle" size={18} color={tokens.accentPrimary} />
          )}
        </View>

        <Text style={[styles.hubSubText, { color: tokens.textSecondary }]}>
          {club.hub?.name || 'Campus Organization'}
        </Text>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: tokens.textPrimary }]}>{club.follower_count || 0}</Text>
            <Text style={[styles.statLbl, { color: tokens.textSecondary }]}>Followers</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: tokens.borderHairline }]} />
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: tokens.textPrimary }]}>{club.member_count || 0}</Text>
            <Text style={[styles.statLbl, { color: tokens.textSecondary }]}>Members</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: tokens.borderHairline }]} />
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: tokens.textPrimary }]}>{events.length}</Text>
            <Text style={[styles.statLbl, { color: tokens.textSecondary }]}>Events</Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[
              styles.followBtn,
              isFollowing
                ? { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline, borderWidth: 1 }
                : { backgroundColor: tokens.accentPrimary },
            ]}
            onPress={handleFollowToggle}
          >
            <Ionicons
              name={isFollowing ? 'checkmark' : 'add'}
              size={18}
              color={isFollowing ? tokens.textPrimary : tokens.accentOnPrimary}
            />
            <Text
              style={[
                styles.followBtnText,
                { color: isFollowing ? tokens.textPrimary : tokens.accentOnPrimary },
              ]}
            >
              {isFollowing ? 'Following' : 'Follow Club'}
            </Text>
          </TouchableOpacity>

          {isOfficer && (
            <TouchableOpacity
              style={[styles.officerCreateBtn, { borderColor: tokens.borderHairline, backgroundColor: tokens.bgElevated }]}
              onPress={() => router.push('/create-event')}
            >
              <Ionicons name="calendar-outline" size={16} color={tokens.accentPrimary} />
              <Text style={[styles.officerCreateBtnText, { color: tokens.accentPrimary }]}>+ Event</Text>
            </TouchableOpacity>
          )}
        </View>

        {club.social_links && Object.keys(club.social_links).length > 0 && (
          <View style={styles.socialRow}>
            {Boolean(club.social_links.instagram) ? (
              <TouchableOpacity
                style={[styles.socialIcon, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}
                onPress={() =>
                  Linking.openURL(
                    `https://instagram.com/${club.social_links.instagram.replace('@', '')}`
                  )
                }
              >
                <Ionicons name="logo-instagram" size={18} color={tokens.textPrimary} />
              </TouchableOpacity>
            ) : null}
            {Boolean(club.social_links.website) ? (
              <TouchableOpacity
                style={[styles.socialIcon, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}
                onPress={() => Linking.openURL(club.social_links.website)}
              >
                <Ionicons name="globe-outline" size={18} color={tokens.accentPrimary} />
              </TouchableOpacity>
            ) : null}
          </View>
        )}
      </View>

      <View style={[styles.tabBar, { backgroundColor: tokens.bgSurface, borderBottomColor: tokens.borderHairline }]}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'upcoming' && { borderBottomColor: tokens.accentPrimary }]}
          onPress={() => setActiveTab('upcoming')}
        >
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'upcoming' ? tokens.accentPrimary : tokens.textSecondary },
              activeTab === 'upcoming' && styles.tabTextActive,
            ]}
          >
            Upcoming ({upcomingEvents.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'past' && { borderBottomColor: tokens.accentPrimary }]}
          onPress={() => setActiveTab('past')}
        >
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'past' ? tokens.accentPrimary : tokens.textSecondary },
              activeTab === 'past' && styles.tabTextActive,
            ]}
          >
            Past ({pastEvents.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'about' && { borderBottomColor: tokens.accentPrimary }]}
          onPress={() => setActiveTab('about')}
        >
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'about' ? tokens.accentPrimary : tokens.textSecondary },
              activeTab === 'about' && styles.tabTextActive,
            ]}
          >
            About
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabContent}>
        {activeTab === 'upcoming' && (
          upcomingEvents.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="calendar-outline" size={36} color={tokens.textMuted} />
              <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>No upcoming events scheduled</Text>
              <Text style={[styles.emptySub, { color: tokens.textSecondary }]}>
                Follow this club to get notified when they announce new events.
              </Text>
            </View>
          ) : (
            upcomingEvents.map((evt) => {
              const startDate = new Date(evt.start_time);
              return (
                <TouchableOpacity
                  key={evt.id}
                  style={[styles.eventCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
                  activeOpacity={0.8}
                  onPress={() => router.push(`/event/${evt.id}`)}
                >
                  <View style={[styles.eventDateBadge, { backgroundColor: tokens.accentSoftTint, borderColor: tokens.borderHairline }]}>
                    <Text style={[styles.eventDateMonth, { color: tokens.accentPrimary }]}>
                      {startDate.toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}
                    </Text>
                    <Text style={[styles.eventDateDay, { color: tokens.accentPrimary }]}>{startDate.getDate()}</Text>
                  </View>
                  <View style={styles.eventDetails}>
                    <Text style={[styles.eventCardTitle, { color: tokens.textPrimary }]} numberOfLines={1}>
                      {evt.title}
                    </Text>
                    <Text style={[styles.eventCardTime, { color: tokens.textSecondary }]}>
                      {startDate.toLocaleTimeString(undefined, {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}{' '}
                      • {evt.location_name}
                    </Text>
                    {evt.perks && evt.perks.length > 0 && (
                      <View style={styles.perksList}>
                        {evt.perks.slice(0, 2).map((perk: string, i: number) => (
                          <View key={i} style={[styles.miniPerk, { backgroundColor: tokens.statusWarningTint }]}>
                            <Text style={[styles.miniPerkText, { color: tokens.statusWarning }]}>{perk}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={tokens.textMuted} />
                </TouchableOpacity>
              );
            })
          )
        )}

        {activeTab === 'past' && (
          pastEvents.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>No past events recorded</Text>
            </View>
          ) : (
            pastEvents.map((evt) => {
              const startDate = new Date(evt.start_time);
              return (
                <TouchableOpacity
                  key={evt.id}
                  style={[styles.eventCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline, opacity: 0.75 }]}
                  activeOpacity={0.8}
                  onPress={() => router.push(`/event/${evt.id}`)}
                >
                  <View style={[styles.eventDateBadge, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}>
                    <Text style={[styles.eventDateMonth, { color: tokens.textSecondary }]}>
                      {startDate.toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}
                    </Text>
                    <Text style={[styles.eventDateDay, { color: tokens.textPrimary }]}>{startDate.getDate()}</Text>
                  </View>
                  <View style={styles.eventDetails}>
                    <Text style={[styles.eventCardTitle, { color: tokens.textPrimary }]} numberOfLines={1}>
                      {evt.title}
                    </Text>
                    <Text style={[styles.eventCardTime, { color: tokens.textSecondary }]}>
                      {startDate.toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )
        )}

        {activeTab === 'about' && (
          <View style={[styles.aboutContainer, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
            <Text style={[styles.aboutSectionTitle, { color: tokens.textSecondary }]}>Description</Text>
            <Text style={[styles.aboutBody, { color: tokens.textPrimary }]}>
              {club.description || 'No description provided by club officers.'}
            </Text>

            {club.tags && club.tags.length > 0 && (
              <>
                <Text style={[styles.aboutSectionTitle, { color: tokens.textSecondary, marginTop: 20 }]}>Categories</Text>
                <View style={styles.tagsContainer}>
                  {club.tags.map((t: string, i: number) => (
                    <View key={i} style={[styles.tagBadge, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}>
                      <Text style={[styles.tagText, { color: tokens.textSecondary }]}>#{t}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}
          </View>
        )}
      </View>
    </ScrollView>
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
  content: {
    paddingBottom: 40,
  },
  headerCard: {
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 9999,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    marginBottom: 12,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    fontSize: 26,
    fontWeight: '600',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  clubName: {
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  hubSubText: {
    fontSize: 13,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingHorizontal: 20,
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statVal: {
    fontSize: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  statLbl: {
    fontSize: 11,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    width: '100%',
    paddingHorizontal: 20,
  },
  followBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingVertical: 10,
    gap: 6,
  },
  followBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  officerCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 6,
  },
  officerCreateBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  socialRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
  socialIcon: {
    width: 36,
    height: 36,
    borderRadius: 9999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '500',
  },
  tabTextActive: {
    fontWeight: '600',
  },
  tabContent: {
    padding: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 8,
  },
  emptySub: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 20,
  },
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
  },
  eventDateBadge: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  eventDateMonth: {
    fontSize: 10,
    fontWeight: '600',
  },
  eventDateDay: {
    fontSize: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  eventDetails: {
    flex: 1,
  },
  eventCardTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  eventCardTime: {
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  perksList: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 4,
  },
  miniPerk: {
    borderRadius: 9999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  miniPerkText: {
    fontSize: 10,
    fontWeight: '600',
  },
  aboutContainer: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
  },
  aboutSectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  aboutBody: {
    fontSize: 14,
    lineHeight: 21,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 12,
  },
});
