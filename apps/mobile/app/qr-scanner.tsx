import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, BarcodeScanningResult } from 'expo-camera';
import { apiClient } from '../lib/api';
import { useAppTheme } from '../lib/theme-context';

export default function QRScannerScreen() {
  const router = useRouter();
  const { scheme, accentColor } = useAppTheme();
  const primaryColor = accentColor || scheme.primary;
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Manual code input for simulator / fallback
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualCode, setManualCode] = useState('');

  const handleBarCodeScanned = async (result: BarcodeScanningResult) => {
    if (scanned || isProcessing) return;
    setScanned(true);
    processQRCode(result.data);
  };

  const processQRCode = async (rawQr: string) => {
    setIsProcessing(true);
    setStatusMessage('Processing QR code...');

    try {
      // 1. Check for QR Login: clubhub://qr-login/{session_token}
      if (rawQr.includes('qr-login')) {
        const parts = rawQr.split('/');
        const sessionToken = parts[parts.length - 1];

        const res = await apiClient.POST('/auth/qr-approve', {
          body: { session_token: sessionToken },
        });

        if (res.data) {
          setStatusMessage('Login Approved! Check your browser.');
          Alert.alert(
            'Web Studio Approved! 🎉',
            'You are now signed into ClubHub Web Studio on your desktop.',
            [{ text: 'Done', onPress: () => router.back() }]
          );
          return;
        }
      }

      // 2. Check for Event Check-In: clubhub://event/{id}/checkin or /events/{id}
      if (rawQr.includes('checkin') || rawQr.includes('/events/') || rawQr.includes('/e/')) {
        let eventId = '';
        if (rawQr.includes('/checkin')) {
          const match = rawQr.match(/(?:events|event)\/([a-zA-Z0-9-]+)\/checkin/);
          if (match) eventId = match[1];
        } else {
          const match = rawQr.match(/(?:events|event|e)\/([a-zA-Z0-9-]+)/);
          if (match) eventId = match[1];
        }

        if (eventId) {
          const res = await apiClient.POST('/events/{event_id}/checkin', {
            params: { path: { event_id: eventId } },
            body: {},
          });

          if (res.data) {
            setStatusMessage('Checked in successfully!');
            Alert.alert(
              'Checked In! 🎟️',
              'Your attendance has been recorded for this event.',
              [
                {
                  text: 'View Event',
                  onPress: () => router.replace(`/event/${eventId}`),
                },
              ]
            );
            return;
          }
        }
      }

      // If unrecognized format
      Alert.alert(
        'Unrecognized QR Code',
        `Scanned payload:\n${rawQr}\n\nThis QR code does not belong to ClubHub.`,
        [
          {
            text: 'Scan Again',
            onPress: () => {
              setScanned(false);
              setIsProcessing(false);
              setStatusMessage(null);
            },
          },
        ]
      );
    } catch (err: any) {
      console.error('QR processing error:', err);
      Alert.alert(
        'Action Failed',
        err?.message || 'Could not complete the action for this QR code.',
        [
          {
            text: 'Try Again',
            onPress: () => {
              setScanned(false);
              setIsProcessing(false);
              setStatusMessage(null);
            },
          },
        ]
      );
    } finally {
      setIsProcessing(false);
    }
  };

  if (!permission) {
    return (
      <View style={[styles.centered, { backgroundColor: scheme.background }]}>
        <ActivityIndicator size="large" color={primaryColor} />
        <Text style={[styles.loadingText, { color: scheme.textSecondary }]}>Checking camera access...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.permissionContainer, { backgroundColor: scheme.background }]}>
        <Ionicons name="camera-outline" size={64} color={primaryColor} />
        <Text style={[styles.permissionTitle, { color: scheme.text }]}>Camera Permission Required</Text>
        <Text style={[styles.permissionSub, { color: scheme.textSecondary }]}>
          ClubHub uses the camera to scan event door check-ins and log in to Web Studio instantly.
        </Text>
        <TouchableOpacity style={[styles.grantBtn, { backgroundColor: primaryColor }]} onPress={requestPermission}>
          <Text style={styles.grantBtnText}>Grant Camera Permission</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.manualBtn}
          onPress={() => setShowManualInput(!showManualInput)}
        >
          <Text style={styles.manualBtnText}>
            {showManualInput ? 'Hide Manual Input' : 'Enter QR Code Manually'}
          </Text>
        </TouchableOpacity>

        {showManualInput && (
          <View style={styles.manualBox}>
            <TextInput
              style={styles.manualInput}
              placeholder="e.g. clubhub://qr-login/..."
              placeholderTextColor="#64748B"
              value={manualCode}
              onChangeText={setManualCode}
            />
            <TouchableOpacity
              style={styles.submitManualBtn}
              onPress={() => processQRCode(manualCode.trim())}
            >
              <Text style={styles.submitManualBtnText}>Submit Code</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFill}
        barcodeScannerSettings={{
          barcodeTypes: ['qr'],
        }}
        onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
      />

      {/* Viewfinder Overlay */}
      <View style={styles.overlay}>
        {/* Top Header */}
        <View style={styles.scannerHeader}>
          <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.scannerTitle}>Scan QR Code</Text>
          <TouchableOpacity
            onPress={() => setShowManualInput(!showManualInput)}
            style={styles.headerIconBtn}
          >
            <Ionicons name="keypad-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Viewfinder Target Box */}
        <View style={styles.viewfinderContainer}>
          <View style={styles.viewfinderBox}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />

            {isProcessing && (
              <View style={styles.processingIndicator}>
                <ActivityIndicator size="large" color="#818CF8" />
              </View>
            )}
          </View>
          <Text style={styles.helperText}>
            Align QR code within the frame to check in or sign in to Web Studio
          </Text>
          {statusMessage && <Text style={styles.statusText}>{statusMessage}</Text>}
        </View>

        {/* Manual entry drawer if toggled */}
        {showManualInput && (
          <View style={styles.bottomManualBox}>
            <TextInput
              style={styles.manualInput}
              placeholder="Enter QR payload or token..."
              placeholderTextColor="#64748B"
              value={manualCode}
              onChangeText={setManualCode}
            />
            <TouchableOpacity
              style={styles.submitManualBtn}
              onPress={() => processQRCode(manualCode.trim())}
            >
              <Text style={styles.submitManualBtnText}>Test QR</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Rescan Button if scanned */}
        {scanned && !isProcessing && (
          <View style={styles.rescanContainer}>
            <TouchableOpacity
              style={styles.rescanBtn}
              onPress={() => {
                setScanned(false);
                setStatusMessage(null);
              }}
            >
              <Ionicons name="refresh" size={18} color="#FFFFFF" />
              <Text style={styles.rescanText}>Scan Another Code</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  centered: {
    flex: 1,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    color: '#94A3B8',
    fontSize: 14,
    marginTop: 12,
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 16,
    textAlign: 'center',
  },
  permissionSub: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  grantBtn: {
    backgroundColor: '#6366F1',
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 14,
    marginTop: 24,
  },
  grantBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  manualBtn: {
    marginTop: 16,
    padding: 8,
  },
  manualBtnText: {
    color: '#818CF8',
    fontSize: 14,
  },
  manualBox: {
    width: '100%',
    marginTop: 16,
    gap: 8,
  },
  manualInput: {
    backgroundColor: '#1E293B',
    borderRadius: 10,
    padding: 12,
    color: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#334155',
  },
  submitManualBtn: {
    backgroundColor: '#6366F1',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitManualBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'space-between',
    paddingVertical: 50,
  },
  scannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scannerTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  viewfinderContainer: {
    alignItems: 'center',
  },
  viewfinderBox: {
    width: 250,
    height: 250,
    borderRadius: 16,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: '#818CF8',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 12,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 12,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 12,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 12,
  },
  processingIndicator: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 12,
    padding: 16,
  },
  helperText: {
    color: '#E2E8F0',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 24,
    paddingHorizontal: 40,
    lineHeight: 18,
  },
  statusText: {
    color: '#A5B4FC',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 10,
    textAlign: 'center',
  },
  bottomManualBox: {
    backgroundColor: '#1E293B',
    marginHorizontal: 20,
    padding: 14,
    borderRadius: 14,
    gap: 8,
  },
  rescanContainer: {
    alignItems: 'center',
  },
  rescanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6366F1',
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
  },
  rescanText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
