import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../lib/auth-context';
import { ThemeProvider, useAppTheme } from '../lib/theme-context';

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const { tokens, resolvedMode } = useAppTheme();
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
      <StatusBar style={resolvedMode === 'light' ? 'dark' : 'light'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: tokens.bgSurface },
          headerTintColor: tokens.textPrimary,
          headerTitleStyle: { fontWeight: '600' },
          headerShadowVisible: false,
          headerBackTitle: 'Back',
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: tokens.bgApp },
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
            headerStyle: { backgroundColor: tokens.bgSurface },
            headerTintColor: tokens.textPrimary,
          }}
        />
        <Stack.Screen
          name="club/[slug]"
          options={{
            title: 'Club Details',
            presentation: 'card',
            headerBackTitle: 'Back',
            headerBackButtonDisplayMode: 'minimal',
            headerStyle: { backgroundColor: tokens.bgSurface },
            headerTintColor: tokens.textPrimary,
          }}
        />
        <Stack.Screen
          name="create-event"
          options={{
            title: 'Create Event',
            presentation: 'modal',
            headerStyle: { backgroundColor: tokens.bgSurface },
            headerTintColor: tokens.textPrimary,
          }}
        />
        <Stack.Screen
          name="qr-scanner"
          options={{
            title: 'Scan QR',
            presentation: 'modal',
            headerStyle: { backgroundColor: tokens.bgSurface },
            headerTintColor: tokens.textPrimary,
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
