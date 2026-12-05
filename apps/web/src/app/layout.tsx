import './globals.css';
import type { Metadata } from 'next';
import { AuthProvider } from '@/lib/auth-context';
import { ThemeProvider } from '@/lib/theme-context';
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

const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem('clubhub_palette')||(document.cookie.match(/(?:^|; )clubhub_palette=([^;]*)/)||[])[1];var m=localStorage.getItem('clubhub_color_mode')||(document.cookie.match(/(?:^|; )clubhub_color_mode=([^;]*)/)||[])[1];var pal=(p==='coastal')?'coastal':'botanical';var pref=(m==='light'||m==='dark'||m==='system')?m:'system';var sysDark=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var mode=pref==='system'?(sysDark?'dark':'light'):pref;var el=document.documentElement;el.setAttribute('data-palette',pal);el.setAttribute('data-mode',mode);if(mode==='dark'){el.classList.add('dark');}else{el.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return (
    <html lang="en" data-palette="botanical" data-mode="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-app text-ink-primary antialiased selection:bg-accent-primary selection:text-accent-on-primary">
        <ThemeProvider>
          <AuthProvider>
            {children}
            <ConsentBanner />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
