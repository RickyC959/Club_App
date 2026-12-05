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
  const { managedClubs } = useAuth();
  const { tokens } = useAppTheme();

  const [inputMode, setInputMode] = useState<'flyer' | 'paste' | 'manual'>('flyer');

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

  const [pasteText, setPasteText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [lowConfidenceFields, setLowConfidenceFields] = useState<string[]>([]);
  const [selectedCoHostIds] = useState<string[]>([]);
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
        if (data.low_confidence_fields) {
          setLowConfidenceFields(data.low_confidence_fields);
        }

        Alert.alert(
          'Flyer Parsed',
          data.low_confidence_fields && data.low_confidence_fields.length > 0
            ? 'Some fields have amber highlights where confidence was low. Please double-check them.'
            : 'Details extracted successfully.'
        );
      }
    } catch (err) {
      console.error('Failed parsing flyer:', err);
      Alert.alert('Parse Error', 'Could not parse flyer. You can fill details manually.');
    } finally {
      setIsParsing(false);
    }
  };

  const isLowConfidence = (fieldName: string) => lowConfidenceFields.includes(fieldName);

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
        Alert.alert('Success', 'Your event has been published to campus.', [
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

  const inputStyle = {
    backgroundColor: tokens.bgSurface,
    borderColor: tokens.borderHairline,
    color: tokens.textPrimary,
  };

  const amberStyle = {
    borderColor: tokens.statusWarning,
    backgroundColor: tokens.statusWarningTint,
  };

  return (
    <View style={[styles.container, { backgroundColor: tokens.bgApp }]}>
      <View style={[styles.header, { backgroundColor: tokens.bgSurface, borderBottomColor: tokens.borderHairline }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
          <Text style={[styles.headerBtnTextCancel, { color: tokens.textSecondary }]}>Cancel</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: tokens.textPrimary }]}>New Event</Text>
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={isSubmitting}
          style={[styles.headerBtn, styles.headerBtnPublish, { backgroundColor: tokens.accentPrimary }]}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={tokens.accentOnPrimary} />
          ) : (
            <Text style={[styles.headerBtnTextPublish, { color: tokens.accentOnPrimary }]}>Publish</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={[styles.modeTabs, { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline }]}>
          <TouchableOpacity
            style={[styles.modeTab, inputMode === 'flyer' && { backgroundColor: tokens.bgSurface }]}
            onPress={() => setInputMode('flyer')}
          >
            <Ionicons
              name="image-outline"
              size={16}
              color={inputMode === 'flyer' ? tokens.accentPrimary : tokens.textSecondary}
            />
            <Text
              style={[
                styles.modeTabText,
                { color: inputMode === 'flyer' ? tokens.accentPrimary : tokens.textSecondary },
                inputMode === 'flyer' && styles.modeTabTextActive,
              ]}
            >
              AI Flyer
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modeTab, inputMode === 'paste' && { backgroundColor: tokens.bgSurface }]}
            onPress={() => setInputMode('paste')}
          >
            <Ionicons
              name="clipboard-outline"
              size={16}
              color={inputMode === 'paste' ? tokens.accentPrimary : tokens.textSecondary}
            />
            <Text
              style={[
                styles.modeTabText,
                { color: inputMode === 'paste' ? tokens.accentPrimary : tokens.textSecondary },
                inputMode === 'paste' && styles.modeTabTextActive,
              ]}
            >
              Paste Text
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modeTab, inputMode === 'manual' && { backgroundColor: tokens.bgSurface }]}
            onPress={() => setInputMode('manual')}
          >
            <Ionicons
              name="create-outline"
              size={16}
              color={inputMode === 'manual' ? tokens.accentPrimary : tokens.textSecondary}
            />
            <Text
              style={[
                styles.modeTabText,
                { color: inputMode === 'manual' ? tokens.accentPrimary : tokens.textSecondary },
                inputMode === 'manual' && styles.modeTabTextActive,
              ]}
            >
              Manual
            </Text>
          </TouchableOpacity>
        </View>

        {inputMode === 'flyer' && (
          <View style={[styles.parserBox, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
            {flyerUrl ? (
              <View style={styles.flyerPreviewBox}>
                <Image source={{ uri: flyerUrl }} style={styles.flyerThumb} />
                <TouchableOpacity style={styles.changeFlyerBtn} onPress={handlePickFlyer}>
                  <Text style={[styles.changeFlyerText, { color: tokens.accentPrimary }]}>Choose Different Image</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.dropZone, { borderColor: tokens.borderHairline, backgroundColor: tokens.bgApp }]}
                onPress={handlePickFlyer}
                activeOpacity={0.8}
              >
                <Ionicons name="cloud-upload-outline" size={34} color={tokens.accentPrimary} />
                <Text style={[styles.dropZoneTitle, { color: tokens.textPrimary }]}>Select Flyer Image</Text>
                <Text style={[styles.dropZoneSub, { color: tokens.textSecondary }]}>
                  Automatically extract Title, Time, Location & Co-hosts from your flyer.
                </Text>
              </TouchableOpacity>
            )}
            {isParsing && (
              <View style={styles.parsingRow}>
                <ActivityIndicator size="small" color={tokens.accentPrimary} />
                <Text style={[styles.parsingText, { color: tokens.textSecondary }]}>Analyzing flyer...</Text>
              </View>
            )}
          </View>
        )}

        {inputMode === 'paste' && (
          <View style={[styles.parserBox, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
            <TextInput
              style={[
                styles.pasteTextInput,
                { backgroundColor: tokens.bgApp, borderColor: tokens.borderHairline, color: tokens.textPrimary },
              ]}
              placeholder="Paste caption, announcement, or flyer text here..."
              placeholderTextColor={tokens.textMuted}
              multiline
              numberOfLines={4}
              value={pasteText}
              onChangeText={setPasteText}
            />
            <TouchableOpacity
              style={[styles.parseBtn, { backgroundColor: tokens.accentPrimary }]}
              onPress={handleParseText}
              disabled={isParsing}
            >
              {isParsing ? (
                <ActivityIndicator size="small" color={tokens.accentOnPrimary} />
              ) : (
                <>
                  <Ionicons name="sparkles-outline" size={16} color={tokens.accentOnPrimary} />
                  <Text style={[styles.parseBtnText, { color: tokens.accentOnPrimary }]}>Extract Event Details</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.formSection}>
          <Text style={[styles.label, { color: tokens.textSecondary }]}>Host Club *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
            {managedClubs && managedClubs.length > 0 ? (
              managedClubs.map((club) => {
                const isSelected = selectedClubId === club.id;
                return (
                  <TouchableOpacity
                    key={club.id}
                    style={[
                      styles.clubSelectChip,
                      {
                        backgroundColor: isSelected ? tokens.accentPrimary : tokens.bgSurface,
                        borderColor: isSelected ? tokens.accentPrimary : tokens.borderHairline,
                      },
                    ]}
                    onPress={() => setSelectedClubId(club.id)}
                  >
                    <Text
                      style={[
                        styles.clubSelectChipText,
                        { color: isSelected ? tokens.accentOnPrimary : tokens.textSecondary },
                        isSelected && { fontWeight: '600' },
                      ]}
                    >
                      {club.name}
                    </Text>
                  </TouchableOpacity>
                );
              })
            ) : (
              <Text style={[styles.noClubText, { color: tokens.statusDestructive }]}>
                You must be an officer of at least one club to publish.
              </Text>
            )}
          </ScrollView>

          <Text style={[styles.label, { color: tokens.textSecondary }]}>Event Title *</Text>
          <TextInput
            style={[styles.input, inputStyle, isLowConfidence('title') && amberStyle]}
            placeholder="e.g., Boba Social & Tech Talk"
            placeholderTextColor={tokens.textMuted}
            value={title}
            onChangeText={setTitle}
          />

          <Text style={[styles.label, { color: tokens.textSecondary }]}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea, inputStyle]}
            placeholder="Tell students what to expect, who can attend, schedule..."
            placeholderTextColor={tokens.textMuted}
            multiline
            numberOfLines={3}
            value={description}
            onChangeText={setDescription}
          />

          <Text style={[styles.label, { color: tokens.textSecondary }]}>Location Name *</Text>
          <TextInput
            style={[styles.input, inputStyle, isLowConfidence('location_raw') && amberStyle]}
            placeholder="e.g., GSU Ballroom / Photonics 206"
            placeholderTextColor={tokens.textMuted}
            value={locationName}
            onChangeText={setLocationName}
          />

          <Text style={[styles.label, { color: tokens.textSecondary }]}>Address / Room Details (Optional)</Text>
          <TextInput
            style={[styles.input, inputStyle]}
            placeholder="e.g., 775 Commonwealth Ave"
            placeholderTextColor={tokens.textMuted}
            value={locationAddress}
            onChangeText={setLocationAddress}
          />

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: tokens.textSecondary }]}>Starts At *</Text>
              <TextInput
                style={[styles.input, inputStyle, isLowConfidence('start_time_iso') && amberStyle]}
                value={startTime}
                onChangeText={setStartTime}
                placeholder="2026-10-24T18:00"
                placeholderTextColor={tokens.textMuted}
              />
            </View>
            <View style={{ width: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: tokens.textSecondary }]}>Ends At *</Text>
              <TextInput
                style={[styles.input, inputStyle, isLowConfidence('end_time_iso') && amberStyle]}
                value={endTime}
                onChangeText={setEndTime}
                placeholder="2026-10-24T20:00"
                placeholderTextColor={tokens.textMuted}
              />
            </View>
          </View>

          <Text style={[styles.label, { color: tokens.textSecondary }]}>Perks & Freebies</Text>
          <View style={styles.perksRow}>
            {availablePerks.map((perk) => {
              const active = selectedPerks.includes(perk);
              return (
                <TouchableOpacity
                  key={perk}
                  style={[
                    styles.perkChip,
                    {
                      backgroundColor: active ? tokens.accentSoftTint : tokens.bgSurface,
                      borderColor: active ? tokens.accentPrimary : tokens.borderHairline,
                    },
                  ]}
                  onPress={() => togglePerk(perk)}
                >
                  <Ionicons
                    name={active ? 'checkmark-circle' : 'add-circle-outline'}
                    size={14}
                    color={active ? tokens.accentPrimary : tokens.textSecondary}
                  />
                  <Text
                    style={[
                      styles.perkChipText,
                      { color: active ? tokens.accentPrimary : tokens.textSecondary },
                      active && { fontWeight: '600' },
                    ]}
                  >
                    {perk}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.label, { color: tokens.textSecondary }]}>Max Capacity (Leave blank for unlimited)</Text>
          <TextInput
            style={[styles.input, inputStyle]}
            placeholder="e.g., 60 (triggers waitlist when full)"
            placeholderTextColor={tokens.textMuted}
            keyboardType="numeric"
            value={maxCapacity}
            onChangeText={setMaxCapacity}
          />

          <View style={[styles.switchRow, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.switchLabel, { color: tokens.textPrimary }]}>Weekly Recurrence</Text>
              <Text style={[styles.switchSub, { color: tokens.textSecondary }]}>
                Automatically generates 4 weekly occurrences on the same day/time
              </Text>
            </View>
            <Switch
              trackColor={{ false: tokens.borderHairline, true: tokens.accentPrimary }}
              thumbColor={isRecurringWeekly ? tokens.accentOnPrimary : tokens.textSecondary}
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
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  headerBtnPublish: {
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  headerBtnTextCancel: {
    fontSize: 14,
  },
  headerBtnTextPublish: {
    fontSize: 14,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 60,
  },
  modeTabs: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    padding: 3,
    marginBottom: 16,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 6,
    gap: 6,
  },
  modeTabText: {
    fontSize: 13,
    fontWeight: '500',
  },
  modeTabTextActive: {
    fontWeight: '600',
  },
  parserBox: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
  },
  dropZone: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 10,
    padding: 24,
    alignItems: 'center',
  },
  dropZoneTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 8,
  },
  dropZoneSub: {
    fontSize: 12,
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
    fontSize: 12,
  },
  pasteTextInput: {
    borderRadius: 8,
    padding: 12,
    fontSize: 13,
    minHeight: 80,
    borderWidth: 1,
  },
  parseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingVertical: 10,
    marginTop: 10,
    gap: 6,
  },
  parseBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  formSection: {
    gap: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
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
    borderRadius: 9999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
    borderWidth: 1,
  },
  clubSelectChipText: {
    fontSize: 13,
  },
  noClubText: {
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
    borderRadius: 9999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    gap: 4,
  },
  perkChipText: {
    fontSize: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 14,
    marginTop: 8,
    borderWidth: 1,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  switchSub: {
    fontSize: 12,
    marginTop: 2,
  },
});
