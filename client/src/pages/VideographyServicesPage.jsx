import React, { useEffect, useState } from 'react';
import PublicLayout from '../components/layout/PublicLayout';
import PageHero from '../components/common/PageHero';
import SectionHeader from '../components/common/SectionHeader';
import GoldButton from '../components/common/GoldButton';
import PortfolioLightbox from '../components/common/PortfolioLightbox';
import { LoadingState, ErrorState } from '../components/common/StateFeedback';
import { fetchPackages, fetchPortfolio, formatCurrency } from '../services/api';

const CINEMA_SPECS = [
  {
    title: 'Anamorphic 4K / 6K Capture',
    detail: 'Filmed in 10-bit Log/RAW on RED Komodo 6K and Sony FX6 cinema cameras for rich highlight roll-off.',
    icon: 'bi-camera-reels',
  },
  {
    title: 'Multi-Track Sound Design',
    detail: 'Discrete wireless lapels for vows and speeches blended with ambient natural audio and licensed orchestral stems.',
    icon: 'bi-soundwave',
  },
  {
    title: 'Licensed Aerial Cinematography',
    detail: 'CAA-certified drone pilots capturing sweeping coastal cliffs, heritage estates, and tea-country vistas.',
    icon: 'bi-compass',
  },
  {
    title: 'Same-Day Reception Edits',
    detail: 'On-site editor crafting a theatrical 3-minute highlight cut premiered during your evening celebration.',
    icon: 'bi-lightning-charge',
  },
];

export default function VideographyServicesPage() {
  const [packages, setPackages] = useState([]);
  const [films, setFilms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lightboxIdx, setLightboxIdx] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [pkgRes, comboRes, portRes] = await Promise.all([
        fetchPackages('videography'),
        fetchPackages('combo'),
        fetchPortfolio({ mediaType: 'video' }),
      ]);
      setPackages([...(pkgRes.data || []), ...(comboRes.data || [])]);
      setFilms(portRes.data?.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load videography services.');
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
        eyebrow="Cinema & Motion Division"
        title="4K Anamorphic Films"
        emphasis="Driven by Sound & Story"
        subtitle="Theatrical wedding films, resort documentaries, and commercial brand stories engineered with cinema optics and bespoke color grading."
        backgroundImage="https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1800&q=80"
        breadcrumbs={[{ label: 'Services' }, { label: 'Videography' }]}
      >
        <div className="d-flex flex-wrap gap-3">
          <GoldButton variant="gold" to="/packages?serviceType=videography">
            Explore Cinema Packages
          </GoldButton>
          <GoldButton variant="outline-gold" to="/contact">
            Request Production Brief
          </GoldButton>
        </div>
      </PageHero>

      <section className="fs-section fs-surface-ivory">
        <div className="container">
          <div className="mb-5">
            <SectionHeader
              dark={false}
              eyebrow="Production Craft"
              title="Cinema-Grade Motion Engineering"
              subtitle="Every motion commission combines director-led pacing with unobtrusive multi-cam coverage."
            />
          </div>
          <div className="row g-4">
            {CINEMA_SPECS.map((spec) => (
              <div className="col-md-6 col-xl-3" key={spec.title}>
                <div className="p-4 bg-white border border-secondary-subtle h-100">
                  <i className={`bi ${spec.icon} fs-2 fs-text-gold d-block mb-3`} />
                  <h3 className="h5 mb-2" style={{ color: 'var(--fs-ink-dark)' }}>{spec.title}</h3>
                  <p className="small fs-text-muted-dark mb-0">{spec.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="fs-section fs-surface-obsidian">
        <div className="container">
          <div className="mb-5">
            <SectionHeader
              dark
              eyebrow="Motion Collections"
              title="Cinema &amp; Photo + Film Packages"
              subtitle="Select standalone 4K cinema direction or unified Photo + Cinema coverage."
            />
          </div>

          {loading && <LoadingState message="Loading cinema collections..." />}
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
                        View Full Specification
                      </GoldButton>
                      <GoldButton
                        variant="outline-gold"
                        size="sm"
                        to="/contact"
                        state={{
                          prefill: {
                            serviceInterest: pkg.name,
                            subject: `Cinema Production Inquiry: ${pkg.name}`,
                            message: `I would like to check cinema crew availability for ${pkg.name}.`,
                          },
                        }}
                      >
                        Check Crew Availability
                      </GoldButton>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {!loading && !error && films.length > 0 && (
        <section className="fs-section fs-surface-charcoal">
          <div className="container">
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-end mb-5 gap-3">
              <SectionHeader
                dark
                eyebrow="Motion Reels"
                title="Featured Cinema Commissions"
              />
              <GoldButton variant="outline-gold" size="sm" to="/portfolio/cinema">
                View Cinema Archive
              </GoldButton>
            </div>
            <div className="row g-4">
              {films.map((item, idx) => (
                <div className="col-md-6 col-lg-4" key={item.id}>
                  <article
                    className="fs-portfolio-card ratio-landscape mb-0"
                    onClick={() => setLightboxIdx(idx)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && setLightboxIdx(idx)}
                  >
                    <img src={item.image_url} alt={item.title} className="fs-portfolio-img" loading="lazy" />
                    <span className="fs-media-chip">
                      <i className="bi bi-film me-1" /> Cinema Film
                    </span>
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
        items={films}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onSelectIndex={setLightboxIdx}
      />
    </PublicLayout>
  );
}
