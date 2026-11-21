import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../lib/auth-context';

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    const inOnboarding = segments[0] === '(onboarding)';
    if (!user && !inOnboarding) {
      router.replace('/(onboarding)/auth');
    }
  }, [user, isLoading, segments, router]);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#0F172A' },
          headerTintColor: '#F8FAFC',
          headerTitleStyle: { fontWeight: 'bold' },
          headerBackTitle: 'Back',
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: '#0F172A' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
        <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
        <Stack.Screen
          name="event/[id]"
          options={{
            title: 'Event Details',
            presentation: 'card',
            headerBackTitle: 'Back',
            headerBackButtonDisplayMode: 'minimal',
          }}
        />
        <Stack.Screen
          name="club/[slug]"
          options={{
            title: 'Club Details',
            presentation: 'card',
            headerBackTitle: 'Back',
            headerBackButtonDisplayMode: 'minimal',
          }}
        />
        <Stack.Screen name="create-event" options={{ title: 'Create Event', presentation: 'modal' }} />
        <Stack.Screen name="qr-scanner" options={{ title: 'Scan QR', presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}
