import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../lib/auth-context';
import { ThemeProvider, useAppTheme } from '../lib/theme-context';

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const { scheme } = useAppTheme();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    const inOnboarding = segments[0] === '(onboarding)';
    if (!user && !inOnboarding) {
      router.replace('/(onboarding)/auth');
    }
  }, [user, isLoading, segments, router]);

  const isLightBg = scheme.background === '#FAF5EF' || scheme.background === '#F8FAFC';

  return (
    <>
      <StatusBar style={isLightBg ? 'dark' : 'light'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: scheme.surface },
          headerTintColor: scheme.text,
          headerTitleStyle: { fontWeight: 'bold' },
          headerBackTitle: 'Back',
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: scheme.background },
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
            headerStyle: { backgroundColor: scheme.surface },
            headerTintColor: scheme.text,
          }}
        />
        <Stack.Screen
          name="club/[slug]"
          options={{
            title: 'Club Details',
            presentation: 'card',
            headerBackTitle: 'Back',
            headerBackButtonDisplayMode: 'minimal',
            headerStyle: { backgroundColor: scheme.surface },
            headerTintColor: scheme.text,
          }}
        />
        <Stack.Screen
          name="create-event"
          options={{
            title: 'Create Event',
            presentation: 'modal',
            headerStyle: { backgroundColor: scheme.surface },
            headerTintColor: scheme.text,
          }}
        />
        <Stack.Screen
          name="qr-scanner"
          options={{
            title: 'Scan QR',
            presentation: 'modal',
            headerStyle: { backgroundColor: scheme.surface },
            headerTintColor: scheme.text,
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}
