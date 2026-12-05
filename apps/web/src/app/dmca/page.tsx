import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '@/components/navbar';
import { Shield, Mail, MapPin, Phone, AlertCircle, FileText, CheckCircle2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'DMCA Notice & Copyright Policy — ClubHub',
  description: 'Digital Millennium Copyright Act (DMCA) designated agent contact and notice-and-takedown procedures for ClubHub.',
};

export default function DmcaPolicyPage() {
  return (
    <div className="min-h-screen bg-app text-ink-primary flex flex-col">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 flex-1 w-full space-y-10">
        <div className="space-y-3 border-b border-hairline pb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-soft text-accent-primary text-xs font-semibold border border-hairline">
            <Shield className="w-3.5 h-3.5" strokeWidth={1.5} /> 17 U.S.C. § 512 Safe Harbor Compliance
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-ink-primary tracking-[-0.02em]">
            DMCA Notice & Copyright Policy
          </h1>
          <p className="text-sm text-ink-secondary">
            Last Updated: November 21, 2026 • Official Safe Harbor & Designated Agent Notice
          </p>
        </div>

        {/* Section 1: Introduction */}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink-primary tracking-[-0.02em]">1. Commitment to Copyright Protection</h2>
          <p className="text-sm text-ink-secondary leading-[1.5]">
            ClubHub, Inc. (&quot;ClubHub&quot;) respects the intellectual property rights of creators, student organizations, and artists. In accordance with the Digital Millennium Copyright Act (17 U.S.C. § 512, &quot;DMCA&quot;), ClubHub maintains safe harbor protections for user-generated content (including club logos, event flyers, descriptions, and announcements) and promptly investigates all formal notifications of claimed copyright infringement.
          </p>
        </section>

        {/* Section 2: Designated Agent Contact Information */}
        <section className="p-6 rounded-xl bg-surface border border-hairline space-y-4">
          <div className="flex items-center gap-3 text-accent-primary">
            <Mail className="w-5 h-5 shrink-0" strokeWidth={1.5} />
            <h2 className="text-base font-semibold text-ink-primary">2. Designated DMCA Copyright Agent</h2>
          </div>
          <p className="text-xs text-ink-secondary">
            Notifications of claimed copyright infringement must be sent to ClubHub&apos;s Designated Copyright Agent registered with the United States Copyright Office:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
            <div className="p-3.5 rounded-xl bg-elevated border border-hairline">
              <span className="font-semibold text-ink-secondary block uppercase text-[10px] tracking-wider">Service Provider</span>
              <p className="font-semibold text-ink-primary mt-1">ClubHub, Inc.</p>
            </div>

            <div className="p-3.5 rounded-xl bg-elevated border border-hairline">
              <span className="font-semibold text-ink-secondary block uppercase text-[10px] tracking-wider">Designated Agent Name</span>
              <p className="font-semibold text-ink-primary mt-1">Copyright Compliance Officer</p>
            </div>

            <div className="p-3.5 rounded-xl bg-elevated border border-hairline">
              <span className="font-semibold text-ink-secondary block uppercase text-[10px] tracking-wider">Physical Postal Address</span>
              <p className="font-semibold text-ink-primary mt-1">100 Bay State Road, Boston, MA 02215, USA</p>
            </div>

            <div className="p-3.5 rounded-xl bg-elevated border border-hairline">
              <span className="font-semibold text-ink-secondary block uppercase text-[10px] tracking-wider">Electronic Mail</span>
              <p className="font-semibold text-accent-primary mt-1">dmca@clubhub.app</p>
            </div>
          </div>
        </section>

        {/* Section 3: Submitting a Takedown Notice */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-ink-primary tracking-[-0.02em]">3. How to Submit a DMCA Takedown Notice</h2>
          <p className="text-sm text-ink-secondary leading-[1.5]">
            To be effective under 17 U.S.C. § 512(c)(3), your written notification must substantially include the following:
          </p>

          <ul className="space-y-2 text-xs sm:text-sm text-ink-secondary list-disc list-inside bg-surface p-5 rounded-xl border border-hairline leading-[1.5]">
            <li>A physical or electronic signature of a person authorized to act on behalf of the owner of an exclusive right that is allegedly infringed.</li>
            <li>Identification of the copyrighted work claimed to have been infringed (or, if multiple works at a single site are covered, a representative list).</li>
            <li>Identification of the material claimed to be infringing or to be the subject of infringing activity (including exact URLs, event IDs, or club slugs on ClubHub).</li>
            <li>Information reasonably sufficient to permit ClubHub to contact you (full legal name, address, telephone number, and email address).</li>
            <li>A statement that you have a good faith belief that use of the material in the manner complained of is not authorized by the copyright owner, its agent, or the law.</li>
            <li>A statement that the information in the notification is accurate, and under penalty of perjury, that you are authorized to act on behalf of the copyright owner.</li>
          </ul>
        </section>

        {/* Section 4: Counter-Notification */}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink-primary tracking-[-0.02em]">4. Counter-Notification Procedures</h2>
          <p className="text-sm text-ink-secondary leading-[1.5]">
            If material that you posted (such as a club flyer or description) was taken down pursuant to a DMCA notice and you believe this was done by mistake or misidentification, you may submit a counter-notification pursuant to 17 U.S.C. § 512(g)(3) to <span className="text-accent-primary font-mono">dmca@clubhub.app</span>. Upon receiving a valid counter-notification, ClubHub will provide the claimant with a copy and may restore the material in 10 to 14 business days unless the claimant files a court action.
          </p>
        </section>

        {/* Section 5: Repeat Infringer Policy */}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink-primary tracking-[-0.02em]">5. Repeat Infringer Policy (17 U.S.C. § 512(i))</h2>
          <p className="text-sm text-ink-secondary leading-[1.5]">
            In appropriate circumstances and at our discretion, ClubHub will suspend or permanently terminate the accounts of users or student organizations that are determined to be repeat infringers of intellectual property rights.
          </p>
        </section>

        <div className="pt-6 border-t border-hairline flex items-center justify-between text-xs text-ink-secondary">
          <Link href="/" className="hover:text-ink-primary transition">
            ← Return to Home
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-ink-primary transition">Terms of Service</Link>
            <Link href="/privacy" className="hover:text-ink-primary transition">Privacy Policy</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
