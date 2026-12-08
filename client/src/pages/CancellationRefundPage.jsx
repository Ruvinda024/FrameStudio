import React from 'react';
import PublicLayout from '../components/layout/PublicLayout';
import PageHero from '../components/common/PageHero';
import GoldButton from '../components/common/GoldButton';

export default function CancellationRefundPage() {
  return (
    <PublicLayout>
      <PageHero
        eyebrow="Booking Protection"
        title="Cancellation &"
        emphasis="Refund Policy"
        subtitle="Transparent policies for date rescheduling, retainer refunds, weather contingencies, and post-production cancellations."
        breadcrumbs={[{ label: 'Cancellation & Refund Policy' }]}
      />

      <section className="fs-section fs-surface-ivory">
        <div className="container" style={{ maxWidth: '920px' }}>
          <article className="fs-legal-card">
            <p className="small text-uppercase fs-text-gold mb-4" style={{ letterSpacing: '0.14em' }}>
              Effective Date: November 2026 · FrameStudio Atelier
            </p>

            <h2>1. Cooling-Off Window (Within 48 Hours)</h2>
            <p>
              Bookings cancelled in writing within 48 hours of deposit payment—provided the event
              date is more than 30 days away—qualify for a full 100% refund back to the original
              PayHere payment method.
            </p>

            <h2>2. Standard Cancellation Tiers</h2>
            <ul>
              <li>
                <strong>90+ Days Before Event:</strong> 50% of the paid booking deposit is
                refundable, or 100% may be applied as a studio credit toward a new date within 12
                months.
              </li>
              <li>
                <strong>30 to 89 Days Before Event:</strong> Booking retainers are non-refundable due
                to turned-away commissions, but may be transferred once to an available date within
                9 months. Any pre-paid balance beyond the deposit is refunded 100%.
              </li>
              <li>
                <strong>Under 30 Days Before Event:</strong> Booking retainers are forfeited; any
                additional balance payments above the 30% deposit remain refundable unless custom
                travel or third-party rentals were already incurred.
              </li>
            </ul>

            <h2>3. Date Rescheduling &amp; Weather Contingencies</h2>
            <p>
              One complimentary reschedule is honored for portrait and wedding bookings with at
              least 21 days&apos; notice, subject to crew availability. For outdoor shoots impacted
              by severe monsoon weather, FrameStudio reschedules at no penalty or transitions to our
              Colombo indoor atelier.
            </p>

            <h2>4. Studio-Initiated Cancellation (Force Majeure)</h2>
            <p>
              In the unlikely event that FrameStudio cannot fulfill a confirmed booking due to
              extreme force majeure or unavailability of all senior crews, 100% of all amounts paid
              will be refunded immediately alongside assistance securing an equivalent partner studio.
            </p>

            <h2>5. Post-Production &amp; Delivered Media</h2>
            <p className="mb-4">
              Once photography or cinema production has taken place, fees covering completed shoot
              hours and active editing are non-refundable. Approved refunds are processed within
              7–10 business days via the original payment channel.
            </p>

            <GoldButton variant="dark" size="sm" to="/contact">
              Contact Studio Concierge
            </GoldButton>
          </article>
        </div>
      </section>
    </PublicLayout>
  );
}
