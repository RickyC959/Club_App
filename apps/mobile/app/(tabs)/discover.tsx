import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ScrollView,
  Image,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { PERKS, formatCoHostLabel } from '@clubhub/shared';
import { useAppTheme } from '../../lib/theme-context';
import { SkeletonCard } from '../../components/skeleton';
import { useDebounce } from '../../lib/use-debounce';

export default function DiscoverScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { tokens } = useAppTheme();

  const [events, setEvents] = useState<any[]>([]);
  const [clubs, setClubs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 350);
  const [activeFilter, setActiveFilter] = useState<string | null>(null);

  const filters = [
    { id: 'tonight', label: 'Tonight', icon: 'moon-outline' },
    { id: 'weekend', label: 'This Weekend', icon: 'calendar-outline' },
    { id: 'free_food', label: 'Free Food', icon: 'restaurant-outline' },
    { id: 'beginner_friendly', label: 'Beginner Friendly', icon: 'leaf-outline' },
  ] as const;

  const loadDiscover = async (queryText?: string) => {
    setLoading(true);
    try {
      const hubId = user?.active_hub_id;
      let targetHubId = hubId;
      if (!targetHubId) {
        const hubsRes = await apiClient.GET('/hubs', {});
        const hubsList = (hubsRes.data as any[]) || [];
        if (hubsList.length > 0) targetHubId = hubsList[0].id;
      }

      if (targetHubId) {
        const queryTerm = queryText !== undefined ? queryText : debouncedSearch;
        const [evRes, clubsRes] = await Promise.all([
          apiClient.GET('/hubs/{hub_id}/discover', {
            params: {
              path: { hub_id: targetHubId },
              query: {
                filter: activeFilter ? (activeFilter as any) : undefined,
                q: queryTerm || undefined,
              },
            },
          }),
          apiClient.GET('/clubs', {
            params: { query: { hub_id: targetHubId } },
          }),
        ]);

        if (evRes.data) setEvents(evRes.data as any[]);
        if (clubsRes.data) setClubs(clubsRes.data as any[]);
      }
    } catch (err) {
      console.error('Discover load err:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDiscover(debouncedSearch);
  }, [activeFilter, user, debouncedSearch]);

  const toggleFilter = (fId: string) => {
    setActiveFilter((prev) => (prev === fId ? null : fId));
  };

  const happeningSoon = events.slice(0, 4);

  return (
    <View style={[styles.container, { backgroundColor: tokens.bgApp }]}>
      {/* Search Bar */}
      <View style={styles.searchRow}>
        <View style={[styles.searchBar, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
          <Ionicons name="search-outline" size={18} color={tokens.textMuted} style={styles.searchIcon} />
          <TextInput
            style={[styles.searchInput, { color: tokens.textPrimary }]}
            placeholder="Search events, workshops, clubs..."
            placeholderTextColor={tokens.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={() => loadDiscover(debouncedSearch)}
            returnKeyType="search"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => { setSearchQuery(''); loadDiscover(''); }}>
              <Ionicons name="close-circle" size={16} color={tokens.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Filter Chips */}
      <View style={styles.filtersScrollContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersRow}>
          {filters.map((f) => {
            const active = activeFilter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                style={[
                  styles.filterChip,
                  { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline },
                  active && { backgroundColor: tokens.accentPrimary, borderColor: tokens.accentPrimary },
                ]}
                onPress={() => toggleFilter(f.id)}
              >
                <Ionicons
                  name={f.icon as any}
                  size={13}
                  color={active ? tokens.accentOnPrimary : tokens.textSecondary}
                />
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? tokens.accentOnPrimary : tokens.textSecondary },
                    active && styles.filterTextActive,
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Feed */}
      {loading ? (
        <SkeletonCard count={3} />
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.feed}
          initialNumToRender={8}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews={Platform.OS === 'android'}
          ListHeaderComponent={
            <>
              {clubs.length > 0 && !activeFilter && !searchQuery && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: tokens.textPrimary }]}>Active Campus Clubs</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.clubsRow}>
                    {clubs.map((c) => (
                      <TouchableOpacity
                        key={c.id}
                        style={styles.clubPill}
                        onPress={() => router.push(`/club/${c.slug}`)}
                      >
                        <View style={[styles.clubAvatar, { backgroundColor: tokens.accentSoftTint, borderColor: tokens.borderHairline }]}>
                          <Text style={[styles.clubAvatarText, { color: tokens.accentPrimary }]}>{c.name[0]}</Text>
                        </View>
                        <Text style={[styles.clubPillName, { color: tokens.textSecondary }]} numberOfLines={1}>
                          {c.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              {happeningSoon.length > 0 && !activeFilter && !searchQuery && (
                <View style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <Ionicons name="time-outline" size={16} color={tokens.accentSecondary} />
                    <Text style={[styles.sectionTitle, { color: tokens.textPrimary, marginBottom: 0 }]}>Happening Soon</Text>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carouselRow}>
                    {happeningSoon.map((item) => (
                      <TouchableOpacity
                        key={item.id}
                        style={[styles.carouselCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
                        onPress={() => router.push(`/event/${item.id}`)}
                      >
                        <View style={[styles.carouselImage, { backgroundColor: tokens.bgElevated }]}>
                          {item.flyer_image_url ? (
                            <Image source={{ uri: item.flyer_image_url }} style={styles.img} />
                          ) : (
                            <View style={styles.imgPlaceholder}>
                              <Ionicons name="image-outline" size={32} color={tokens.textMuted} />
                            </View>
                          )}
                        </View>
                        <View style={styles.carouselContent}>
                          <Text style={[styles.carouselDate, { color: tokens.accentPrimary }]}>
                            {new Date(item.start_time).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                          </Text>
                          <Text style={[styles.carouselTitle, { color: tokens.textPrimary }]} numberOfLines={1}>
                            {item.title}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              <Text style={[styles.sectionTitle, { color: tokens.textPrimary, marginTop: 8 }]}>
                Explore All Events ({events.length})
              </Text>
            </>
          }
          renderItem={({ item }) => {
            const startDate = new Date(item.start_time);
            const coHosts = [item.primary_club, ...(item.co_hosts || [])].filter(Boolean);
            const coHostLabel = formatCoHostLabel(coHosts);

            return (
              <TouchableOpacity
                style={[styles.feedCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
                onPress={() => router.push(`/event/${item.id}`)}
                activeOpacity={0.8}
              >
                <View style={[styles.flyerContainer, { backgroundColor: tokens.bgElevated }]}>
                  {item.flyer_image_url ? (
                    <Image source={{ uri: item.flyer_image_url }} style={styles.feedImg} />
                  ) : (
                    <View style={styles.feedImgPlaceholder}>
                      <Ionicons name="calendar-outline" size={40} color={tokens.textMuted} />
                    </View>
                  )}
                  {item.perks && item.perks.length > 0 && (
                    <View style={styles.perksOverlay}>
                      {item.perks.map((p: any) => {
                        const perkObj = PERKS[p as keyof typeof PERKS];
                        return (
                          <View
                            key={p}
                            style={[
                              styles.perkChip,
                              { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline },
                            ]}
                          >
                            <Ionicons
                              name={(perkObj?.ionicon || 'sparkles-outline') as any}
                              size={11}
                              color={tokens.accentPrimary}
                            />
                            <Text style={[styles.perkLabel, { color: tokens.textPrimary }]}>
                              {perkObj?.label || p}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>

                <View style={styles.feedCardBody}>
                  <View style={styles.hostRow}>
                    <Text style={[styles.hostName, { color: tokens.accentPrimary }]} numberOfLines={1}>
                      {coHostLabel || item.primary_club?.name}
                    </Text>
                    <Text style={[styles.feedDate, { color: tokens.textSecondary }]}>
                      {startDate.toLocaleDateString([], { month: 'short', day: 'numeric' })} • {startDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                    </Text>
                  </View>

                  <Text style={[styles.feedTitle, { color: tokens.textPrimary }]} numberOfLines={2}>
                    {item.title}
                  </Text>

                  <View style={[styles.feedFooter, { borderTopColor: tokens.borderHairline }]}>
                    <View style={styles.locationRow}>
                      <Ionicons name="location-outline" size={13} color={tokens.textMuted} />
                      <Text style={[styles.feedLocation, { color: tokens.textSecondary }]} numberOfLines={1}>
                        {item.location_name}
                      </Text>
                    </View>
                    <Text style={[styles.feedGoing, { color: tokens.statusSuccess }]}>
                      {item.going_count || 0} Going
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchRow: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
  },
  filtersScrollContainer: {
    paddingBottom: 10,
  },
  filtersRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 9999,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '500',
  },
  filterTextActive: {
    fontWeight: '600',
  },
  feed: {
    padding: 16,
    paddingTop: 4,
    gap: 14,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    marginBottom: 12,
  },
  clubsRow: {
    gap: 12,
  },
  clubPill: {
    alignItems: 'center',
    width: 80,
  },
  clubAvatar: {
    width: 52,
    height: 52,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginBottom: 6,
  },
  clubAvatarText: {
    fontSize: 18,
    fontWeight: '600',
  },
  clubPillName: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  carouselRow: {
    gap: 12,
  },
  carouselCard: {
    width: 200,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
  },
  carouselImage: {
    width: '100%',
    height: 110,
  },
  img: {
    width: '100%',
    height: '100%',
  },
  imgPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  carouselContent: {
    padding: 10,
  },
  carouselDate: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    fontVariant: ['tabular-nums'],
  },
  carouselTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  feedCard: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
  },
  flyerContainer: {
    width: '100%',
    height: 176,
    position: 'relative',
  },
  feedImg: {
    width: '100%',
    height: '100%',
  },
  feedImgPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  perksOverlay: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    gap: 6,
  },
  perkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  perkLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  feedCardBody: {
    padding: 14,
  },
  hostRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  hostName: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  feedDate: {
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  feedTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
    marginBottom: 8,
  },
  feedFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  feedLocation: {
    fontSize: 12,
    flex: 1,
  },
  feedGoing: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
