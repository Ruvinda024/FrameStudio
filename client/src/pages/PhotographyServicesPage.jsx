import React, { useEffect, useState } from 'react';
import PublicLayout from '../components/layout/PublicLayout';
import PageHero from '../components/common/PageHero';
import SectionHeader from '../components/common/SectionHeader';
import GoldButton from '../components/common/GoldButton';
import PortfolioLightbox from '../components/common/PortfolioLightbox';
import { LoadingState, ErrorState } from '../components/common/StateFeedback';
import { fetchPackages, fetchPortfolio, formatCurrency } from '../services/api';

const PHOTO_PILLARS = [
  {
    title: 'Editorial & Heritage Weddings',
    detail: 'Two senior photographers documenting intimate ceremonies, family heirlooms, and golden-hour portraits with unobtrusive poise.',
    icon: 'bi-heart',
  },
  {
    title: 'Fashion & Studio Portraiture',
    detail: 'Sculpted studio lighting, tethered capture, and medium-format tonal richness for lookbooks, artists, and executives.',
    icon: 'bi-person-bounding-box',
  },
  {
    title: 'Hospitality & Architecture',
    detail: 'Perspective-corrected interiors and twilight resort storytelling engineered for global hospitality campaigns.',
    icon: 'bi-building',
  },
  {
    title: 'Archival Linen Albums',
    detail: 'Handbound Italian linen albums and museum-grade cotton rag prints curated in-house after final color grading.',
    icon: 'bi-book',
  },
];

export default function PhotographyServicesPage() {
  const [packages, setPackages] = useState([]);
  const [works, setWorks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lightboxIdx, setLightboxIdx] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [pkgRes, portRes] = await Promise.all([
        fetchPackages('photography'),
        fetchPortfolio({ mediaType: 'photo' }),
      ]);
      setPackages(pkgRes.data || []);
      setWorks((portRes.data?.items || []).slice(0, 6));
    } catch (err) {
      setError(err.message || 'Unable to load photography services.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <PublicLayout>
      <PageHero
        eyebrow="Still Photography Atelier"
        title="Editorial Stills Crafted in"
        emphasis="Natural & Sculpted Light"
        subtitle="Timeless fine-art wedding photography, fashion lookbooks, and architectural portraiture delivered in warm filmic color."
        backgroundImage="https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1800&q=80"
        breadcrumbs={[{ label: 'Services' }, { label: 'Photography' }]}
      >
        <div className="d-flex flex-wrap gap-3">
          <GoldButton variant="gold" to="/packages?serviceType=photography">
            Compare Photo Packages
          </GoldButton>
          <GoldButton variant="outline-gold" to="/contact">
            Book a Photo Session
          </GoldButton>
        </div>
      </PageHero>

      <section className="fs-section fs-surface-ivory">
        <div className="container">
          <div className="mb-5">
            <SectionHeader
              dark={false}
              eyebrow="Core Capabilities"
              title="Dedicated Still Photography Disciplines"
              subtitle="Tailored lighting, medium-format optics, and calm artistic direction for every environment."
            />
          </div>
          <div className="row g-4">
            {PHOTO_PILLARS.map((pillar) => (
              <div className="col-md-6 col-xl-3" key={pillar.title}>
                <div className="p-4 bg-white border border-secondary-subtle h-100">
                  <i className={`bi ${pillar.icon} fs-2 fs-text-gold d-block mb-3`} />
                  <h3 className="h5 mb-2" style={{ color: 'var(--fs-ink-dark)' }}>{pillar.title}</h3>
                  <p className="small fs-text-muted-dark mb-0">{pillar.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="fs-section fs-surface-obsidian">
        <div className="container">
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-end mb-5 gap-3">
            <SectionHeader
              dark
              eyebrow="Collections"
              title="Photography Investment Tiers"
              subtitle="Live catalog pricing pulled directly from our studio database."
            />
            <GoldButton variant="outline-gold" size="sm" to="/packages">
              View All Packages &amp; Combos
            </GoldButton>
          </div>

          {loading && <LoadingState message="Loading photography collections..." />}
          {error && <ErrorState message={error} onRetry={loadData} />}

          {!loading && !error && (
            <div className="row g-4">
              {packages.map((pkg) => (
                <div className="col-lg-6" key={pkg.id}>
                  <article className="p-4 p-md-5 border border-warning-subtle bg-dark bg-opacity-25 h-100 d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-start gap-3 mb-3">
                      <div>
                        <div className="small text-uppercase fs-text-gold mb-1" style={{ letterSpacing: '0.16em' }}>
                          {pkg.category} · {pkg.duration_hours} hrs
                        </div>
                        <h3 className="h3 text-light mb-0">{pkg.name}</h3>
                      </div>
                      <div className="text-end">
                        <div className="font-display fs-3 fs-text-gold">
                          {formatCurrency(pkg.base_price, pkg.currency)}
                        </div>
                        <div className="small text-secondary">{pkg.deposit_percentage}% deposit</div>
                      </div>
                    </div>

                    <p className="fs-text-muted-light mb-4">{pkg.description}</p>

                    <ul className="fs-package-feature-list mb-4">
                      {pkg.features.map((feat) => (
                        <li key={feat.id}>
                          <i className="bi bi-check2 fs-text-gold mt-1" />
                          <span>{feat.text}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-auto d-flex flex-wrap gap-3">
                      <GoldButton variant="gold" size="sm" to={`/packages/${pkg.slug}`}>
                        Full Details &amp; Add-ons
                      </GoldButton>
                      <GoldButton
                        variant="outline-gold"
                        size="sm"
                        to="/contact"
                        state={{
                          prefill: {
                            serviceInterest: pkg.name,
                            subject: `Photography Booking Inquiry: ${pkg.name}`,
                            message: `I would like to inquire about reserving the ${pkg.name} collection.`,
                          },
                        }}
                      >
                        Inquire Availability
                      </GoldButton>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {!loading && !error && works.length > 0 && (
        <section className="fs-section fs-surface-alabaster">
          <div className="container">
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-end mb-5 gap-3">
              <SectionHeader
                dark={false}
                eyebrow="Selected Stills"
                title="Recent Photography Commissions"
              />
              <GoldButton variant="dark" size="sm" to="/portfolio">
                Open Full Portfolio
              </GoldButton>
            </div>
            <div className="row g-4">
              {works.map((item, idx) => (
                <div className="col-md-6 col-lg-4" key={item.id}>
                  <article
                    className="fs-portfolio-card ratio-portrait mb-0"
                    onClick={() => setLightboxIdx(idx)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && setLightboxIdx(idx)}
                  >
                    <img src={item.image_url} alt={item.title} className="fs-portfolio-img" loading="lazy" />
                    <span className="fs-media-chip">{item.category_name}</span>
                    <div className="fs-portfolio-overlay">
                      <div className="small text-uppercase fs-text-gold mb-1">{item.location}</div>
                      <h3 className="h5 text-light mb-0">{item.title}</h3>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <PortfolioLightbox
        items={works}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onSelectIndex={setLightboxIdx}
      />
    </PublicLayout>
  );
}
