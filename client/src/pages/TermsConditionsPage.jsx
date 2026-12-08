import React from 'react';
import PublicLayout from '../components/layout/PublicLayout';
import PageHero from '../components/common/PageHero';
import GoldButton from '../components/common/GoldButton';

export default function TermsConditionsPage() {
  return (
    <PublicLayout>
      <PageHero
        eyebrow="Studio Agreements"
        title="Terms &"
        emphasis="Conditions"
        subtitle="Clear mutual expectations governing bookings, creative direction, deliverables, archival storage, and usage rights."
        breadcrumbs={[{ label: 'Terms & Conditions' }]}
      />

      <section className="fs-section fs-surface-ivory">
        <div className="container" style={{ maxWidth: '920px' }}>
          <article className="fs-legal-card">
            <p className="small text-uppercase fs-text-gold mb-4" style={{ letterSpacing: '0.14em' }}>
              Effective Date: November 2026 · FrameStudio Atelier
            </p>

            <h2>1. Booking Confirmation &amp; Retainers</h2>
            <p>
              Event dates and studio crews are reserved exclusively upon verified payment of the
              configured booking deposit (typically 30% of the collection total). Unpaid inquiries or
              availability checks do not hold calendar dates.
            </p>

            <h2>2. Remaining Balance Schedule</h2>
            <p>
              Unless otherwise stated in a signed commercial agreement, remaining collection balances
              are due no later than 7 calendar days prior to the event or shoot date. Final private
              gallery downloads are unlocked once the account balance is settled in full.
            </p>

            <h2>3. Creative Direction &amp; Artistic Judgment</h2>
            <p>
              Clients commission FrameStudio based on our established editorial aesthetic, lighting
              approach, and filmic color grading. While every effort is made to honor specific
              moment lists, final framing, culling, and color science remain at the artistic
              discretion of the assigned lead artist.
            </p>

            <h2>4. Copyright &amp; Personal / Commercial Licensing</h2>
            <ul>
              <li>
                <strong>Personal Commissions:</strong> Clients receive a perpetual, non-exclusive
                personal print and sharing license for all delivered high-resolution stills and
                films.
              </li>
              <li>
                <strong>Commercial Commissions:</strong> Usage territories, duration, and exclusivity
                terms follow the commercial brief attached to your booking order.
              </li>
              <li>
                <strong>RAW Footage &amp; Outtakes:</strong> Unedited RAW files and rejected camera
                frames are not included unless explicitly contracted as an archival add-on.
              </li>
            </ul>

            <h2>5. Delivery Timelines &amp; Archival Retention</h2>
            <p>
              Turnaround times (7–28 days depending on collection) begin on the day following the
              final shoot date. Private digital vaults remain active for a minimum of 12 months from
              delivery; clients are encouraged to download and back up master archives locally.
            </p>

            <h2>6. Venue Permissions &amp; Drone Regulations</h2>
            <p className="mb-4">
              Clients are responsible for obtaining venue filming permissions and religious ceremony
              access where required. Aerial drone flights remain subject to Civil Aviation Authority
              no-fly zones, wind limits, and weather safety.
            </p>

            <GoldButton variant="dark" size="sm" to="/cancellation-refund-policy">
              Read Cancellation &amp; Refund Policy
            </GoldButton>
          </article>
        </div>
      </section>
    </PublicLayout>
  );
}
