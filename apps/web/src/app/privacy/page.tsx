import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '@/components/navbar';
import { ShieldCheck, Mail, MapPin } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy — ClubHub',
  description: 'ClubHub Privacy Policy explaining data collection, CAN-SPAM compliance, GDPR rights, and tracking practices.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-app text-ink-primary flex flex-col">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 flex-1 w-full space-y-8">
        <div className="space-y-3 border-b border-hairline pb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-status-success-tint text-status-success text-xs font-semibold border border-hairline">
            <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} /> Privacy & Data Protection
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-ink-primary tracking-[-0.02em]">Privacy Policy</h1>
          <p className="text-sm text-ink-secondary">Effective Date: November 21, 2026</p>
        </div>

        <section className="space-y-4 text-sm text-ink-secondary leading-[1.5]">
          <h2 className="text-base font-semibold text-ink-primary">1. Information We Collect</h2>
          <p>
            ClubHub collects your primary email address, optional name, optional university (.edu) email to affiliate you with campus hubs, and event RSVP preferences.
          </p>

          <h2 className="text-base font-semibold text-ink-primary pt-2">2. Zero Third-Party Font CDNs & Self-Hosted Typography (GDPR)</h2>
          <p>
            In compliance with European Union privacy rulings (including the Munich Regional Court Google Fonts decision), ClubHub strictly self-hosts all fonts or uses local native system font stacks. No visitor IP addresses or browser fingerprints are transmitted to Google Fonts or foreign font CDNs.
          </p>

          <h2 className="text-base font-semibold text-ink-primary pt-2">3. Session Replay & Tracking Safeguards (CIPA & Wiretapping Laws)</h2>
          <p>
            ClubHub does not employ unmasked session replay software (such as FullStory or Hotjar) to record your keystrokes. Any future analytics or session monitoring requires affirmative user consent and enforces mandatory input masking for passwords, emails, and sensitive fields.
          </p>

          <h2 className="text-base font-semibold text-ink-primary pt-2">4. Marketing Emails & 1-Click Unsubscribe (CAN-SPAM Act)</h2>
          <p>
            All marketing and informational emails sent by ClubHub strictly comply with the federal CAN-SPAM Act and RFC 8058. Every email includes our valid physical postal address and a functional, 1-click unsubscribe link that is honored immediately.
          </p>

          <div className="p-4 rounded-xl bg-surface border border-hairline text-xs space-y-1">
            <p className="font-semibold text-ink-primary">Physical Postal Mailing Address:</p>
            <p className="text-ink-secondary">ClubHub, Inc. • 100 Bay State Road • Boston, MA 02215 • United States</p>
            <p className="text-ink-secondary">Email: <a href="mailto:privacy@clubhub.app" className="text-accent-primary underline">privacy@clubhub.app</a></p>
          </div>

          <h2 className="text-base font-semibold text-ink-primary pt-2">5. Children&apos;s Privacy (COPPA)</h2>
          <p>
            ClubHub is not directed to children under 13. We do not knowingly collect personal identifiable information from anyone under the age of 13. If you become aware that a child has provided us with personal information without parental consent, please contact us at <span className="text-accent-primary font-mono">privacy@clubhub.app</span>.
          </p>

          <h2 id="account-deletion" className="text-base font-semibold text-ink-primary pt-2">6. Account &amp; Data Deletion (Google Play &amp; Apple Compliance)</h2>
          <p>
            You have the absolute right to permanently delete your ClubHub account and all associated personal data at any time. Upon deletion, all identifiers, RSVPs, club memberships, push tokens, and calendar feeds are immediately purged from our active systems.
          </p>
          <div className="p-4 rounded-xl bg-surface border border-hairline text-xs space-y-2">
            <p className="text-ink-primary font-semibold">How to delete your account:</p>
            <ul className="list-disc list-inside text-ink-secondary space-y-1">
              <li>Inside the iOS / Android Mobile App: Go to <strong>Profile → Danger Zone → Delete Account</strong>.</li>
              <li>On the Web: Open the <Link href="/dashboard#delete-account" className="text-accent-primary underline">Student Dashboard Danger Zone</Link>.</li>
              <li>Direct Request without logging in: Email <a href="mailto:privacy@clubhub.app?subject=Account%20Deletion%20Request" className="text-accent-primary underline">privacy@clubhub.app</a> with the subject <em>&quot;Account Deletion Request&quot;</em> from your registered account email.</li>
            </ul>
          </div>
        </section>

        <div className="pt-6 border-t border-hairline flex items-center justify-between text-xs text-ink-secondary">
          <Link href="/" className="hover:text-ink-primary transition">← Return to Home</Link>
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-ink-primary transition">Terms of Service</Link>
            <Link href="/dmca" className="hover:text-ink-primary transition">DMCA Notice</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
