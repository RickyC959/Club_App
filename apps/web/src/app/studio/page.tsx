'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';

export default function StudioRedirectPage() {
  const router = useRouter();
  const { managedClubs, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (managedClubs.length > 0) {
        router.replace(`/studio/${managedClubs[0].slug}/events`);
      } else {
        router.replace(`/studio/bu-hackers/events`);
      }
    }
  }, [managedClubs, isLoading, router]);

  return (
    <div className="min-h-screen bg-app flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
