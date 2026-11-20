import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';

export default function QuickFollowScreen() {
  const router = useRouter();
  const { user } = useAuth();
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
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Follow Active Clubs</Text>
        <Text style={styles.subtitle}>
          Follow clubs on your campus to auto-populate your calendar with their upcoming workshops and meetups.
        </Text>
      </View>

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      ) : (
        <FlatList
          data={clubs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const isFollowed = followedClubIds.includes(item.id);
            return (
              <View style={styles.clubCard}>
                <View style={styles.clubInfo}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{item.name[0]}</Text>
                  </View>
                  <View style={styles.textDetails}>
                    <Text style={styles.clubName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.clubDesc} numberOfLines={1}>
                      {item.description || 'Campus student organization'}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.followButton, isFollowed && styles.followButtonActive]}
                  onPress={() => handleToggleFollow(item.id)}
                >
                  <Text style={[styles.followButtonText, isFollowed && styles.followButtonTextActive]}>
                    {isFollowed ? 'Following' : '+ Follow'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          }}
        />
      )}

      <View style={styles.footer}>
        <TouchableOpacity style={styles.finishButton} onPress={handleFinish}>
          <Text style={styles.finishButtonText}>Enter ClubHub Calendar →</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  header: {
    padding: 24,
    paddingBottom: 16,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#F8FAFC',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
    lineHeight: 20,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    paddingHorizontal: 24,
    gap: 12,
    paddingBottom: 20,
  },
  clubCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1E293B',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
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
    borderRadius: 12,
    backgroundColor: '#312E81',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#A5B4FC',
    fontSize: 18,
    fontWeight: 'bold',
  },
  textDetails: {
    flex: 1,
  },
  clubName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  clubDesc: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  followButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#4F46E5',
  },
  followButtonActive: {
    backgroundColor: '#334155',
  },
  followButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  followButtonTextActive: {
    color: '#94A3B8',
  },
  footer: {
    padding: 24,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  finishButton: {
    backgroundColor: '#4F46E5',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  finishButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
