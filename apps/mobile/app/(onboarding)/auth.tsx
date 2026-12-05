import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../lib/auth-context';
import { useAppTheme } from '../../lib/theme-context';

export default function AuthScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const { tokens } = useAppTheme();

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [eduEmail, setEduEmail] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSignIn = async () => {
    if (!email) {
      setErrorMsg('Please enter an email address');
      return;
    }
    if (!ageConfirmed) {
      setErrorMsg('You must certify that you are at least 13 years old to continue.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    const ok = await login(email, name || undefined, eduEmail || undefined, true);
    setLoading(false);
    if (ok) {
      router.replace('/(onboarding)/interests');
    } else {
      setErrorMsg('Failed to sign in. Please verify your connection.');
    }
  };

  const handleQuickDemo = async (demoEmail: string, demoName: string, demoEdu: string) => {
    setLoading(true);
    setErrorMsg('');
    const ok = await login(demoEmail, demoName, demoEdu, true);
    setLoading(false);
    if (ok) {
      router.replace('/(onboarding)/interests');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: tokens.bgApp }]}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <View style={[styles.badge, { backgroundColor: tokens.accentSoftTint, borderColor: tokens.borderHairline }]}>
            <Ionicons name="compass-outline" size={14} color={tokens.accentPrimary} />
            <Text style={[styles.badgeText, { color: tokens.accentPrimary }]}>Welcome to ClubHub</Text>
          </View>
          <Text style={[styles.title, { color: tokens.textPrimary }]}>Never Miss Campus Life Again</Text>
          <Text style={[styles.subtitle, { color: tokens.textSecondary }]}>
            One calendar for club discovery, collaborative events, and digital RSVP passes.
          </Text>
        </View>

        {errorMsg ? (
          <View style={[styles.errorBox, { backgroundColor: tokens.statusDestructiveTint, borderColor: tokens.statusDestructive }]}>
            <Text style={[styles.errorText, { color: tokens.statusDestructive }]}>{errorMsg}</Text>
          </View>
        ) : null}

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: tokens.textSecondary }]}>Personal or Primary Email</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: tokens.bgSurface,
                  borderColor: tokens.borderHairline,
                  color: tokens.textPrimary,
                },
              ]}
              placeholder="alex@gmail.com"
              placeholderTextColor={tokens.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: tokens.textSecondary }]}>University (.edu) Email (Optional)</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: tokens.bgSurface,
                  borderColor: tokens.borderHairline,
                  color: tokens.textPrimary,
                },
              ]}
              placeholder="alex@bu.edu (Auto-connects Hub)"
              placeholderTextColor={tokens.textMuted}
              value={eduEmail}
              onChangeText={setEduEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: tokens.textSecondary }]}>Your Name</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: tokens.bgSurface,
                  borderColor: tokens.borderHairline,
                  color: tokens.textPrimary,
                },
              ]}
              placeholder="Alex Rivera"
              placeholderTextColor={tokens.textMuted}
              value={name}
              onChangeText={setName}
            />
          </View>

          <TouchableOpacity
            style={styles.ageGateRow}
            activeOpacity={0.8}
            onPress={() => {
              setAgeConfirmed(!ageConfirmed);
              if (!ageConfirmed) setErrorMsg('');
            }}
          >
            <View
              style={[
                styles.checkbox,
                { borderColor: tokens.borderHairline, backgroundColor: tokens.bgSurface },
                ageConfirmed && { backgroundColor: tokens.accentPrimary, borderColor: tokens.accentPrimary },
              ]}
            >
              {ageConfirmed && <Ionicons name="checkmark" size={14} color={tokens.accentOnPrimary} />}
            </View>
            <Text style={[styles.ageGateText, { color: tokens.textSecondary }]}>
              I certify that I am at least 13 years of age and agree to the ClubHub Terms & Privacy Policy.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.primaryButton,
              { backgroundColor: tokens.accentPrimary },
              loading && styles.buttonDisabled,
            ]}
            onPress={handleSignIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={tokens.accentOnPrimary} />
            ) : (
              <Text style={[styles.primaryButtonText, { color: tokens.accentOnPrimary }]}>Continue</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={[styles.demoSection, { borderTopColor: tokens.borderHairline }]}>
          <Text style={[styles.demoTitle, { color: tokens.textSecondary }]}>Quick Demo Logins</Text>
          <TouchableOpacity
            style={[styles.demoCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
            onPress={() => handleQuickDemo('officer@bu.edu', 'Sarah Chen', 'officer@bu.edu')}
          >
            <View style={styles.demoCardLeft}>
              <Ionicons name="school-outline" size={16} color={tokens.accentPrimary} />
              <Text style={[styles.demoCardText, { color: tokens.textPrimary }]}>Sarah Chen (Club Officer)</Text>
            </View>
            <Text style={[styles.demoEmail, { color: tokens.accentPrimary }]}>officer@bu.edu</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.demoCard, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}
            onPress={() => handleQuickDemo('student@bu.edu', 'Alex Rivera', 'student@bu.edu')}
          >
            <View style={styles.demoCardLeft}>
              <Ionicons name="person-outline" size={16} color={tokens.accentPrimary} />
              <Text style={[styles.demoCardText, { color: tokens.textPrimary }]}>Alex Rivera (Student Member)</Text>
            </View>
            <Text style={[styles.demoEmail, { color: tokens.accentPrimary }]}>student@bu.edu</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    padding: 24,
    justifyContent: 'center',
    minHeight: '100%',
  },
  header: {
    alignItems: 'center',
    marginBottom: 28,
    marginTop: 20,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9999,
    borderWidth: 1,
    marginBottom: 16,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  title: {
    fontSize: 26,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
    paddingHorizontal: 12,
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 13,
    textAlign: 'center',
  },
  form: {
    gap: 16,
  },
  inputGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
  },
  primaryButton: {
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  demoSection: {
    marginTop: 32,
    borderTopWidth: 1,
    paddingTop: 20,
    gap: 10,
  },
  demoTitle: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  demoCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  demoCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  demoCardText: {
    fontSize: 13,
    fontWeight: '500',
  },
  demoEmail: {
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  ageGateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ageGateText: {
    fontSize: 12,
    flex: 1,
    lineHeight: 17,
  },
});
