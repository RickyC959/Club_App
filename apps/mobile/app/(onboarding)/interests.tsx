import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { DEFAULT_INTEREST_TAGS } from '@clubhub/shared';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';

export default function InterestsScreen() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [selectedTags, setSelectedTags] = useState<string[]>(user?.interest_tags || []);
  const [saving, setSaving] = useState(false);

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter((t) => t !== tag));
    } else {
      if (selectedTags.length < 5) {
        setSelectedTags([...selectedTags, tag]);
      }
    }
  };

  const handleContinue = async () => {
    setSaving(true);
    try {
      await apiClient.PATCH('/users/me', {
        body: { interest_tags: selectedTags },
      });
      await refreshUser();
      router.push('/(onboarding)/quick-follow');
    } catch (err) {
      console.error('Failed saving interests:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>What are you into?</Text>
        <Text style={styles.subtitle}>
          Select 3 to 5 interests to rank the most relevant club events and collabs on your Discover feed.
        </Text>

        <ScrollView contentContainerStyle={styles.tagGrid} showsVerticalScrollIndicator={false}>
          {DEFAULT_INTEREST_TAGS.map((tag) => {
            const isSelected = selectedTags.includes(tag);
            return (
              <TouchableOpacity
                key={tag}
                style={[styles.tagPill, isSelected && styles.tagPillSelected]}
                onPress={() => toggleTag(tag)}
                activeOpacity={0.7}
              >
                <Text style={[styles.tagText, isSelected && styles.tagTextSelected]}>
                  {isSelected ? '✓ ' : '+ '} {tag}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.footer}>
        <Text style={styles.countText}>{selectedTags.length} of 5 selected</Text>
        <TouchableOpacity
          style={[styles.button, selectedTags.length === 0 && styles.buttonDisabled]}
          disabled={selectedTags.length === 0 || saving}
          onPress={handleContinue}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Continue ({selectedTags.length})</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    justifyContent: 'space-between',
  },
  content: {
    flex: 1,
    padding: 24,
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
    marginBottom: 24,
  },
  tagGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingBottom: 20,
  },
  tagPill: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  tagPillSelected: {
    backgroundColor: '#4F46E5',
    borderColor: '#6366F1',
  },
  tagText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  tagTextSelected: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  footer: {
    padding: 24,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
  button: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
});
