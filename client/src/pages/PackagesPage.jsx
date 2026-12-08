import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PublicLayout from '../components/layout/PublicLayout';
import PageHero from '../components/common/PageHero';
import SectionHeader from '../components/common/SectionHeader';
import GoldButton from '../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../components/common/StateFeedback';
import { fetchAddOns, fetchPackages, formatCurrency } from '../services/api';

const SERVICE_TABS = [
  { key: 'all', label: 'All Collections' },
  { key: 'photography', label: 'Photography' },
  { key: 'videography', label: 'Cinema Films' },
  { key: 'combo', label: 'Photo + Cinema' },
];

export default function PackagesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFilter = searchParams.get('serviceType') || 'all';

  const [filter, setFilter] = useState(initialFilter);
  const [packages, setPackages] = useState([]);
  const [addOns, setAddOns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setFilter(searchParams.get('serviceType') || 'all');
  }, [searchParams]);

  const loadPricing = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pkgRes, addOnRes] = await Promise.all([
        fetchPackages(),
        fetchAddOns(),
      ]);
      setPackages(pkgRes.data || []);
      setAddOns(addOnRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load packages and pricing.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPricing();
  }, [loadPricing]);

  const handleFilterChange = (nextFilter) => {
    setFilter(nextFilter);
    if (nextFilter === 'all') {
      setSearchParams({});
    } else {
      setSearchParams({ serviceType: nextFilter });
    }
  };

  const visiblePackages =
    filter === 'all'
      ? packages
      : packages.filter((pkg) => pkg.service_type === filter);

  return (
    <PublicLayout>
      <PageHero
        eyebrow="Transparent Investment"
        title="Collections &"
        emphasis="Bespoke Add-Ons"
        subtitle="Clear package pricing with 30% booking retainers, guaranteed turnaround timelines, and customizable cinema or album enhancements."
        backgroundImage="https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1800&q=80"
        breadcrumbs={[{ label: 'Packages & Pricing' }]}
      />

      <section className="fs-section fs-surface-ivory">
        <div className="container">
          <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-end gap-4 mb-5">
            <SectionHeader
              dark={false}
              eyebrow="Select Discipline"
              title="Signature Collections"
              subtitle="Click any collection to calculate custom add-on totals and inspect full deliverables."
            />
            <div className="d-flex flex-wrap gap-2">
              {SERVICE_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`btn btn-sm rounded-pill px-3 py-2 text-uppercase fw-semibold ${
                    filter === tab.key ? 'btn-dark text-warning' : 'btn-outline-dark'
                  }`}
                  style={{ fontSize: '0.72rem', letterSpacing: '0.12em' }}
                  onClick={() => handleFilterChange(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loading && <LoadingState dark={false} message="Loading studio collections..." />}
          {error && <ErrorState dark={false} message={error} onRetry={loadPricing} />}
          {!loading && !error && visiblePackages.length === 0 && (
            <EmptyState
              dark={false}
              title="No packages in this category"
              actionLabel="Show All Collections"
              onAction={() => handleFilterChange('all')}
            />
          )}

          {!loading && !error && visiblePackages.length > 0 && (
            <div className="row g-4">
              {visiblePackages.map((pkg) => {
                const isPopular = pkg.is_popular;
                return (
                  <div className="col-md-6 col-xl-3" key={pkg.id}>
                    <article className={`fs-package-card ${isPopular ? 'is-popular' : ''}`}>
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
                        <h2 className="h4 mb-2">{pkg.name}</h2>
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
                            {pkg.deposit_percentage}% deposit · {pkg.turnaround_days}-day delivery
                          </div>
                        </div>

                        <ul className="fs-package-feature-list mb-4">
                          {pkg.features.map((feat) => (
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
                            to={`/book?package=${pkg.slug}`}
                          >
                            Book This Collection
                          </GoldButton>
                          <GoldButton
                            variant={isPopular ? 'outline-gold' : 'outline-dark'}
                            size="sm"
                            to={`/packages/${pkg.slug}`}
                          >
                            View Package Details
                          </GoldButton>
                        </div>
                      </div>
                    </article>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {!loading && !error && packages.length > 0 && (
        <section className="fs-section fs-surface-alabaster">
          <div className="container">
            <div className="mb-5">
              <SectionHeader
                dark={false}
                eyebrow="Side-By-Side"
                title="Collection Comparison Matrix"
              />
            </div>
            <div className="table-responsive">
              <table className="fs-compare-table">
                <thead>
                  <tr>
                    <th>Collection</th>
                    <th>Discipline</th>
                    <th>Coverage</th>
                    <th>Turnaround</th>
                    <th>Deliverables</th>
                    <th>Investment</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {packages.map((pkg) => (
                    <tr key={pkg.id}>
                      <td className="fw-semibold" style={{ color: 'var(--fs-ink-dark)' }}>{pkg.name}</td>
                      <td className="text-uppercase small">{pkg.service_type}</td>
                      <td>{pkg.duration_hours} Hours</td>
                      <td>{pkg.turnaround_days} Days</td>
                      <td className="small fs-text-muted-dark">{pkg.deliverables_summary}</td>
                      <td className="fw-semibold">{formatCurrency(pkg.base_price, pkg.currency)}</td>
                      <td className="text-end">
                        <GoldButton variant="outline-dark" size="sm" to={`/packages/${pkg.slug}`}>
                          Details
                        </GoldButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {!loading && !error && addOns.length > 0 && (
        <section className="fs-section fs-surface-obsidian">
          <div className="container">
            <div className="mb-5">
              <SectionHeader
                dark
                eyebrow="Tailored Enhancements"
                title="Optional Studio Add-Ons"
                subtitle="Combine any enhancement with your selected collection on the Package Details configurator."
              />
            </div>
            <div className="row g-4">
              {addOns.map((addOn) => (
                <div className="col-md-6 col-xl-3" key={addOn.id}>
                  <div className="p-4 border border-secondary-subtle bg-dark bg-opacity-25 h-100 d-flex flex-column">
                    <div className="small text-uppercase fs-text-gold mb-2" style={{ letterSpacing: '0.14em' }}>
                      Scope: {addOn.service_scope}
                    </div>
                    <h3 className="h5 text-light mb-2">{addOn.name}</h3>
                    <p className="small fs-text-muted-light mb-4 flex-grow-1">{addOn.description}</p>
                    <div className="pt-3 border-top border-secondary-subtle d-flex justify-content-between align-items-center">
                      <span className="font-display fs-4 fs-text-gold">
                        {formatCurrency(addOn.price, addOn.currency)}
                      </span>
                      {addOn.is_quantity_allowed && (
                        <span className="small text-secondary">Up to {addOn.max_quantity}x</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </PublicLayout>
  );
}
