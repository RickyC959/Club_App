import { Stack } from 'expo-router';
import { useAppTheme } from '../../lib/theme-context';

export default function OnboardingLayout() {
  const { tokens } = useAppTheme();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: tokens.bgSurface },
        headerTintColor: tokens.textPrimary,
        headerTitleStyle: { fontWeight: '600' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: tokens.bgApp },
      }}
    >
      <Stack.Screen name="auth" options={{ title: 'Welcome to ClubHub', headerShown: false }} />
      <Stack.Screen name="interests" options={{ title: 'Your Interests', headerBackVisible: false }} />
      <Stack.Screen name="quick-follow" options={{ title: 'Follow Active Clubs', headerBackVisible: false }} />
    </Stack>
  );
}
