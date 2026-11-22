import './globals.css';
import type { Metadata } from 'next';
import { AuthProvider } from '@/lib/auth-context';
import { ConsentBanner } from '@/components/consent-banner';

export const metadata: Metadata = {
  title: 'ClubHub — University & City Club Life',
  description: 'A calendar-first, user-centric hub for university clubs and post-graduate adult communities.',
  manifest: '/manifest.json',
  openGraph: {
    title: 'ClubHub — Calendar-First Club Life',
    description: 'Centralized club discovery, schedule synchronization, and RSVP management.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased selection:bg-indigo-500 selection:text-white">
        <AuthProvider>
          {children}
          <ConsentBanner />
        </AuthProvider>
      </body>
    </html>
  );
}
