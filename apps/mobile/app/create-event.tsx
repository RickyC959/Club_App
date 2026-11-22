import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Image,
  Switch,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { apiClient } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { useAppTheme } from '../lib/theme-context';

export default function CreateEventScreen() {
  const router = useRouter();
  const { user, managedClubs } = useAuth();
  const { scheme, accentColor } = useAppTheme();
  const primaryColor = accentColor || scheme.primary;

  // Mode: flyer | paste | manual
  const [inputMode, setInputMode] = useState<'flyer' | 'paste' | 'manual'>('flyer');

  // Form Fields
  const [selectedClubId, setSelectedClubId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationName, setLocationName] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [startTime, setStartTime] = useState(
    new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 16)
  );
  const [endTime, setEndTime] = useState(
    new Date(Date.now() + 26 * 3600 * 1000).toISOString().slice(0, 16)
  );
  const [flyerUrl, setFlyerUrl] = useState('');
  const [selectedPerks, setSelectedPerks] = useState<string[]>([]);
  const [maxCapacity, setMaxCapacity] = useState('');
  const [isRecurringWeekly, setIsRecurringWeekly] = useState(false);

  // AI & Parsing State
  const [pasteText, setPasteText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [lowConfidenceFields, setLowConfidenceFields] = useState<string[]>([]);
  const [suggestedCoHosts, setSuggestedCoHosts] = useState<any[]>([]);
  const [selectedCoHostIds, setSelectedCoHostIds] = useState<string[]>([]);

  // Submitting
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (managedClubs && managedClubs.length > 0 && !selectedClubId) {
      setSelectedClubId(managedClubs[0].id);
    }
  }, [managedClubs, selectedClubId]);

  const availablePerks = ['Free Food', 'Boba', 'Merch', 'Networking', 'Raffle', 'Workshop'];

  const togglePerk = (perk: string) => {
    if (selectedPerks.includes(perk)) {
      setSelectedPerks(selectedPerks.filter((p) => p !== perk));
    } else {
      setSelectedPerks([...selectedPerks, perk]);
    }
  };

  const handlePickFlyer = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setFlyerUrl(asset.uri);
        // Call AI Flyer parse with fallback
        parseFlyerData({ flyer_image_url: asset.uri });
      }
    } catch (err) {
      console.error('Image picker error:', err);
      Alert.alert('Error', 'Could not open image library.');
    }
  };

  const handleParseText = () => {
    if (!pasteText.trim()) {
      Alert.alert('Empty Text', 'Please paste flyer or announcement text first.');
      return;
    }
    parseFlyerData({ raw_text: pasteText.trim() });
  };

  const parseFlyerData = async (payload: { flyer_image_url?: string; raw_text?: string }) => {
    setIsParsing(true);
    try {
      const res = await apiClient.POST('/flyers/parse', {
        body: payload,
      });

      if (res.data) {
        const data = res.data;
        if (data.title) setTitle(data.title);
        if (data.description) setDescription(data.description);
        if (data.start_time_iso) setStartTime(data.start_time_iso.slice(0, 16));
        if (data.end_time_iso) setEndTime(data.end_time_iso.slice(0, 16));
        if (data.matched_building || data.location_raw) {
          setLocationName(data.matched_building || data.location_raw || '');
        }
        if (data.perks && data.perks.length > 0) {
          setSelectedPerks(Array.from(new Set([...selectedPerks, ...data.perks])));
        }
        if (data.suggested_cohosts) {
          setSuggestedCoHosts(data.suggested_cohosts);
        }
        if (data.low_confidence_fields) {
          setLowConfidenceFields(data.low_confidence_fields);
        }

        Alert.alert(
          'Flyer Parsed by AI!',
          data.low_confidence_fields && data.low_confidence_fields.length > 0
            ? 'Some fields have amber highlights where confidence was low. Please double-check them.'
            : 'Details extracted successfully.'
        );
      }
    } catch (err) {
      console.error('Failed parsing flyer:', err);
      Alert.alert('Parse Error', 'AI could not parse flyer. You can fill details manually.');
    } finally {
      setIsParsing(false);
    }
  };

  const isLowConfidence = (fieldName: string) => {
    return lowConfidenceFields.includes(fieldName);
  };

  const handleSubmit = async () => {
    if (!selectedClubId) {
      Alert.alert('Host Club Required', 'Please select which club is hosting this event.');
      return;
    }
    if (!title.trim()) {
      Alert.alert('Title Required', 'Please enter a title for your event.');
      return;
    }
    if (!locationName.trim()) {
      Alert.alert('Location Required', 'Please enter a location name or room number.');
      return;
    }

    setIsSubmitting(true);
    try {
      const startIso = new Date(startTime).toISOString();
      const endIso = new Date(endTime).toISOString();

      const payload = {
        title: title.trim(),
        description: description.trim(),
        start_time: startIso,
        end_time: endIso,
        location_name: locationName.trim(),
        location_address: locationAddress.trim(),
        flyer_image_url: flyerUrl || undefined,
        perks: selectedPerks,
        status: 'published',
        visibility: 'hub_only',
        max_capacity: maxCapacity ? parseInt(maxCapacity, 10) : undefined,
        primary_club_id: selectedClubId,
        co_host_club_ids: selectedCoHostIds,
      };

      let res;
      if (isRecurringWeekly) {
        res = await apiClient.POST('/events/bulk-recurring', {
          body: {
            ...payload,
            frequency: 'weekly',
            occurrences_count: 4,
            excluded_dates: [],
          },
        });
      } else {
        res = await apiClient.POST('/events', {
          body: payload,
        });
      }

      if (res.data) {
        const createdEvent = Array.isArray(res.data) ? res.data[0] : res.data;
        Alert.alert('Success!', 'Your event has been published to campus.', [
          {
            text: 'View Event',
            onPress: () => router.replace(`/event/${createdEvent.id}`),
          },
        ]);
      }
    } catch (err) {
      console.error('Failed creating event:', err);
      Alert.alert('Creation Failed', 'Could not create event. Please check inputs.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: scheme.background }]}>
      {/* Top Action Header */}
      <View style={[styles.header, { backgroundColor: scheme.surface, borderBottomColor: scheme.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
          <Text style={[styles.headerBtnTextCancel, { color: scheme.textSecondary }]}>Cancel</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: scheme.text }]}>New Event</Text>
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={isSubmitting}
          style={[styles.headerBtn, styles.headerBtnPublish, { backgroundColor: primaryColor }]}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.headerBtnTextPublish}>Publish</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* 3-Path Input Mode Selector */}
        <View style={styles.modeTabs}>
          <TouchableOpacity
            style={[styles.modeTab, inputMode === 'flyer' && styles.modeTabActive]}
            onPress={() => setInputMode('flyer')}
          >
            <Ionicons
              name="image-outline"
              size={16}
              color={inputMode === 'flyer' ? '#818CF8' : '#94A3B8'}
            />
            <Text style={[styles.modeTabText, inputMode === 'flyer' && styles.modeTabTextActive]}>
              AI Flyer
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modeTab, inputMode === 'paste' && styles.modeTabActive]}
            onPress={() => setInputMode('paste')}
          >
            <Ionicons
              name="clipboard-outline"
              size={16}
              color={inputMode === 'paste' ? '#818CF8' : '#94A3B8'}
            />
            <Text style={[styles.modeTabText, inputMode === 'paste' && styles.modeTabTextActive]}>
              Paste Text
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modeTab, inputMode === 'manual' && styles.modeTabActive]}
            onPress={() => setInputMode('manual')}
          >
            <Ionicons
              name="create-outline"
              size={16}
              color={inputMode === 'manual' ? '#818CF8' : '#94A3B8'}
            />
            <Text style={[styles.modeTabText, inputMode === 'manual' && styles.modeTabTextActive]}>
              Manual
            </Text>
          </TouchableOpacity>
        </View>

        {/* Path 1: Flyer Upload Box */}
        {inputMode === 'flyer' && (
          <View style={styles.parserBox}>
            {flyerUrl ? (
              <View style={styles.flyerPreviewBox}>
                <Image source={{ uri: flyerUrl }} style={styles.flyerThumb} />
                <TouchableOpacity
                  style={styles.changeFlyerBtn}
                  onPress={handlePickFlyer}
                >
                  <Text style={styles.changeFlyerText}>Choose Different Image</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.dropZone}
                onPress={handlePickFlyer}
                activeOpacity={0.8}
              >
                <Ionicons name="cloud-upload-outline" size={36} color="#818CF8" />
                <Text style={styles.dropZoneTitle}>Select Flyer Image</Text>
                <Text style={styles.dropZoneSub}>
                  Gemini AI will extract Title, Time, Location & Co-hosts automatically.
                </Text>
              </TouchableOpacity>
            )}
            {isParsing && (
              <View style={styles.parsingRow}>
                <ActivityIndicator size="small" color="#818CF8" />
                <Text style={styles.parsingText}>Analyzing flyer with Gemini 1.5 Flash...</Text>
              </View>
            )}
          </View>
        )}

        {/* Path 2: Paste Raw Text */}
        {inputMode === 'paste' && (
          <View style={styles.parserBox}>
            <TextInput
              style={styles.pasteTextInput}
              placeholder="Paste Instagram caption, Discord announcement, or flyer text here..."
              placeholderTextColor="#64748B"
              multiline
              numberOfLines={4}
              value={pasteText}
              onChangeText={setPasteText}
            />
            <TouchableOpacity
              style={styles.parseBtn}
              onPress={handleParseText}
              disabled={isParsing}
            >
              {isParsing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                  <Text style={styles.parseBtnText}>Parse with Gemini AI</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* FORM INPUTS */}
        <View style={styles.formSection}>
          {/* Host Club Picker */}
          <Text style={styles.label}>Host Club *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
            {managedClubs && managedClubs.length > 0 ? (
              managedClubs.map((club) => {
                const isSelected = selectedClubId === club.id;
                return (
                  <TouchableOpacity
                    key={club.id}
                    style={[styles.clubSelectChip, isSelected && styles.clubSelectChipActive]}
                    onPress={() => setSelectedClubId(club.id)}
                  >
                    <Text
                      style={[
                        styles.clubSelectChipText,
                        isSelected && styles.clubSelectChipTextActive,
                      ]}
                    >
                      {club.name}
                    </Text>
                  </TouchableOpacity>
                );
              })
            ) : (
              <Text style={styles.noClubText}>
                You must be an officer of at least one club to publish.
              </Text>
            )}
          </ScrollView>

          {/* Event Title */}
          <Text style={styles.label}>Event Title *</Text>
          <TextInput
            style={[
              styles.input,
              isLowConfidence('title') && styles.inputAmber,
            ]}
            placeholder="e.g., Boba Social & Tech Talk"
            placeholderTextColor="#64748B"
            value={title}
            onChangeText={setTitle}
          />

          {/* Description */}
          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Tell students what to expect, who can attend, schedule..."
            placeholderTextColor="#64748B"
            multiline
            numberOfLines={3}
            value={description}
            onChangeText={setDescription}
          />

          {/* Location */}
          <Text style={styles.label}>Location Name *</Text>
          <TextInput
            style={[
              styles.input,
              isLowConfidence('location_raw') && styles.inputAmber,
            ]}
            placeholder="e.g., GSU Ballroom / Photonics 206"
            placeholderTextColor="#64748B"
            value={locationName}
            onChangeText={setLocationName}
          />

          <Text style={styles.label}>Address / Room Details (Optional)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., 775 Commonwealth Ave"
            placeholderTextColor="#64748B"
            value={locationAddress}
            onChangeText={setLocationAddress}
          />

          {/* Date & Time */}
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Starts At (YYYY-MM-DDTHH:MM) *</Text>
              <TextInput
                style={[
                  styles.input,
                  isLowConfidence('start_time_iso') && styles.inputAmber,
                ]}
                value={startTime}
                onChangeText={setStartTime}
                placeholder="2026-10-24T18:00"
                placeholderTextColor="#64748B"
              />
            </View>
            <View style={{ width: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Ends At *</Text>
              <TextInput
                style={[
                  styles.input,
                  isLowConfidence('end_time_iso') && styles.inputAmber,
                ]}
                value={endTime}
                onChangeText={setEndTime}
                placeholder="2026-10-24T20:00"
                placeholderTextColor="#64748B"
              />
            </View>
          </View>

          {/* Perks */}
          <Text style={styles.label}>Perks & Freebies</Text>
          <View style={styles.perksRow}>
            {availablePerks.map((perk) => {
              const active = selectedPerks.includes(perk);
              return (
                <TouchableOpacity
                  key={perk}
                  style={[styles.perkChip, active && styles.perkChipActive]}
                  onPress={() => togglePerk(perk)}
                >
                  <Ionicons
                    name={active ? 'checkmark-circle' : 'add-circle-outline'}
                    size={14}
                    color={active ? '#FBBF24' : '#94A3B8'}
                  />
                  <Text style={[styles.perkChipText, active && styles.perkChipTextActive]}>
                    {perk}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Max Capacity */}
          <Text style={styles.label}>Max Capacity (Leave blank for unlimited)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., 60 (triggers waitlist when full)"
            placeholderTextColor="#64748B"
            keyboardType="numeric"
            value={maxCapacity}
            onChangeText={setMaxCapacity}
          />

          {/* Weekly Recurrence Toggle */}
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchLabel}>Weekly Recurrence</Text>
              <Text style={styles.switchSub}>
                Automatically generates 4 weekly occurrences on the same day/time
              </Text>
            </View>
            <Switch
              trackColor={{ false: '#334155', true: '#818CF8' }}
              thumbColor={isRecurringWeekly ? '#FFFFFF' : '#94A3B8'}
              value={isRecurringWeekly}
              onValueChange={setIsRecurringWeekly}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  headerBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  headerBtnPublish: {
    backgroundColor: '#6366F1',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  headerBtnTextCancel: {
    color: '#94A3B8',
    fontSize: 14,
  },
  headerBtnTextPublish: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 60,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  modeTabActive: {
    backgroundColor: '#312E81',
  },
  modeTabText: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '500',
  },
  modeTabTextActive: {
    color: '#F8FAFC',
    fontWeight: '700',
  },
  parserBox: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  dropZone: {
    borderWidth: 2,
    borderColor: '#4338CA',
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
  },
  dropZoneTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#F8FAFC',
    marginTop: 8,
  },
  dropZoneSub: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 4,
  },
  flyerPreviewBox: {
    alignItems: 'center',
  },
  flyerThumb: {
    width: '100%',
    height: 180,
    borderRadius: 10,
  },
  changeFlyerBtn: {
    marginTop: 10,
  },
  changeFlyerText: {
    color: '#818CF8',
    fontSize: 13,
    fontWeight: '600',
  },
  parsingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 8,
  },
  parsingText: {
    color: '#A5B4FC',
    fontSize: 12,
  },
  pasteTextInput: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 12,
    color: '#F8FAFC',
    fontSize: 13,
    minHeight: 80,
    borderWidth: 1,
    borderColor: '#334155',
  },
  parseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6366F1',
    borderRadius: 8,
    paddingVertical: 10,
    marginTop: 10,
    gap: 6,
  },
  parseBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  formSection: {
    gap: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
    marginBottom: 4,
  },
  input: {
    backgroundColor: '#1E293B',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 14,
  },
  inputAmber: {
    borderColor: '#F59E0B',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
  },
  textArea: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  chipsScroll: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  clubSelectChip: {
    backgroundColor: '#1E293B',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  clubSelectChipActive: {
    backgroundColor: '#4338CA',
    borderColor: '#6366F1',
  },
  clubSelectChipText: {
    color: '#94A3B8',
    fontSize: 13,
  },
  clubSelectChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  noClubText: {
    color: '#EF4444',
    fontSize: 13,
  },
  row: {
    flexDirection: 'row',
  },
  perksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  perkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 4,
  },
  perkChipActive: {
    borderColor: '#FBBF24',
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
  },
  perkChipText: {
    fontSize: 12,
    color: '#94A3B8',
  },
  perkChipTextActive: {
    color: '#FBBF24',
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 14,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  switchSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
});
