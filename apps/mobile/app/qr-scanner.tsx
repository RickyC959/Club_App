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
  const { tokens } = useAppTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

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
      if (rawQr.includes('qr-login')) {
        const parts = rawQr.split('/');
        const sessionToken = parts[parts.length - 1];

        const res = await apiClient.POST('/auth/qr-approve', {
          body: { session_token: sessionToken },
        });

        if (res.data) {
          setStatusMessage('Login Approved. Check your browser.');
          Alert.alert(
            'Web Studio Approved',
            'You are now signed into ClubHub Web Studio on your desktop.',
            [{ text: 'Done', onPress: () => router.back() }]
          );
          return;
        }
      }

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
            setStatusMessage('Checked in successfully.');
            Alert.alert(
              'Checked In',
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
      <View style={[styles.centered, { backgroundColor: tokens.bgApp }]}>
        <ActivityIndicator size="large" color={tokens.accentPrimary} />
        <Text style={[styles.loadingText, { color: tokens.textSecondary }]}>Checking camera access...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.permissionContainer, { backgroundColor: tokens.bgApp }]}>
        <Ionicons name="camera-outline" size={64} color={tokens.accentPrimary} />
        <Text style={[styles.permissionTitle, { color: tokens.textPrimary }]}>Camera Permission Required</Text>
        <Text style={[styles.permissionSub, { color: tokens.textSecondary }]}>
          ClubHub uses the camera to scan event door check-ins and log in to Web Studio instantly.
        </Text>
        <TouchableOpacity style={[styles.grantBtn, { backgroundColor: tokens.accentPrimary }]} onPress={requestPermission}>
          <Text style={[styles.grantBtnText, { color: tokens.accentOnPrimary }]}>Grant Camera Permission</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.manualBtn}
          onPress={() => setShowManualInput(!showManualInput)}
        >
          <Text style={[styles.manualBtnText, { color: tokens.accentPrimary }]}>
            {showManualInput ? 'Hide Manual Input' : 'Enter QR Code Manually'}
          </Text>
        </TouchableOpacity>

        {showManualInput && (
          <View style={styles.manualBox}>
            <TextInput
              style={[
                styles.manualInput,
                { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline, color: tokens.textPrimary },
              ]}
              placeholder="e.g. clubhub://qr-login/..."
              placeholderTextColor={tokens.textMuted}
              value={manualCode}
              onChangeText={setManualCode}
            />
            <TouchableOpacity
              style={[styles.submitManualBtn, { backgroundColor: tokens.accentPrimary }]}
              onPress={() => processQRCode(manualCode.trim())}
            >
              <Text style={[styles.submitManualBtnText, { color: tokens.accentOnPrimary }]}>Submit Code</Text>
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

      <View style={styles.overlay}>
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

        <View style={styles.viewfinderContainer}>
          <View style={styles.viewfinderBox}>
            <View style={[styles.corner, styles.cornerTL, { borderColor: tokens.accentPrimary }]} />
            <View style={[styles.corner, styles.cornerTR, { borderColor: tokens.accentPrimary }]} />
            <View style={[styles.corner, styles.cornerBL, { borderColor: tokens.accentPrimary }]} />
            <View style={[styles.corner, styles.cornerBR, { borderColor: tokens.accentPrimary }]} />

            {isProcessing && (
              <View style={styles.processingIndicator}>
                <ActivityIndicator size="large" color={tokens.accentPrimary} />
              </View>
            )}
          </View>
          <Text style={styles.helperText}>
            Align QR code within the frame to check in or sign in to Web Studio
          </Text>
          {statusMessage && <Text style={[styles.statusText, { color: tokens.accentPrimary }]}>{statusMessage}</Text>}
        </View>

        {showManualInput && (
          <View style={[styles.bottomManualBox, { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }]}>
            <TextInput
              style={[
                styles.manualInput,
                { backgroundColor: tokens.bgElevated, borderColor: tokens.borderHairline, color: tokens.textPrimary },
              ]}
              placeholder="Enter QR payload or token..."
              placeholderTextColor={tokens.textMuted}
              value={manualCode}
              onChangeText={setManualCode}
            />
            <TouchableOpacity
              style={[styles.submitManualBtn, { backgroundColor: tokens.accentPrimary }]}
              onPress={() => processQRCode(manualCode.trim())}
            >
              <Text style={[styles.submitManualBtnText, { color: tokens.accentOnPrimary }]}>Test QR</Text>
            </TouchableOpacity>
          </View>
        )}

        {scanned && !isProcessing && (
          <View style={styles.rescanContainer}>
            <TouchableOpacity
              style={[styles.rescanBtn, { backgroundColor: tokens.accentPrimary }]}
              onPress={() => {
                setScanned(false);
                setStatusMessage(null);
              }}
            >
              <Ionicons name="refresh" size={18} color={tokens.accentOnPrimary} />
              <Text style={[styles.rescanText, { color: tokens.accentOnPrimary }]}>Scan Another Code</Text>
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
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    fontSize: 14,
    marginTop: 12,
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 16,
    textAlign: 'center',
  },
  permissionSub: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 21,
  },
  grantBtn: {
    borderRadius: 8,
    paddingHorizontal: 22,
    paddingVertical: 13,
    marginTop: 24,
  },
  grantBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  manualBtn: {
    marginTop: 16,
    padding: 8,
  },
  manualBtnText: {
    fontSize: 14,
    fontWeight: '500',
  },
  manualBox: {
    width: '100%',
    marginTop: 16,
    gap: 8,
  },
  manualInput: {
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
  },
  submitManualBtn: {
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitManualBtnText: {
    fontWeight: '600',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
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
    borderRadius: 9999,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 9999,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scannerTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  viewfinderContainer: {
    alignItems: 'center',
  },
  viewfinderBox: {
    width: 250,
    height: 250,
    borderRadius: 12,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 10,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 10,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 10,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 10,
  },
  processingIndicator: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 10,
    padding: 16,
  },
  helperText: {
    color: '#F2F1EC',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 24,
    paddingHorizontal: 40,
    lineHeight: 19,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 10,
    textAlign: 'center',
  },
  bottomManualBox: {
    marginHorizontal: 20,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  rescanContainer: {
    alignItems: 'center',
  },
  rescanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 9999,
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
  },
  rescanText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
