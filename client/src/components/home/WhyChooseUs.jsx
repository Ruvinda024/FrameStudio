import React from 'react';
import SectionHeader from '../common/SectionHeader';
import Reveal from '../common/Reveal';
import Counter from '../common/Counter';

const FEATURES = [
  {
    icon: 'bi-camera2',
    title: 'Cinema-Grade Optics',
    text: 'Medium-format stills and RED / Sony cinema bodies for a look that feels like film, not footage.',
  },
  {
    icon: 'bi-lightning-charge',
    title: '48-Hour Sneak Peek',
    text: 'A curated editorial preview lands in your inbox within two days, so the memories are still warm.',
  },
  {
    icon: 'bi-shield-lock',
    title: 'Private Client Vault',
    text: 'PIN-protected galleries with instant archival downloads for every still and master film.',
  },
  {
    icon: 'bi-people',
    title: 'Dual Creative Crews',
    text: 'Photographers and cinematographers working in sync, directed under one editorial language.',
  },
];

const NUMBERS = [
  { to: 420, suffix: '+', label: 'Commissions Delivered' },
  { to: 48, suffix: 'h', label: 'Preview Turnaround' },
  { to: 30, suffix: '%', label: 'Deposit Secures Your Date' },
  { to: 4, suffix: 'K', label: 'Minimum Film Resolution' },
];

export default function WhyChooseUs() {
  return (
    <section id="why" className="fs-section fs-surface-obsidian fs-why">
      <span className="fs-orb fs-orb-3" aria-hidden="true" />
      <div className="container position-relative" style={{ zIndex: 2 }}>
        <div className="mb-5">
          <SectionHeader
            eyebrow="The FrameStudio Difference"
            title="Crafted Like Cinema. Delivered Like Concierge."
            subtitle="Every commission is treated as a feature production — from the first moodboard to the final private vault delivery."
          />
        </div>

        <div className="row g-4 mb-5">
          {FEATURES.map((item, idx) => (
            <div className="col-sm-6 col-xl-3" key={item.title}>
              <Reveal delay={idx * 0.1} className="h-100">
                <article className="fs-feature-card h-100">
                  <div className="fs-feature-icon">
                    <i className={`bi ${item.icon}`} />
                  </div>
                  <h3 className="h5 mb-2">{item.title}</h3>
                  <p className="mb-0 fs-text-muted-light small">{item.text}</p>
                </article>
              </Reveal>
            </div>
          ))}
        </div>

        <Reveal variant="zoom">
          <div className="fs-number-strip row g-0 text-center">
            {NUMBERS.map((n) => (
              <div className="col-6 col-lg-3 fs-number-item" key={n.label}>
                <div className="fs-number-value">
                  <Counter to={n.to} suffix={n.suffix} />
                </div>
                <div className="fs-stat-label">{n.label}</div>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
