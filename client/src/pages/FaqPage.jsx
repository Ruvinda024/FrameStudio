import React, { useCallback, useEffect, useState } from 'react';
import PublicLayout from '../components/layout/PublicLayout';
import PageHero from '../components/common/PageHero';
import GoldButton from '../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../components/common/StateFeedback';
import { fetchFaqs } from '../services/api';

export default function FaqPage() {
  const [faqs, setFaqs] = useState([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFaqs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchFaqs();
      setFaqs(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load frequently asked questions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFaqs();
  }, [loadFaqs]);

  const categories = ['all', ...new Set(faqs.map((item) => item.category))];

  const filteredFaqs = faqs.filter((item) => {
    const matchesCat = category === 'all' || item.category === category;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.question.toLowerCase().includes(q) ||
      item.answer.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <PublicLayout>
      <PageHero
        eyebrow="Client Guide"
        title="Frequently Asked"
        emphasis="Questions"
        subtitle="Everything you need to know about retainers, delivery timelines, travel logistics, and private online vaults."
        backgroundImage="https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=1800&q=80"
        breadcrumbs={[{ label: 'FAQ' }]}
      />

      <section className="fs-section fs-surface-ivory">
        <div className="container" style={{ maxWidth: '940px' }}>
          <div className="row g-3 align-items-center mb-4">
            <div className="col-md-7 d-flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`btn btn-sm rounded-pill px-3 py-2 text-uppercase fw-semibold ${
                    category === cat ? 'btn-dark text-warning' : 'btn-outline-dark'
                  }`}
                  style={{ fontSize: '0.7rem', letterSpacing: '0.12em' }}
                  onClick={() => setCategory(cat)}
                >
                  {cat === 'all' ? 'All Topics' : cat}
                </button>
              ))}
            </div>
            <div className="col-md-5">
              <input
                type="search"
                className="fs-input py-2"
                placeholder="Search questions..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search frequently asked questions"
              />
            </div>
          </div>

          {loading && <LoadingState dark={false} message="Loading studio FAQ..." />}
          {error && <ErrorState dark={false} message={error} onRetry={loadFaqs} />}
          {!loading && !error && filteredFaqs.length === 0 && (
            <EmptyState
              dark={false}
              icon="bi-question-circle"
              title="No matching questions"
              actionLabel="Clear Search"
              onAction={() => {
                setCategory('all');
                setSearch('');
              }}
            />
          )}

          {!loading && !error && filteredFaqs.length > 0 && (
            <div className="accordion fs-accordion" id="fsFaqAccordion">
              {filteredFaqs.map((faq, idx) => (
                <div className="accordion-item" key={faq.id}>
                  <h2 className="accordion-header">
                    <button
                      className={`accordion-button ${idx !== 0 ? 'collapsed' : ''}`}
                      type="button"
                      data-bs-toggle="collapse"
                      data-bs-target={`#faqCollapse-${faq.id}`}
                      aria-expanded={idx === 0}
                      aria-controls={`faqCollapse-${faq.id}`}
                    >
                      <span className="me-3 small text-uppercase fs-text-gold" style={{ fontFamily: 'var(--fs-font-sans)', fontSize: '0.68rem', letterSpacing: '0.14em' }}>
                        {faq.category}
                      </span>
                      {faq.question}
                    </button>
                  </h2>
                  <div
                    id={`faqCollapse-${faq.id}`}
                    className={`accordion-collapse collapse ${idx === 0 ? 'show' : ''}`}
                    data-bs-parent="#fsFaqAccordion"
                  >
                    <div className="accordion-body">{faq.answer}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 p-4 p-md-5 bg-black text-light border border-warning-subtle d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
            <div>
              <h3 className="h4 text-light mb-1">Have a Custom Commission Question?</h3>
              <p className="small fs-text-muted-light mb-0">
                Our Colombo studio producer is happy to prepare a custom multi-day wedding or commercial quote.
              </p>
            </div>
            <GoldButton variant="gold" size="sm" to="/contact">
              Ask Studio Concierge
            </GoldButton>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
