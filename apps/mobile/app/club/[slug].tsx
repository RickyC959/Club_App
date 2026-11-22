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
import { useAuth } from '../../lib/auth-context';
import { useAppTheme } from '../../lib/theme-context';

export default function ClubDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { scheme, accentColor } = useAppTheme();
  const primaryColor = accentColor || scheme.primary;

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

        // Load events for this club's hub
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

    // Optimistic update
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
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#818CF8" />
      </View>
    );
  }

  if (!club) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Club not found.</Text>
      </View>
    );
  }

  const now = new Date();
  const upcomingEvents = events.filter((e) => new Date(e.start_time) >= now);
  const pastEvents = events.filter((e) => new Date(e.start_time) < now);

  const isOfficer = club.user_role === 'officer' || club.user_role === 'owner';
  const isFollowing = !!club.user_role;

  return (
    <ScrollView style={[styles.container, { backgroundColor: scheme.background }]} contentContainerStyle={styles.content}>
      {/* Header Profile Section */}
      <View style={[styles.headerCard, { backgroundColor: scheme.surface, borderBottomColor: scheme.border }]}>
        <View style={[styles.avatar, { backgroundColor: scheme.background, borderColor: primaryColor }]}>
          {club.avatar_url ? (
            <Image source={{ uri: club.avatar_url }} style={styles.avatarImg} />
          ) : (
            <Text style={[styles.avatarText, { color: primaryColor }]}>
              {club.name.substring(0, 2).toUpperCase()}
            </Text>
          )}
        </View>

        <View style={styles.nameRow}>
          <Text style={[styles.clubName, { color: scheme.text }]}>{club.name}</Text>
          {club.is_verified && (
            <Ionicons name="checkmark-circle" size={18} color="#38BDF8" />
          )}
        </View>

        <Text style={[styles.hubSubText, { color: scheme.textSecondary }]}>
          {club.hub?.name || 'Campus Organization'}
        </Text>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: scheme.text }]}>{club.follower_count || 0}</Text>
            <Text style={[styles.statLbl, { color: scheme.textSecondary }]}>Followers</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: scheme.border }]} />
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: scheme.text }]}>{club.member_count || 0}</Text>
            <Text style={[styles.statLbl, { color: scheme.textSecondary }]}>Members</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: scheme.border }]} />
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: scheme.text }]}>{events.length}</Text>
            <Text style={[styles.statLbl, { color: scheme.textSecondary }]}>Events</Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[
              styles.followBtn,
              isFollowing ? styles.followingBtn : [styles.followBtnPrimary, { backgroundColor: primaryColor }],
            ]}
            onPress={handleFollowToggle}
          >
            <Ionicons
              name={isFollowing ? 'checkmark' : 'add'}
              size={18}
              color="#FFFFFF"
            />
            <Text style={styles.followBtnText}>
              {isFollowing ? 'Following' : 'Follow Club'}
            </Text>
          </TouchableOpacity>

          {isOfficer && (
            <TouchableOpacity
              style={styles.officerCreateBtn}
              onPress={() => router.push('/create-event')}
            >
              <Ionicons name="calendar-outline" size={16} color={primaryColor} />
              <Text style={[styles.officerCreateBtnText, { color: primaryColor }]}>+ Event</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Social Links */}
        {club.social_links && Object.keys(club.social_links).length > 0 && (
          <View style={styles.socialRow}>
            {Boolean(club.social_links.instagram) ? (
              <TouchableOpacity
                style={styles.socialIcon}
                onPress={() =>
                  Linking.openURL(
                    `https://instagram.com/${club.social_links.instagram.replace('@', '')}`
                  )
                }
              >
                <Ionicons name="logo-instagram" size={18} color="#E1306C" />
              </TouchableOpacity>
            ) : null}
            {Boolean(club.social_links.website) ? (
              <TouchableOpacity
                style={styles.socialIcon}
                onPress={() => Linking.openURL(club.social_links.website)}
              >
                <Ionicons name="globe-outline" size={18} color={primaryColor} />
              </TouchableOpacity>
            ) : null}
          </View>
        )}
      </View>

      {/* Segmented Sub-Tabs */}
      <View style={[styles.tabBar, { backgroundColor: scheme.surface, borderBottomColor: scheme.border }]}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'upcoming' && [styles.tabItemActive, { borderBottomColor: primaryColor }]]}
          onPress={() => setActiveTab('upcoming')}
        >
          <Text style={[styles.tabText, { color: scheme.textSecondary }, activeTab === 'upcoming' && [styles.tabTextActive, { color: primaryColor }]]}>
            Upcoming ({upcomingEvents.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'past' && [styles.tabItemActive, { borderBottomColor: primaryColor }]]}
          onPress={() => setActiveTab('past')}
        >
          <Text style={[styles.tabText, { color: scheme.textSecondary }, activeTab === 'past' && [styles.tabTextActive, { color: primaryColor }]]}>
            Past ({pastEvents.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'about' && [styles.tabItemActive, { borderBottomColor: primaryColor }]]}
          onPress={() => setActiveTab('about')}
        >
          <Text style={[styles.tabText, { color: scheme.textSecondary }, activeTab === 'about' && [styles.tabTextActive, { color: primaryColor }]]}>
            About
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tab Content */}
      <View style={styles.tabContent}>
        {activeTab === 'upcoming' && (
          upcomingEvents.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="calendar-outline" size={36} color="#64748B" />
              <Text style={styles.emptyTitle}>No upcoming events scheduled</Text>
              <Text style={styles.emptySub}>
                Follow this club to get notified when they announce new events!
              </Text>
            </View>
          ) : (
            upcomingEvents.map((evt) => {
              const startDate = new Date(evt.start_time);
              return (
                <TouchableOpacity
                  key={evt.id}
                  style={styles.eventCard}
                  activeOpacity={0.8}
                  onPress={() => router.push(`/event/${evt.id}`)}
                >
                  <View style={styles.eventDateBadge}>
                    <Text style={styles.eventDateMonth}>
                      {startDate.toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}
                    </Text>
                    <Text style={styles.eventDateDay}>{startDate.getDate()}</Text>
                  </View>
                  <View style={styles.eventDetails}>
                    <Text style={styles.eventCardTitle} numberOfLines={1}>
                      {evt.title}
                    </Text>
                    <Text style={styles.eventCardTime}>
                      {startDate.toLocaleTimeString(undefined, {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}{' '}
                      • {evt.location_name}
                    </Text>
                    {evt.perks && evt.perks.length > 0 && (
                      <View style={styles.perksList}>
                        {evt.perks.slice(0, 2).map((perk: string, i: number) => (
                          <View key={i} style={styles.miniPerk}>
                            <Text style={styles.miniPerkText}>{perk}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#64748B" />
                </TouchableOpacity>
              );
            })
          )
        )}

        {activeTab === 'past' && (
          pastEvents.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>No past events recorded</Text>
            </View>
          ) : (
            pastEvents.map((evt) => {
              const startDate = new Date(evt.start_time);
              return (
                <TouchableOpacity
                  key={evt.id}
                  style={[styles.eventCard, { opacity: 0.75 }]}
                  activeOpacity={0.8}
                  onPress={() => router.push(`/event/${evt.id}`)}
                >
                  <View style={[styles.eventDateBadge, { backgroundColor: '#334155' }]}>
                    <Text style={styles.eventDateMonth}>
                      {startDate.toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}
                    </Text>
                    <Text style={styles.eventDateDay}>{startDate.getDate()}</Text>
                  </View>
                  <View style={styles.eventDetails}>
                    <Text style={styles.eventCardTitle} numberOfLines={1}>
                      {evt.title}
                    </Text>
                    <Text style={styles.eventCardTime}>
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
          <View style={styles.aboutContainer}>
            <Text style={styles.aboutSectionTitle}>Description</Text>
            <Text style={styles.aboutBody}>
              {club.description || 'No description provided by club officers.'}
            </Text>

            {club.tags && club.tags.length > 0 && (
              <>
                <Text style={[styles.aboutSectionTitle, { marginTop: 20 }]}>Categories</Text>
                <View style={styles.tagsContainer}>
                  {club.tags.map((t: string, i: number) => (
                    <View key={i} style={styles.tagBadge}>
                      <Text style={styles.tagText}>#{t}</Text>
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
  content: {
    paddingBottom: 40,
  },
  headerCard: {
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#1E293B',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#6366F1',
    marginBottom: 12,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    fontSize: 28,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  clubName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  hubSubText: {
    fontSize: 13,
    color: '#94A3B8',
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
    fontWeight: '700',
    color: '#F8FAFC',
  },
  statLbl: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#334155',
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
    borderRadius: 10,
    paddingVertical: 10,
    gap: 6,
  },
  followBtnPrimary: {
    backgroundColor: '#6366F1',
  },
  followingBtn: {
    backgroundColor: '#334155',
  },
  followBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  officerCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#818CF8',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 6,
  },
  officerCreateBtnText: {
    color: '#818CF8',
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
    borderRadius: 18,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: '#818CF8',
  },
  tabText: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '500',
  },
  tabTextActive: {
    color: '#818CF8',
    fontWeight: '700',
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
    color: '#F8FAFC',
    marginTop: 8,
  },
  emptySub: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 20,
  },
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  eventDateBadge: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#312E81',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  eventDateMonth: {
    color: '#A5B4FC',
    fontSize: 10,
    fontWeight: '700',
  },
  eventDateDay: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  eventDetails: {
    flex: 1,
  },
  eventCardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  eventCardTime: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  perksList: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 4,
  },
  miniPerk: {
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  miniPerkText: {
    color: '#FBBF24',
    fontSize: 10,
  },
  aboutContainer: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  aboutSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  aboutBody: {
    fontSize: 14,
    color: '#E2E8F0',
    lineHeight: 20,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagBadge: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  tagText: {
    color: '#A5B4FC',
    fontSize: 12,
  },
});
