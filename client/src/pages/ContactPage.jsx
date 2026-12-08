import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import PublicLayout from '../components/layout/PublicLayout';
import PageHero from '../components/common/PageHero';
import AvailabilityWidget from '../components/home/AvailabilityWidget';
import InquirySection from '../components/home/InquirySection';

export default function ContactPage() {
  const location = useLocation();
  const [prefill, setPrefill] = useState(location.state?.prefill || null);

  return (
    <PublicLayout>
      {({ settings }) => (
        <>
          <PageHero
            eyebrow="Studio Concierge"
            title="Begin Your"
            emphasis="Visual Commission"
            subtitle="Visit our Colombo 07 or Galle Fort ateliers, verify live crew availability, or submit your celebration or brand brief."
            backgroundImage="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1800&q=80"
            breadcrumbs={[{ label: 'Contact' }]}
          />

          <section className="fs-section fs-surface-ivory pb-4">
            <div className="container">
              <div className="row g-4">
                <div className="col-md-4">
                  <div className="p-4 bg-white border border-secondary-subtle h-100">
                    <i className="bi bi-geo-alt fs-3 fs-text-gold d-block mb-3" />
                    <h2 className="h5 mb-2" style={{ color: 'var(--fs-ink-dark)' }}>Colombo Flagship Atelier</h2>
                    <p className="small fs-text-muted-dark mb-1">
                      {settings.studio_address || '42 Ward Place, Cinnamon Gardens, Colombo 07'}
                    </p>
                    <p className="small text-muted mb-0">
                      {settings.studio_hours || 'Tue – Sun · 9:30 AM – 7:00 PM'}
                    </p>
                  </div>
                </div>
                <div className="col-md-4">
                  <div className="p-4 bg-white border border-secondary-subtle h-100">
                    <i className="bi bi-compass fs-3 fs-text-gold d-block mb-3" />
                    <h2 className="h5 mb-2" style={{ color: 'var(--fs-ink-dark)' }}>Galle Fort Studio Desk</h2>
                    <p className="small fs-text-muted-dark mb-1">
                      {settings.galle_atelier_address || '18 Lighthouse Street, Galle Fort'}
                    </p>
                    <p className="small text-muted mb-0">Private appointments for southern coast weddings</p>
                  </div>
                </div>
                <div className="col-md-4">
                  <div className="p-4 bg-white border border-secondary-subtle h-100">
                    <i className="bi bi-telephone fs-3 fs-text-gold d-block mb-3" />
                    <h2 className="h5 mb-2" style={{ color: 'var(--fs-ink-dark)' }}>Direct Concierge</h2>
                    <p className="small fs-text-muted-dark mb-1">
                      Phone: {settings.studio_phone || '+94 11 284 9200'}
                    </p>
                    <p className="small fs-text-muted-dark mb-0">
                      Email: {settings.studio_email || 'concierge@framestudio.lk'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <AvailabilityWidget
            onDateSelectedForInquiry={(date, serviceType) => {
              setPrefill({
                preferredDate: date,
                subject: `Hold Request for ${date}`,
                message: `Verified date availability on ${date} (${serviceType}). Please share next steps to reserve this date.`,
              });
              document.getElementById('inquiry')?.scrollIntoView({ behavior: 'smooth' });
            }}
          />

          <InquirySection prefill={prefill} settings={settings} />
        </>
      )}
    </PublicLayout>
  );
}
