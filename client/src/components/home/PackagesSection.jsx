import React from 'react';
import { motion } from 'framer-motion';
import SectionHeader from '../common/SectionHeader';
import GoldButton from '../common/GoldButton';
import { formatCurrency } from '../../services/api';

const FILTER_TABS = [
  { key: 'all', label: 'All Collections' },
  { key: 'photography', label: 'Photography' },
  { key: 'videography', label: 'Cinema Films' },
  { key: 'combo', label: 'Photo + Cinema' },
];

export default function PackagesSection({
  packages = [],
  activeFilter = 'all',
  onFilterChange,
  onInspectPackage,
  onReservePackage,
}) {
  const visiblePackages =
    activeFilter === 'all'
      ? packages
      : packages.filter((pkg) => pkg.service_type === activeFilter);

  return (
    <section id="packages" className="fs-section fs-surface-ivory">
      <div className="container">
        <div className="row align-items-end justify-content-between mb-5 g-4">
          <div className="col-lg-6">
            <SectionHeader
              dark={false}
              eyebrow="Transparent Collections"
              title="Signature Packages"
              subtitle="Every collection is customizable with aerial cinema, same-day reception edits, and bespoke Italian heirloom albums."
            />
          </div>
          <div className="col-lg-6 d-flex flex-wrap justify-content-lg-end gap-2">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`btn btn-sm rounded-pill px-3 py-2 text-uppercase fw-semibold ${
                  activeFilter === tab.key
                    ? 'btn-dark text-warning'
                    : 'btn-outline-dark'
                }`}
                style={{ fontSize: '0.72rem', letterSpacing: '0.12em' }}
                onClick={() => onFilterChange(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="row g-4">
          {visiblePackages.map((pkg, idx) => {
            const isPopular = pkg.is_popular;
            return (
              <div className="col-md-6 col-xl-3" key={pkg.id}>
                <motion.article
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.55, delay: idx * 0.08 }}
                  className={`fs-package-card ${isPopular ? 'is-popular' : ''}`}
                >
                  <div className="fs-package-cover">
                    <img src={pkg.cover_image_url} alt={pkg.name} loading="lazy" />
                    {isPopular && (
                      <span
                        className="position-absolute top-0 end-0 m-3 px-2 py-1 text-uppercase fw-semibold"
                        style={{
                          backgroundColor: 'var(--fs-gold)',
                          color: 'var(--fs-black)',
                          fontSize: '0.65rem',
                          letterSpacing: '0.16em',
                        }}
                      >
                        Most Requested
                      </span>
                    )}
                  </div>

                  <div className="p-4 d-flex flex-column flex-grow-1">
                    <div
                      className="small text-uppercase fw-semibold mb-1"
                      style={{
                        letterSpacing: '0.16em',
                        color: isPopular ? 'var(--fs-gold-light)' : 'var(--fs-gold-dark)',
                        fontSize: '0.7rem',
                      }}
                    >
                      {pkg.category} · {pkg.duration_hours} hrs
                    </div>
                    <h3 className="h4 mb-2">{pkg.name}</h3>
                    <p
                      className="small mb-3"
                      style={{ color: isPopular ? 'var(--fs-ink-light-muted)' : 'var(--fs-ink-muted)' }}
                    >
                      {pkg.tagline}
                    </p>

                    <div className="mb-3 pb-3 border-bottom border-secondary-subtle">
                      <div className="fs-package-price" style={{ color: isPopular ? 'var(--fs-gold-light)' : 'var(--fs-ink-dark)' }}>
                        {formatCurrency(pkg.base_price, pkg.currency)}
                      </div>
                      <div
                        className="small"
                        style={{ color: isPopular ? 'var(--fs-ink-light-muted)' : 'var(--fs-ink-muted)' }}
                      >
                        {pkg.deposit_percentage}% booking deposit · {pkg.turnaround_days}-day delivery
                      </div>
                    </div>

                    <ul className="fs-package-feature-list mb-4">
                      {pkg.features.slice(0, 4).map((feat) => (
                        <li key={feat.id}>
                          <i
                            className="bi bi-stars mt-1"
                            style={{ color: isPopular ? 'var(--fs-gold)' : 'var(--fs-gold-dark)' }}
                          />
                          <span>{feat.text}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-auto d-grid gap-2">
                      <GoldButton
                        variant={isPopular ? 'gold' : 'dark'}
                        size="sm"
                        to={`/packages/${pkg.slug}`}
                      >
                        Full Package Details
                      </GoldButton>
                      <div className="d-flex gap-2">
                        <GoldButton
                          variant={isPopular ? 'outline-gold' : 'outline-dark'}
                          size="sm"
                          className="flex-grow-1"
                          onClick={() => onInspectPackage(pkg.slug)}
                        >
                          Quick Preview
                        </GoldButton>
                        <GoldButton
                          variant={isPopular ? 'outline-gold' : 'outline-dark'}
                          size="sm"
                          className="flex-grow-1"
                          onClick={() => onReservePackage(pkg)}
                        >
                          Inquire
                        </GoldButton>
                      </div>
                    </div>
                  </div>
                </motion.article>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
