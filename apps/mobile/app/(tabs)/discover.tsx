import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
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
  const { scheme, accentColor } = useAppTheme();
  const primaryColor = accentColor || scheme.primary;

  const [events, setEvents] = useState<any[]>([]);
  const [clubs, setClubs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 350);
  const [activeFilter, setActiveFilter] = useState<string | null>(null);

  const filters = [
    { id: 'tonight', label: '🌙 Tonight' },
    { id: 'weekend', label: '🎉 This Weekend' },
    { id: 'free_food', label: '🍕 Free Food' },
    { id: 'beginner_friendly', label: '🌱 Beginner Friendly' },
  ];

  const loadDiscover = async (queryText?: string) => {
    setLoading(true);
    try {
      const hubId = user?.active_hub_id;
      // If user has no active hub id yet, query hubs to get BU id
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
    <View style={[styles.container, { backgroundColor: scheme.background }]}>
      {/* Search Bar */}
      <View style={styles.searchRow}>
        <View style={[styles.searchBar, { backgroundColor: scheme.surface, borderColor: scheme.border }]}>
          <Ionicons name="search" size={18} color={scheme.textMuted} style={styles.searchIcon} />
          <TextInput
            style={[styles.searchInput, { color: scheme.text }]}
            placeholder="Search events, workshops, clubs..."
            placeholderTextColor={scheme.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={() => loadDiscover(debouncedSearch)}
            returnKeyType="search"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => { setSearchQuery(''); loadDiscover(''); }}>
              <Ionicons name="close-circle" size={16} color={scheme.textMuted} />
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
                  { backgroundColor: scheme.surface, borderColor: scheme.border },
                  active && [styles.filterChipActive, { backgroundColor: primaryColor, borderColor: primaryColor }],
                ]}
                onPress={() => toggleFilter(f.id)}
              >
                <Text style={[styles.filterText, { color: scheme.textSecondary }, active && styles.filterTextActive]}>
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
              {/* Active Clubs Strip */}
              {clubs.length > 0 && !activeFilter && !searchQuery && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: scheme.text }]}>Active Campus Clubs</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.clubsRow}>
                    {clubs.map((c) => (
                      <TouchableOpacity
                        key={c.id}
                        style={styles.clubPill}
                        onPress={() => router.push(`/club/${c.slug}`)}
                      >
                        <View style={[styles.clubAvatar, { backgroundColor: `${primaryColor}20`, borderColor: scheme.border }]}>
                          <Text style={[styles.clubAvatarText, { color: primaryColor }]}>{c.name[0]}</Text>
                        </View>
                        <Text style={[styles.clubPillName, { color: scheme.text }]} numberOfLines={1}>
                          {c.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              {/* Happening Soon Carousel */}
              {happeningSoon.length > 0 && !activeFilter && !searchQuery && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: scheme.text }]}>🔥 Happening Soon</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carouselRow}>
                    {happeningSoon.map((item) => (
                      <TouchableOpacity
                        key={item.id}
                        style={[styles.carouselCard, { backgroundColor: scheme.surface, borderColor: scheme.border }]}
                        onPress={() => router.push(`/event/${item.id}`)}
                      >
                        <View style={[styles.carouselImage, { backgroundColor: scheme.background }]}>
                          {item.flyer_image_url ? (
                            <Image source={{ uri: item.flyer_image_url }} style={styles.img} />
                          ) : (
                            <View style={styles.imgPlaceholder}>
                              <Ionicons name="image-outline" size={32} color={scheme.textMuted} />
                            </View>
                          )}
                        </View>
                        <View style={styles.carouselContent}>
                          <Text style={[styles.carouselDate, { color: primaryColor }]}>
                            {new Date(item.start_time).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                          </Text>
                          <Text style={[styles.carouselTitle, { color: scheme.text }]} numberOfLines={1}>
                            {item.title}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              <Text style={[styles.sectionTitle, { color: scheme.text, marginTop: 8 }]}>Explore All Events ({events.length})</Text>
            </>
          }
          renderItem={({ item }) => {
            const startDate = new Date(item.start_time);
            const coHosts = [item.primary_club, ...(item.co_hosts || [])].filter(Boolean);
            const coHostLabel = formatCoHostLabel(coHosts);

            return (
              <TouchableOpacity
                style={[styles.feedCard, { backgroundColor: scheme.surface, borderColor: scheme.border }]}
                onPress={() => router.push(`/event/${item.id}`)}
                activeOpacity={0.8}
              >
                {/* Event Flyer / Banner */}
                <View style={[styles.flyerContainer, { backgroundColor: scheme.background }]}>
                  {item.flyer_image_url ? (
                    <Image source={{ uri: item.flyer_image_url }} style={styles.feedImg} />
                  ) : (
                    <View style={styles.feedImgPlaceholder}>
                      <Ionicons name="calendar-outline" size={40} color={scheme.textMuted} />
                    </View>
                  )}
                  {/* Perks overlay */}
                  {item.perks && item.perks.length > 0 && (
                    <View style={styles.perksOverlay}>
                      {item.perks.map((p: any) => (
                        <View key={p} style={styles.perkChip}>
                          <Text style={styles.perkIcon}>
                            {PERKS[p as keyof typeof PERKS]?.icon || '✨'}
                          </Text>
                          <Text style={styles.perkLabel}>
                            {PERKS[p as keyof typeof PERKS]?.label || p}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>

                {/* Card Body */}
                <View style={styles.feedCardBody}>
                  <View style={styles.hostRow}>
                    <Text style={[styles.hostName, { color: primaryColor }]} numberOfLines={1}>
                      {coHostLabel || item.primary_club?.name}
                    </Text>
                    <Text style={[styles.feedDate, { color: scheme.textSecondary }]}>
                      {startDate.toLocaleDateString([], { month: 'short', day: 'numeric' })} • {startDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                    </Text>
                  </View>

                  <Text style={[styles.feedTitle, { color: scheme.text }]} numberOfLines={2}>
                    {item.title}
                  </Text>

                  <View style={[styles.feedFooter, { borderTopColor: scheme.border }]}>
                    <Text style={[styles.feedLocation, { color: scheme.textSecondary }]} numberOfLines={1}>
                      📍 {item.location_name}
                    </Text>
                    <Text style={[styles.feedGoing, { color: scheme.badgeText }]}>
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
    backgroundColor: '#0F172A',
  },
  searchRow: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: '#F8FAFC',
  },
  filtersScrollContainer: {
    paddingBottom: 10,
  },
  filtersRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  filterChipActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#6366F1',
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  filterTextActive: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  feed: {
    padding: 16,
    paddingTop: 4,
    gap: 16,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F8FAFC',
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
    borderRadius: 16,
    backgroundColor: '#312E81',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#4338CA',
    marginBottom: 6,
  },
  clubAvatarText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#A5B4FC',
  },
  clubPillName: {
    fontSize: 11,
    color: '#CBD5E1',
    fontWeight: '600',
    textAlign: 'center',
  },
  carouselRow: {
    gap: 12,
  },
  carouselCard: {
    width: 200,
    borderRadius: 16,
    backgroundColor: '#1E293B',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
  },
  carouselImage: {
    width: '100%',
    height: 110,
    backgroundColor: '#0F172A',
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
    fontSize: 10,
    fontWeight: 'bold',
    color: '#818CF8',
    textTransform: 'uppercase',
  },
  carouselTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginTop: 2,
  },
  feedCard: {
    borderRadius: 20,
    backgroundColor: '#1E293B',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
  },
  flyerContainer: {
    width: '100%',
    height: 180,
    backgroundColor: '#0F172A',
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
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  perkIcon: {
    fontSize: 11,
  },
  perkLabel: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#FFFFFF',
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
    fontWeight: '700',
    color: '#818CF8',
    flex: 1,
  },
  feedDate: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  feedTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 8,
  },
  feedFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  feedLocation: {
    fontSize: 12,
    color: '#94A3B8',
    flex: 1,
  },
  feedGoing: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#10B981',
  },
});
