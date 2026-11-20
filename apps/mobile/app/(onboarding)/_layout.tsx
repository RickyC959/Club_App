import { Stack } from 'expo-router';

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#0F172A' },
        headerTintColor: '#F8FAFC',
        headerTitleStyle: { fontWeight: 'bold' },
        contentStyle: { backgroundColor: '#0F172A' },
      }}
    >
      <Stack.Screen name="auth" options={{ title: 'Welcome to ClubHub', headerShown: false }} />
      <Stack.Screen name="interests" options={{ title: 'Your Interests', headerBackVisible: false }} />
      <Stack.Screen name="quick-follow" options={{ title: 'Follow Active Clubs', headerBackVisible: false }} />
    </Stack>
  );
}
