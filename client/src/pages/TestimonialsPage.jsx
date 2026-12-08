import React, { useCallback, useEffect, useState } from 'react';
import PublicLayout from '../components/layout/PublicLayout';
import PageHero from '../components/common/PageHero';
import GoldButton from '../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../components/common/StateFeedback';
import { fetchReviews } from '../services/api';

const FILTERS = [
  { key: 'all', label: 'All Reviews' },
  { key: 'photography', label: 'Photography' },
  { key: 'videography', label: 'Cinema Films' },
  { key: 'combo', label: 'Photo + Cinema' },
];

export default function TestimonialsPage() {
  const [serviceType, setServiceType] = useState('all');
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchReviews({ serviceType });
      setReviews(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load client testimonials.');
    } finally {
      setLoading(false);
    }
  }, [serviceType]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) / reviews.length).toFixed(1)
      : '5.0';

  return (
    <PublicLayout>
      <PageHero
        eyebrow="Verified Client Stories"
        title="Reflections From"
        emphasis="Couples & Creative Teams"
        subtitle="Authentic feedback from weddings, destination celebrations, and commercial brand campaigns delivered through FrameStudio."
        backgroundImage="https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1800&q=80"
        breadcrumbs={[{ label: 'Testimonials' }]}
      />

      <section className="fs-section fs-surface-alabaster">
        <div className="container">
          <div className="p-4 bg-white border border-secondary-subtle mb-5 d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-4">
            <div className="d-flex align-items-center gap-4">
              <div>
                <div className="font-display display-4 fs-text-gold lh-1">{avgRating}</div>
                <div className="small text-uppercase fs-text-muted-dark mt-1">Average Rating</div>
              </div>
              <div className="border-start border-secondary-subtle ps-4">
                <div className="text-warning mb-1">
                  <i className="bi bi-star-fill me-1" />
                  <i className="bi bi-star-fill me-1" />
                  <i className="bi bi-star-fill me-1" />
                  <i className="bi bi-star-fill me-1" />
                  <i className="bi bi-star-fill" />
                </div>
                <div className="small fs-text-muted-dark">
                  Based on {reviews.length} approved studio client reviews
                </div>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-2">
              {FILTERS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`btn btn-sm rounded-pill px-3 py-2 text-uppercase fw-semibold ${
                    serviceType === item.key ? 'btn-dark text-warning' : 'btn-outline-dark'
                  }`}
                  style={{ fontSize: '0.72rem', letterSpacing: '0.12em' }}
                  onClick={() => setServiceType(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {loading && <LoadingState dark={false} message="Loading verified testimonials..." />}
          {error && <ErrorState dark={false} message={error} onRetry={loadReviews} />}
          {!loading && !error && reviews.length === 0 && (
            <EmptyState
              dark={false}
              icon="bi-chat-quote"
              title="No testimonials for this filter"
              actionLabel="View All Testimonials"
              onAction={() => setServiceType('all')}
            />
          )}

          {!loading && !error && reviews.length > 0 && (
            <div className="row g-4">
              {reviews.map((review) => (
                <div className="col-md-6 col-lg-4" key={review.id}>
                  <article className="fs-testimonial-card d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="fs-quote-mark" aria-hidden="true">&ldquo;</span>
                      <div className="text-warning small">
                        {Array.from({ length: review.rating }).map((_, idx) => (
                          <i key={idx} className="bi bi-star-fill ms-1" />
                        ))}
                      </div>
                    </div>

                    <h2 className="h5 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                      {review.headline}
                    </h2>
                    <p className="fs-text-muted-dark mb-4 flex-grow-1" style={{ fontSize: '0.94rem' }}>
                      {review.comment}
                    </p>

                    {review.package_name && (
                      <div className="mb-3">
                        <span className="badge bg-light text-dark border border-secondary-subtle fw-normal">
                          Collection: {review.package_name}
                        </span>
                      </div>
                    )}

                    <div className="d-flex align-items-center gap-3 pt-3 border-top border-secondary-subtle">
                      {review.reviewer_avatar_url && (
                        <img
                          src={review.reviewer_avatar_url}
                          alt={review.reviewer_name}
                          className="rounded-circle object-fit-cover"
                          style={{ width: 46, height: 46 }}
                          loading="lazy"
                        />
                      )}
                      <div>
                        <div className="fw-semibold small" style={{ color: 'var(--fs-ink-dark)' }}>
                          {review.reviewer_name}
                        </div>
                        <div className="small fs-text-muted-dark">
                          {review.event_label || review.reviewer_role}
                        </div>
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          )}

          <div className="text-center mt-5 pt-3">
            <GoldButton variant="dark" to="/contact">
              Commission Your Own Story
            </GoldButton>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
