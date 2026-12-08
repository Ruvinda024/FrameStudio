import React from 'react';
import PublicLayout from '../components/layout/PublicLayout';
import PageHero from '../components/common/PageHero';
import GoldButton from '../components/common/GoldButton';

export default function PrivacyPolicyPage() {
  return (
    <PublicLayout>
      {({ settings }) => (
        <>
          <PageHero
            eyebrow="Trust & Data Stewardship"
            title="Privacy"
            emphasis="Policy"
            subtitle="How FrameStudio collects, safeguards, and limits access to your personal information and private client galleries."
            breadcrumbs={[{ label: 'Privacy Policy' }]}
          />

          <section className="fs-section fs-surface-ivory">
            <div className="container" style={{ maxWidth: '920px' }}>
              <article className="fs-legal-card">
                <p className="small text-uppercase fs-text-gold mb-4" style={{ letterSpacing: '0.14em' }}>
                  Effective Date: November 2026 · FrameStudio Atelier
                </p>

                <h2>1. Information We Collect</h2>
                <p>
                  When you submit a studio inquiry, register an account, or reserve a photography or
                  videography collection, we collect your name, email address, phone number, event
                  details (date, venue, and creative notes), and optional reference images you choose
                  to upload.
                </p>

                <h2>2. Authentication &amp; Google Sign-In</h2>
                <p>
                  If you sign in using Google OAuth 2.0, FrameStudio receives only your verified
                  name, email address, and profile avatar identifier to authenticate your client
                  account. We never request access to your personal Gmail messages, contacts, or
                  Google Drive files.
                </p>

                <h2>3. Payment Security (PayHere)</h2>
                <p>
                  All online deposit and balance transactions are processed exclusively through
                  PayHere&apos;s encrypted checkout gateway. FrameStudio never collects, transmits
                  directly, or stores raw credit card numbers, CVV security codes, or banking PINs on
                  our servers. We store only transaction reference codes, amounts, and verification
                  statuses for receipt generation.
                </p>

                <h2>4. Private Media Vaults &amp; Portfolio Usage</h2>
                <p>
                  Delivered client galleries are stored securely and restricted via authenticated
                  account access and optional gallery PINs. FrameStudio never publishes private
                  boudoir, confidential corporate, or restricted family imagery without explicit
                  written or contractual permission.
                </p>

                <h2>5. Cookies &amp; Session Integrity</h2>
                <p>
                  We use strictly necessary HTTP-only cookies to maintain secure authenticated
                  sessions and prevent cross-site request forgery. We do not sell personal data to
                  third-party advertising networks.
                </p>

                <h2>6. Your Rights &amp; Contact</h2>
                <p className="mb-4">
                  You may request access, correction, or deletion of your stored profile or media
                  archive at any time by contacting{' '}
                  <strong>{settings.studio_email || 'concierge@framestudio.lk'}</strong>.
                </p>

                <GoldButton variant="dark" size="sm" to="/contact">
                  Contact Privacy Desk
                </GoldButton>
              </article>
            </div>
          </section>
        </>
      )}
    </PublicLayout>
  );
}
