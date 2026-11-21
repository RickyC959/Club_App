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

export default function AuthScreen() {
  const router = useRouter();
  const { login } = useAuth();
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
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>✨ Welcome to ClubHub</Text>
          </View>
          <Text style={styles.title}>Never Miss Campus Life Again</Text>
          <Text style={styles.subtitle}>
            One calendar for club discovery, collaborative events, and digital RSVP passes.
          </Text>
        </View>

        {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Personal or Primary Email</Text>
            <TextInput
              style={styles.input}
              placeholder="alex@gmail.com"
              placeholderTextColor="#64748B"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>University (.edu) Email (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="alex@bu.edu (Auto-connects Hub)"
              placeholderTextColor="#64748B"
              value={eduEmail}
              onChangeText={setEduEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Your Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Alex Rivera"
              placeholderTextColor="#64748B"
              value={name}
              onChangeText={setName}
            />
          </View>

          {/* Age Gate & Legal Certification */}
          <TouchableOpacity
            style={styles.ageGateRow}
            activeOpacity={0.8}
            onPress={() => {
              setAgeConfirmed(!ageConfirmed);
              if (!ageConfirmed) setErrorMsg('');
            }}
          >
            <View style={[styles.checkbox, ageConfirmed && styles.checkboxChecked]}>
              {ageConfirmed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
            </View>
            <Text style={styles.ageGateText}>
              I certify that I am at least 13 years of age and agree to the ClubHub Terms & Privacy Policy.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.primaryButton, loading && styles.buttonDisabled]}
            onPress={handleSignIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>Continue</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Quick Demo Personas */}
        <View style={styles.demoSection}>
          <Text style={styles.demoTitle}>Quick Demo Logins:</Text>
          <TouchableOpacity
            style={styles.demoCard}
            onPress={() => handleQuickDemo('officer@bu.edu', 'Sarah Chen', 'officer@bu.edu')}
          >
            <Text style={styles.demoCardText}>🎓 Sarah Chen (Club Officer / E-Board)</Text>
            <Text style={styles.demoEmail}>officer@bu.edu</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.demoCard}
            onPress={() => handleQuickDemo('student@bu.edu', 'Alex Rivera', 'student@bu.edu')}
          >
            <Text style={styles.demoCardText}>🎒 Alex Rivera (Student Member)</Text>
            <Text style={styles.demoEmail}>student@bu.edu</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  scroll: {
    padding: 24,
    justifyContent: 'center',
    minHeight: '100%',
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
    marginTop: 20,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.3)',
    marginBottom: 16,
  },
  badgeText: {
    color: '#818CF8',
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: '#F8FAFC',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 16,
  },
  errorText: {
    color: '#F43F5E',
    fontSize: 13,
    marginBottom: 16,
    textAlign: 'center',
    backgroundColor: 'rgba(244, 63, 94, 0.1)',
    padding: 10,
    borderRadius: 8,
  },
  form: {
    gap: 16,
  },
  inputGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  input: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#FFFFFF',
    fontSize: 15,
  },
  primaryButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 10,
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  demoSection: {
    marginTop: 36,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingTop: 20,
    gap: 10,
  },
  demoTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  demoCard: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  demoCardText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#E2E8F0',
  },
  demoEmail: {
    fontSize: 11,
    color: '#818CF8',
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
    borderWidth: 1.5,
    borderColor: '#475569',
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
  },
  ageGateText: {
    fontSize: 12,
    color: '#94A3B8',
    flex: 1,
    lineHeight: 16,
  },
});
