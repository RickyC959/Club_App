import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { useAppTheme } from '../../lib/theme-context';

export default function QuickFollowScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { tokens } = useAppTheme();
  const [clubs, setClubs] = useState<any[]>([]);
  const [followedClubIds, setFollowedClubIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadClubs() {
      try {
        const res = await apiClient.GET('/clubs', {
          params: { query: { hub_id: user?.active_hub_id || undefined } },
        });
        if (res.data) {
          const list = res.data as any[];
          setClubs(list);
          const initialFollowed = list.filter((c: any) => c.user_role).map((c: any) => c.id);
          setFollowedClubIds(initialFollowed);
        }
      } catch (err) {
        console.error('Failed loading clubs:', err);
      } finally {
        setLoading(false);
      }
    }
    loadClubs();
  }, [user]);

  const handleToggleFollow = async (clubId: string) => {
    const isFollowed = followedClubIds.includes(clubId);
    if (isFollowed) {
      setFollowedClubIds(followedClubIds.filter((id) => id !== clubId));
      try {
        await apiClient.DELETE('/clubs/{club_id}/follow', {
          params: { path: { club_id: clubId } },
        });
      } catch {}
    } else {
      setFollowedClubIds([...followedClubIds, clubId]);
      try {
        await apiClient.POST('/clubs/{club_id}/follow', {
          params: { path: { club_id: clubId } },
        });
      } catch {}
    }
  };

  const handleFinish = () => {
    router.replace('/(tabs)');
  };

  return (
    <View style={[styles.container, { backgroundColor: tokens.bgApp }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Follow Active Clubs</Text>
        <Text style={[styles.subtitle, { color: tokens.textSecondary }]}>
          Follow clubs on your campus to auto-populate your calendar with their upcoming workshops and meetups.
        </Text>
      </View>

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={tokens.accentPrimary} />
        </View>
      ) : (
        <FlatList
          data={clubs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const isFollowed = followedClubIds.includes(item.id);
            return (
              <View style={[styles.clubCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
                <View style={styles.clubInfo}>
                  <View style={[styles.avatar, { backgroundColor: tokens.accentSoftTint, borderColor: tokens.borderHairline }]}>
                    <Text style={[styles.avatarText, { color: tokens.accentPrimary }]}>{item.name[0]}</Text>
                  </View>
                  <View style={styles.textDetails}>
                    <Text style={[styles.clubName, { color: tokens.textPrimary }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.clubDesc, { color: tokens.textSecondary }]} numberOfLines={1}>
                      {item.description || 'Campus student organization'}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[
                    styles.followButton,
                    isFollowed
                      ? { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline, borderWidth: 1 }
                      : { backgroundColor: tokens.accentPrimary },
                  ]}
                  onPress={() => handleToggleFollow(item.id)}
                >
                  <Text
                    style={[
                      styles.followButtonText,
                      { color: isFollowed ? tokens.textSecondary : tokens.accentOnPrimary },
                    ]}
                  >
                    {isFollowed ? 'Following' : 'Follow'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          }}
        />
      )}

      <View style={[styles.footer, { borderTopColor: tokens.borderHairline, backgroundColor: tokens.bgApp }]}>
        <TouchableOpacity style={[styles.finishButton, { backgroundColor: tokens.accentPrimary }]} onPress={handleFinish}>
          <Text style={[styles.finishButtonText, { color: tokens.accentOnPrimary }]}>Enter ClubHub Calendar</Text>
          <Ionicons name="arrow-forward" size={16} color={tokens.accentOnPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 24,
    paddingBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    paddingHorizontal: 24,
    gap: 10,
    paddingBottom: 20,
  },
  clubCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  clubInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 9999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '600',
  },
  textDetails: {
    flex: 1,
  },
  clubName: {
    fontSize: 14,
    fontWeight: '600',
  },
  clubDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  followButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9999,
  },
  followButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    padding: 24,
    borderTopWidth: 1,
  },
  finishButton: {
    paddingVertical: 14,
    borderRadius: 8,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
