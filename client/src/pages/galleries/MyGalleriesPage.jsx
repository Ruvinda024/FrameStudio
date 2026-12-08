import React, { useCallback, useEffect, useState } from 'react';
import PublicLayout from '../../components/layout/PublicLayout';
import PageHero from '../../components/common/PageHero';
import GoldButton from '../../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateFeedback';
import { fetchMyGalleriesApi } from '../../services/api';

export default function MyGalleriesPage() {
  const [galleries, setGalleries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadGalleries = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchMyGalleriesApi();
      setGalleries(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load your private galleries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGalleries();
  }, [loadGalleries]);

  return (
    <PublicLayout>
      <PageHero
        eyebrow="Private Client Vault"
        title="Delivered"
        emphasis="Galleries"
        subtitle="Access your private photography collections, 4K cinema deliverables, favorite selections, and full-resolution downloads."
        breadcrumbs={[{ label: 'My Galleries' }]}
      />

      <section className="fs-section fs-surface-obsidian">
        <div className="container">
          {loading && <LoadingState message="Unlocking your private gallery vault..." />}
          {error && <ErrorState message={error} onRetry={loadGalleries} />}

          {!loading && !error && galleries.length === 0 && (
            <EmptyState
              icon="bi-images"
              title="No published galleries yet"
              message="Once your photographer uploads and our studio publishes your event collection, your private vault will appear here."
              actionLabel="View My Bookings"
              onAction={() => (window.location.href = '/dashboard')}
            />
          )}

          {!loading && !error && galleries.length > 0 && (
            <div className="row g-4">
              {galleries.map((g) => (
                <div className="col-md-6 col-lg-4" key={g.id}>
                  <article className="fs-artist-card d-flex flex-column h-100">
                    <div className="fs-artist-photo" style={{ height: '260px' }}>
                      {g.coverUrl ? (
                        <img src={g.coverUrl} alt={g.title} loading="lazy" />
                      ) : (
                        <div className="w-100 h-100 bg-black d-flex align-items-center justify-content-center text-secondary">
                          <i className="bi bi-camera fs-1" />
                        </div>
                      )}
                      <span className="fs-media-chip">{g.media_count} Items</span>
                    </div>
                    <div className="p-4 d-flex flex-column flex-grow-1">
                      <div className="small text-uppercase fs-text-gold mb-1" style={{ letterSpacing: '0.14em' }}>
                        {g.event_date || 'Studio Commission'} · {g.order_code}
                      </div>
                      <h2 className="h4 text-light mb-2">{g.title}</h2>
                      <p className="small text-secondary mb-3">
                        {g.package_name} · Lead: {g.photographer_name || 'FrameStudio'}
                      </p>

                      <div className="mt-auto pt-3 border-top border-secondary-subtle d-flex justify-content-between align-items-center">
                        <span className="small text-secondary">
                          <i className="bi bi-heart-fill text-danger me-1" />
                          {g.favorite_count} Favorites
                        </span>
                        <GoldButton variant="gold" size="sm" to={`/galleries/${g.slug}`}>
                          Open Vault
                        </GoldButton>
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
