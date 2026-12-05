import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '@/components/navbar';
import { Shield, CheckCircle2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Terms of Service — ClubHub',
  description: 'Terms of Service governing the use of the ClubHub campus calendar and club platform.',
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-app text-ink-primary flex flex-col">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 flex-1 w-full space-y-8">
        <div className="space-y-3 border-b border-hairline pb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-soft text-accent-primary text-xs font-semibold border border-hairline">
            <Shield className="w-3.5 h-3.5" strokeWidth={1.5} /> Legal Agreement
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-ink-primary tracking-[-0.02em]">Terms of Service</h1>
          <p className="text-sm text-ink-secondary">Effective Date: November 21, 2026</p>
        </div>

        <section className="space-y-3 text-sm text-ink-secondary leading-[1.5]">
          <h2 className="text-base font-semibold text-ink-primary">1. Eligibility & Minimum Age Requirement (COPPA)</h2>
          <p>
            You must be at least thirteen (13) years of age to create an account or use ClubHub. By signing up or logging in, you represent and warrant that you are at least 13 years old. If you are under 13, you are strictly prohibited from using ClubHub.
          </p>

          <h2 className="text-base font-semibold text-ink-primary pt-4">2. Continuous Services & Calendar Subscriptions</h2>
          <p>
            When you subscribe to an iCal live calendar feed or follow a club organization, your device receives continuous calendar synchronization updates. You may cancel or revoke synchronization at any time directly through your Profile Settings or by removing the subscription URL from your calendar client. ClubHub campus calendar accounts are provided at zero cost ($0.00/yr).
          </p>

          <h2 className="text-base font-semibold text-ink-primary pt-4">3. User Conduct & Event Flyers</h2>
          <p>
            Club officers and members are solely responsible for event flyers, descriptions, and materials uploaded to ClubHub. You agree not to upload any infringing, unlawful, fraudulent, or harassing content. All copyright infringement claims are handled pursuant to our <Link href="/dmca" className="text-accent-primary underline">DMCA Copyright Policy</Link>.
          </p>

          <h2 className="text-base font-semibold text-ink-primary pt-4">4. Account Deletion & Data Removal</h2>
          <p>
            You have the right to permanently delete your account at any time using our GitHub-style Danger Zone verification workflow in Account Settings. Upon confirming deletion, all your event RSVPs, check-in passes, and memberships will be purged immediately.
          </p>
        </section>

        <div className="pt-6 border-t border-hairline flex items-center justify-between text-xs text-ink-secondary">
          <Link href="/" className="hover:text-ink-primary transition">← Return to Home</Link>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-ink-primary transition">Privacy Policy</Link>
            <Link href="/dmca" className="hover:text-ink-primary transition">DMCA Notice</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
