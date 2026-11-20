import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Switch,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';

export default function ClubsScreen() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();

  const [allClubs, setAllClubs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const loadClubs = useCallback(async () => {
    try {
      const res = await apiClient.GET('/clubs', {});
      if (res.data) {
        setAllClubs(res.data as any[]);
      }
    } catch (err) {
      console.error('Failed loading clubs:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadClubs();
  }, [loadClubs]);

  const onRefresh = () => {
    setRefreshing(true);
    refreshUser();
    loadClubs();
  };

  const toggleShowOnCalendar = async (clubId: string, currentVal: boolean) => {
    // Optimistic update
    setAllClubs((prev) =>
      prev.map((c) => (c.id === clubId ? { ...c, show_on_calendar: !currentVal } : c))
    );
    try {
      await apiClient.PATCH('/clubs/{club_id}/membership', {
        params: { path: { club_id: clubId } },
        body: { show_on_calendar: !currentVal },
      });
    } catch (err) {
      console.error('Failed updating show_on_calendar:', err);
      // Revert on error
      setAllClubs((prev) =>
        prev.map((c) => (c.id === clubId ? { ...c, show_on_calendar: currentVal } : c))
      );
    }
  };

  const handleFollowToggle = async (club: any) => {
    const isFollowing = !!club.user_role;
    // Optimistic update
    setAllClubs((prev) =>
      prev.map((c) =>
        c.id === club.id
          ? { ...c, user_role: isFollowing ? null : 'follower', show_on_calendar: !isFollowing }
          : c
      )
    );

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
      loadClubs();
    }
  };

  const managedClubs = allClubs.filter(
    (c) => c.user_role === 'officer' || c.user_role === 'owner'
  );
  const followedClubs = allClubs.filter((c) => c.user_role === 'follower');
  const discoverClubs = allClubs.filter((c) => !c.user_role);

  const filteredDiscover = searchQuery.trim()
    ? allClubs.filter(
        (c) =>
          c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (c.tags && c.tags.some((t: string) => t.toLowerCase().includes(searchQuery.toLowerCase())))
      )
    : discoverClubs;

  return (
    <View style={styles.container}>
      {/* Search Input */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color="#94A3B8" style={{ marginRight: 8 }} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search clubs, sports, tech, arts..."
          placeholderTextColor="#64748B"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color="#94A3B8" />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#818CF8" />
        </View>
      ) : (
        <FlatList
          data={[1]} // Single dummy item to use FlatList with nested sections
          keyExtractor={() => 'clubs_root'}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#818CF8" />
          }
          renderItem={() => (
            <View style={styles.content}>
              {/* SECTION 1: Managed By You (Officers) */}
              {managedClubs.length > 0 && !searchQuery.trim() && (
                <View style={styles.section}>
                  <View style={styles.sectionHeaderRow}>
                    <Text style={styles.sectionTitle}>Managed by You</Text>
                    <TouchableOpacity
                      style={styles.createEventBtn}
                      onPress={() => router.push('/create-event')}
                    >
                      <Ionicons name="add" size={16} color="#FFFFFF" />
                      <Text style={styles.createEventBtnText}>Create Event</Text>
                    </TouchableOpacity>
                  </View>

                  {managedClubs.map((club) => (
                    <TouchableOpacity
                      key={club.id}
                      style={styles.managedCard}
                      activeOpacity={0.8}
                      onPress={() => router.push(`/club/${club.slug}`)}
                    >
                      <View style={styles.clubAvatar}>
                        {club.avatar_url ? (
                          <Image source={{ uri: club.avatar_url }} style={styles.avatarImg} />
                        ) : (
                          <Text style={styles.avatarInitials}>
                            {club.name.substring(0, 2).toUpperCase()}
                          </Text>
                        )}
                      </View>

                      <View style={styles.managedInfo}>
                        <View style={styles.nameRow}>
                          <Text style={styles.managedName}>{club.name}</Text>
                          {club.is_verified && (
                            <Ionicons name="checkmark-circle" size={16} color="#38BDF8" />
                          )}
                        </View>
                        <View style={styles.roleRow}>
                          <View style={styles.roleBadge}>
                            <Text style={styles.roleBadgeText}>
                              {club.user_role === 'owner' ? 'Owner' : 'Officer'}
                            </Text>
                          </View>
                          {club.pending_collab_count > 0 && (
                            <View style={styles.collabBadge}>
                              <Ionicons name="git-pull-request" size={12} color="#F59E0B" />
                              <Text style={styles.collabBadgeText}>
                                {club.pending_collab_count} collab requests
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>

                      <Ionicons name="chevron-forward" size={20} color="#64748B" />
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* SECTION 2: Clubs You Follow */}
              {!searchQuery.trim() && (
                <View style={styles.section}>
                  <View style={styles.sectionHeaderRow}>
                    <Text style={styles.sectionTitle}>Following</Text>
                    <Text style={styles.sectionSubtitle}>
                      {followedClubs.length} {followedClubs.length === 1 ? 'club' : 'clubs'}
                    </Text>
                  </View>

                  {followedClubs.length === 0 ? (
                    <View style={styles.emptyCard}>
                      <Ionicons name="people-outline" size={32} color="#64748B" />
                      <Text style={styles.emptyTitle}>You're not following any clubs yet</Text>
                      <Text style={styles.emptyDesc}>
                        Follow clubs below to sync their events to your calendar feed.
                      </Text>
                    </View>
                  ) : (
                    followedClubs.map((club) => (
                      <View key={club.id} style={styles.followingRow}>
                        <TouchableOpacity
                          style={styles.followingLeft}
                          activeOpacity={0.7}
                          onPress={() => router.push(`/club/${club.slug}`)}
                        >
                          <View style={styles.clubAvatarSmall}>
                            {club.avatar_url ? (
                              <Image source={{ uri: club.avatar_url }} style={styles.avatarImg} />
                            ) : (
                              <Text style={styles.avatarInitialsSmall}>
                                {club.name.substring(0, 2).toUpperCase()}
                              </Text>
                            )}
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.followingName} numberOfLines={1}>
                              {club.name}
                            </Text>
                            <Text style={styles.calendarStatusText}>
                              {club.show_on_calendar ? 'Syncing to Calendar' : 'Calendar Muted'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        <View style={styles.followingRight}>
                          <Switch
                            trackColor={{ false: '#334155', true: '#818CF8' }}
                            thumbColor={club.show_on_calendar ? '#FFFFFF' : '#94A3B8'}
                            value={club.show_on_calendar}
                            onValueChange={() =>
                              toggleShowOnCalendar(club.id, club.show_on_calendar)
                            }
                          />
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}

              {/* SECTION 3: Discover / Search Results */}
              <View style={styles.section}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>
                    {searchQuery.trim() ? `Search Results (${filteredDiscover.length})` : 'Discover Clubs'}
                  </Text>
                </View>

                {filteredDiscover.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>No clubs found</Text>
                    <Text style={styles.emptyDesc}>Try searching for a different keyword or category.</Text>
                  </View>
                ) : (
                  filteredDiscover.map((club) => {
                    const isFollowing = !!club.user_role;
                    return (
                      <View key={club.id} style={styles.discoverCard}>
                        <TouchableOpacity
                          style={styles.discoverLeft}
                          activeOpacity={0.7}
                          onPress={() => router.push(`/club/${club.slug}`)}
                        >
                          <View style={styles.clubAvatar}>
                            {club.avatar_url ? (
                              <Image source={{ uri: club.avatar_url }} style={styles.avatarImg} />
                            ) : (
                              <Text style={styles.avatarInitials}>
                                {club.name.substring(0, 2).toUpperCase()}
                              </Text>
                            )}
                          </View>
                          <View style={{ flex: 1 }}>
                            <View style={styles.nameRow}>
                              <Text style={styles.clubNameText}>{club.name}</Text>
                              {club.is_verified && (
                                <Ionicons name="checkmark-circle" size={14} color="#38BDF8" />
                              )}
                            </View>
                            <Text style={styles.clubDescText} numberOfLines={2}>
                              {club.description || 'Student organization at Boston University.'}
                            </Text>
                            {club.tags && club.tags.length > 0 && (
                              <View style={styles.tagsRow}>
                                {club.tags.slice(0, 3).map((tag: string, idx: number) => (
                                  <View key={idx} style={styles.tagBadge}>
                                    <Text style={styles.tagBadgeText}>#{tag}</Text>
                                  </View>
                                ))}
                              </View>
                            )}
                          </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.followBtn,
                            isFollowing ? styles.followBtnActive : styles.followBtnOutline,
                          ]}
                          onPress={() => handleFollowToggle(club)}
                        >
                          <Ionicons
                            name={isFollowing ? 'checkmark' : 'add'}
                            size={16}
                            color={isFollowing ? '#FFFFFF' : '#818CF8'}
                          />
                          <Text
                            style={[
                              styles.followBtnText,
                              isFollowing && styles.followBtnTextActive,
                            ]}
                          >
                            {isFollowing ? 'Following' : 'Follow'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })
                )}
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  searchInput: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 14,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    paddingBottom: 40,
  },
  section: {
    marginTop: 20,
    paddingHorizontal: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
  },
  createEventBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6366F1',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  createEventBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  managedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  managedInfo: {
    flex: 1,
    marginLeft: 12,
  },
  managedName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#F8FAFC',
    marginRight: 6,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 8,
  },
  roleBadge: {
    backgroundColor: '#312E81',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  roleBadgeText: {
    color: '#A5B4FC',
    fontSize: 11,
    fontWeight: '600',
  },
  collabBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 4,
  },
  collabBadgeText: {
    color: '#F59E0B',
    fontSize: 11,
    fontWeight: '600',
  },
  clubAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  clubAvatarSmall: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginRight: 12,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarInitials: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  avatarInitialsSmall: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  followingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  followingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  followingRight: {
    alignItems: 'center',
  },
  followingName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  calendarStatusText: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  discoverCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  discoverLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  clubNameText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#F8FAFC',
    marginRight: 6,
  },
  clubDescText: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 4,
    lineHeight: 16,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 6,
  },
  tagBadge: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  tagBadgeText: {
    color: '#A5B4FC',
    fontSize: 11,
  },
  followBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingVertical: 8,
    marginTop: 12,
    gap: 4,
  },
  followBtnOutline: {
    borderWidth: 1,
    borderColor: '#818CF8',
    backgroundColor: 'transparent',
  },
  followBtnActive: {
    backgroundColor: '#4338CA',
  },
  followBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#818CF8',
  },
  followBtnTextActive: {
    color: '#FFFFFF',
  },
  emptyCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#F8FAFC',
    marginTop: 8,
  },
  emptyDesc: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
});
