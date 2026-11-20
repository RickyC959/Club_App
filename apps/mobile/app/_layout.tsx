import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../lib/auth-context';

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#0F172A' },
          headerTintColor: '#F8FAFC',
          headerTitleStyle: { fontWeight: 'bold' },
          contentStyle: { backgroundColor: '#0F172A' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
        <Stack.Screen name="event/[id]" options={{ title: 'Event Details', presentation: 'card' }} />
        <Stack.Screen name="club/[slug]" options={{ title: 'Club Details', presentation: 'card' }} />
        <Stack.Screen name="create-event" options={{ title: 'Create Event', presentation: 'modal' }} />
        <Stack.Screen name="qr-scanner" options={{ title: 'Scan QR', presentation: 'modal' }} />
      </Stack>
    </AuthProvider>
  );
}
