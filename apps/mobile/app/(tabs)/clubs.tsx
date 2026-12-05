import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Switch,
  TextInput,
  RefreshControl,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { useAppTheme } from '../../lib/theme-context';
import { SkeletonRow } from '../../components/skeleton';
import { useDebounce } from '../../lib/use-debounce';

export default function ClubsScreen() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const { tokens } = useAppTheme();

  const [allClubs, setAllClubs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);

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
      setAllClubs((prev) =>
        prev.map((c) => (c.id === clubId ? { ...c, show_on_calendar: currentVal } : c))
      );
    }
  };

  const handleFollowToggle = async (club: any) => {
    const isFollowing = !!club.user_role;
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

  const filteredDiscover = debouncedSearch.trim()
    ? allClubs.filter(
        (c) =>
          c.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
          (c.tags && c.tags.some((t: string) => t.toLowerCase().includes(debouncedSearch.toLowerCase())))
      )
    : discoverClubs;

  return (
    <View style={[styles.container, { backgroundColor: tokens.bgApp }]}>
      <View style={[styles.searchContainer, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
        <Ionicons name="search-outline" size={18} color={tokens.textMuted} style={{ marginRight: 8 }} />
        <TextInput
          style={[styles.searchInput, { color: tokens.textPrimary }]}
          placeholder="Search clubs, sports, tech, arts..."
          placeholderTextColor={tokens.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={tokens.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <SkeletonRow count={5} />
      ) : (
        <FlatList
          data={[1]}
          keyExtractor={() => 'clubs_root'}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={tokens.accentPrimary} />
          }
          renderItem={() => (
            <View style={styles.content}>
              {managedClubs.length > 0 && !searchQuery.trim() && (
                <View style={styles.section}>
                  <View style={styles.sectionHeaderRow}>
                    <Text style={[styles.sectionTitle, { color: tokens.textPrimary }]}>Managed by You</Text>
                    <TouchableOpacity
                      style={[styles.createEventBtn, { backgroundColor: tokens.accentPrimary }]}
                      onPress={() => router.push('/create-event')}
                    >
                      <Ionicons name="add" size={16} color={tokens.accentOnPrimary} />
                      <Text style={[styles.createEventBtnText, { color: tokens.accentOnPrimary }]}>Create Event</Text>
                    </TouchableOpacity>
                  </View>

                  {managedClubs.map((club) => (
                    <TouchableOpacity
                      key={club.id}
                      style={[styles.managedCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
                      activeOpacity={0.8}
                      onPress={() => router.push(`/club/${club.slug}`)}
                    >
                      <View style={[styles.clubAvatar, { backgroundColor: tokens.accentSoftTint, borderColor: tokens.borderHairline }]}>
                        {club.avatar_url ? (
                          <Image source={{ uri: club.avatar_url }} style={styles.avatarImg} />
                        ) : (
                          <Text style={[styles.avatarInitials, { color: tokens.accentPrimary }]}>
                            {club.name.substring(0, 2).toUpperCase()}
                          </Text>
                        )}
                      </View>

                      <View style={styles.managedInfo}>
                        <View style={styles.nameRow}>
                          <Text style={[styles.managedName, { color: tokens.textPrimary }]}>{club.name}</Text>
                          {club.is_verified && (
                            <Ionicons name="checkmark-circle" size={16} color={tokens.accentPrimary} />
                          )}
                        </View>
                        <View style={styles.roleRow}>
                          <View style={[styles.roleBadge, { backgroundColor: tokens.accentSoftTint }]}>
                            <Text style={[styles.roleBadgeText, { color: tokens.accentPrimary }]}>
                              {club.user_role === 'owner' ? 'Owner' : 'Officer'}
                            </Text>
                          </View>
                          {club.pending_collab_count > 0 && (
                            <View style={[styles.collabBadge, { backgroundColor: tokens.statusWarningTint }]}>
                              <Ionicons name="git-pull-request" size={12} color={tokens.statusWarning} />
                              <Text style={[styles.collabBadgeText, { color: tokens.statusWarning }]}>
                                {club.pending_collab_count} collab requests
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>

                      <Ionicons name="chevron-forward" size={20} color={tokens.textMuted} />
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {!searchQuery.trim() && (
                <View style={styles.section}>
                  <View style={styles.sectionHeaderRow}>
                    <Text style={[styles.sectionTitle, { color: tokens.textPrimary }]}>Following</Text>
                    <Text style={[styles.sectionSubtitle, { color: tokens.textSecondary }]}>
                      {followedClubs.length} {followedClubs.length === 1 ? 'club' : 'clubs'}
                    </Text>
                  </View>

                  {followedClubs.length === 0 ? (
                    <View style={[styles.emptyCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
                      <Ionicons name="people-outline" size={32} color={tokens.textMuted} />
                      <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>You&apos;re not following any clubs yet</Text>
                      <Text style={[styles.emptyDesc, { color: tokens.textSecondary }]}>
                        Follow clubs below to sync their events to your calendar feed.
                      </Text>
                    </View>
                  ) : (
                    followedClubs.map((club) => (
                      <View key={club.id} style={[styles.followingRow, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
                        <TouchableOpacity
                          style={styles.followingLeft}
                          activeOpacity={0.7}
                          onPress={() => router.push(`/club/${club.slug}`)}
                        >
                          <View style={[styles.clubAvatarSmall, { backgroundColor: tokens.accentSoftTint, borderColor: tokens.borderHairline }]}>
                            {club.avatar_url ? (
                              <Image source={{ uri: club.avatar_url }} style={styles.avatarImg} />
                            ) : (
                              <Text style={[styles.avatarInitialsSmall, { color: tokens.accentPrimary }]}>
                                {club.name.substring(0, 2).toUpperCase()}
                              </Text>
                            )}
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.followingName, { color: tokens.textPrimary }]} numberOfLines={1}>
                              {club.name}
                            </Text>
                            <Text style={[styles.calendarStatusText, { color: tokens.textSecondary }]}>
                              {club.show_on_calendar ? 'Syncing to Calendar' : 'Calendar Muted'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        <View style={styles.followingRight}>
                          <Switch
                            trackColor={{ false: tokens.borderHairline, true: tokens.accentPrimary }}
                            thumbColor={club.show_on_calendar ? tokens.accentOnPrimary : tokens.textSecondary}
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

              <View style={styles.section}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionTitle, { color: tokens.textPrimary }]}>
                    {searchQuery.trim() ? `Search Results (${filteredDiscover.length})` : 'Discover Clubs'}
                  </Text>
                </View>

                {filteredDiscover.length === 0 ? (
                  <View style={[styles.emptyCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
                    <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>No clubs found</Text>
                    <Text style={[styles.emptyDesc, { color: tokens.textSecondary }]}>Try searching for a different keyword or category.</Text>
                  </View>
                ) : (
                  filteredDiscover.map((club) => {
                    const isFollowing = !!club.user_role;
                    return (
                      <View key={club.id} style={[styles.discoverCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
                        <TouchableOpacity
                          style={styles.discoverLeft}
                          activeOpacity={0.7}
                          onPress={() => router.push(`/club/${club.slug}`)}
                        >
                          <View style={[styles.clubAvatar, { backgroundColor: tokens.accentSoftTint, borderColor: tokens.borderHairline }]}>
                            {club.avatar_url ? (
                              <Image source={{ uri: club.avatar_url }} style={styles.avatarImg} />
                            ) : (
                              <Text style={[styles.avatarInitials, { color: tokens.accentPrimary }]}>
                                {club.name.substring(0, 2).toUpperCase()}
                              </Text>
                            )}
                          </View>
                          <View style={{ flex: 1 }}>
                            <View style={styles.nameRow}>
                              <Text style={[styles.clubNameText, { color: tokens.textPrimary }]}>{club.name}</Text>
                              {club.is_verified && (
                                <Ionicons name="checkmark-circle" size={14} color={tokens.accentPrimary} />
                              )}
                            </View>
                            <Text style={[styles.clubDescText, { color: tokens.textSecondary }]} numberOfLines={2}>
                              {club.description || 'Student organization at Boston University.'}
                            </Text>
                            {club.tags && club.tags.length > 0 && (
                              <View style={styles.tagsRow}>
                                {club.tags.slice(0, 3).map((tag: string, idx: number) => (
                                  <View key={idx} style={[styles.tagBadge, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}>
                                    <Text style={[styles.tagBadgeText, { color: tokens.textSecondary }]}>#{tag}</Text>
                                  </View>
                                ))}
                              </View>
                            )}
                          </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.followBtn,
                            isFollowing
                              ? { backgroundColor: tokens.accentPrimary }
                              : { borderWidth: 1, borderColor: tokens.accentPrimary, backgroundColor: 'transparent' },
                          ]}
                          onPress={() => handleFollowToggle(club)}
                        >
                          <Ionicons
                            name={isFollowing ? 'checkmark' : 'add'}
                            size={16}
                            color={isFollowing ? tokens.accentOnPrimary : tokens.accentPrimary}
                          />
                          <Text
                            style={[
                              styles.followBtnText,
                              { color: isFollowing ? tokens.accentOnPrimary : tokens.accentPrimary },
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
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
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
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontSize: 13,
  },
  createEventBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 4,
  },
  createEventBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  managedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  managedInfo: {
    flex: 1,
    marginLeft: 12,
  },
  managedName: {
    fontSize: 15,
    fontWeight: '600',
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
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  collabBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
    gap: 4,
  },
  collabBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  clubAvatar: {
    width: 44,
    height: 44,
    borderRadius: 9999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  clubAvatarSmall: {
    width: 38,
    height: 38,
    borderRadius: 9999,
    borderWidth: 1,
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
    fontWeight: '600',
  },
  avatarInitialsSmall: {
    fontSize: 13,
    fontWeight: '600',
  },
  followingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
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
  },
  calendarStatusText: {
    fontSize: 11,
    marginTop: 2,
  },
  discoverCard: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  discoverLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  clubNameText: {
    fontSize: 15,
    fontWeight: '600',
    marginRight: 6,
  },
  clubDescText: {
    fontSize: 12,
    marginTop: 4,
    lineHeight: 18,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 6,
  },
  tagBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
    borderWidth: 1,
  },
  tagBadgeText: {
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
  followBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyCard: {
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 8,
  },
  emptyDesc: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
});
