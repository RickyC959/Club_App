import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { DEFAULT_INTEREST_TAGS } from '@clubhub/shared';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { useAppTheme } from '../../lib/theme-context';

export default function InterestsScreen() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const { tokens } = useAppTheme();
  const [selectedTags, setSelectedTags] = useState<string[]>(user?.interest_tags || []);
  const [saving, setSaving] = useState(false);

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter((t) => t !== tag));
    } else if (selectedTags.length < 5) {
      setSelectedTags([...selectedTags, tag]);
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
    <View style={[styles.container, { backgroundColor: tokens.bgApp }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>What are you into?</Text>
        <Text style={[styles.subtitle, { color: tokens.textSecondary }]}>
          Select 3 to 5 interests to rank the most relevant club events and collabs on your Discover feed.
        </Text>

        <ScrollView contentContainerStyle={styles.tagGrid} showsVerticalScrollIndicator={false}>
          {DEFAULT_INTEREST_TAGS.map((tag) => {
            const isSelected = selectedTags.includes(tag);
            return (
              <TouchableOpacity
                key={tag}
                style={[
                  styles.tagPill,
                  {
                    backgroundColor: isSelected ? tokens.accentPrimary : tokens.bgSurface,
                    borderColor: isSelected ? tokens.accentPrimary : tokens.borderHairline,
                  },
                ]}
                onPress={() => toggleTag(tag)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={isSelected ? 'checkmark' : 'add'}
                  size={14}
                  color={isSelected ? tokens.accentOnPrimary : tokens.textSecondary}
                />
                <Text
                  style={[
                    styles.tagText,
                    { color: isSelected ? tokens.accentOnPrimary : tokens.textPrimary },
                    isSelected && { fontWeight: '600' },
                  ]}
                >
                  {tag}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={[styles.footer, { borderTopColor: tokens.borderHairline, backgroundColor: tokens.bgApp }]}>
        <Text style={[styles.countText, { color: tokens.textSecondary }]}>{selectedTags.length} of 5 selected</Text>
        <TouchableOpacity
          style={[
            styles.button,
            { backgroundColor: tokens.accentPrimary },
            selectedTags.length === 0 && styles.buttonDisabled,
          ]}
          disabled={selectedTags.length === 0 || saving}
          onPress={handleContinue}
        >
          {saving ? (
            <ActivityIndicator color={tokens.accentOnPrimary} />
          ) : (
            <Text style={[styles.buttonText, { color: tokens.accentOnPrimary }]}>Continue ({selectedTags.length})</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
  },
  content: {
    flex: 1,
    padding: 24,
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
    marginBottom: 24,
  },
  tagGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingBottom: 20,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 9999,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 14,
    fontWeight: '500',
  },
  footer: {
    padding: 24,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countText: {
    fontSize: 13,
    fontWeight: '500',
  },
  button: {
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 8,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
