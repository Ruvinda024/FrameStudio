import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import PublicLayout from '../components/layout/PublicLayout';
import PageHero from '../components/common/PageHero';
import GoldButton from '../components/common/GoldButton';
import PortfolioLightbox from '../components/common/PortfolioLightbox';
import { EmptyState, ErrorState, LoadingState } from '../components/common/StateFeedback';
import { fetchPortfolio } from '../services/api';

export default function PortfolioPage() {
  const { categorySlug } = useParams();
  const navigate = useNavigate();

  const [category, setCategory] = useState(categorySlug || 'all');
  const [mediaType, setMediaType] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lightboxIdx, setLightboxIdx] = useState(null);

  useEffect(() => {
    setCategory(categorySlug || 'all');
  }, [categorySlug]);

  const loadPortfolio = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchPortfolio({
        category,
        mediaType,
        search: appliedSearch,
      });
      setCategories(res.data?.categories || []);
      setItems(res.data?.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load portfolio items.');
    } finally {
      setLoading(false);
    }
  }, [category, mediaType, appliedSearch]);

  useEffect(() => {
    loadPortfolio();
  }, [loadPortfolio]);

  const handleCategoryChange = (slug) => {
    setCategory(slug);
    navigate(slug === 'all' ? '/portfolio' : `/portfolio/${slug}`);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
  };

  const handleResetFilters = () => {
    setMediaType('all');
    setSearchInput('');
    setAppliedSearch('');
    handleCategoryChange('all');
  };

  const activeCategoryObj = categories.find((c) => c.slug === category);

  return (
    <PublicLayout>
      <PageHero
        eyebrow="Curated Visual Archive"
        title={activeCategoryObj ? activeCategoryObj.name : 'Complete'}
        emphasis={activeCategoryObj ? 'Collection' : 'Portfolio'}
        subtitle={
          activeCategoryObj?.description ||
          'Browse wedding photography, 4K cinema films, editorial fashion lookbooks, and architectural hospitality commissions.'
        }
        backgroundImage={
          activeCategoryObj?.cover_image_url ||
          'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1800&q=80'
        }
        breadcrumbs={
          activeCategoryObj
            ? [{ label: 'Portfolio', to: '/portfolio' }, { label: activeCategoryObj.name }]
            : [{ label: 'Portfolio' }]
        }
      />

      <section className="fs-section fs-surface-obsidian">
        <div className="container">
          {/* Filter Controls Bar */}
          <div className="p-4 border border-secondary-subtle bg-dark bg-opacity-25 mb-5">
            <div className="row g-3 align-items-center justify-content-between">
              <div className="col-lg-7 d-flex flex-wrap gap-2">
                <button
                  type="button"
                  className={`fs-filter-pill ${category === 'all' ? 'is-active' : ''}`}
                  onClick={() => handleCategoryChange('all')}
                >
                  All Categories
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    className={`fs-filter-pill ${category === cat.slug ? 'is-active' : ''}`}
                    onClick={() => handleCategoryChange(cat.slug)}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              <div className="col-lg-5">
                <form onSubmit={handleSearchSubmit} className="row g-2">
                  <div className="col-sm-4">
                    <select
                      aria-label="Filter by media type"
                      className="fs-select py-2"
                      value={mediaType}
                      onChange={(e) => setMediaType(e.target.value)}
                    >
                      <option value="all">All Media</option>
                      <option value="photo">Photography</option>
                      <option value="video">Cinema Film</option>
                    </select>
                  </div>
                  <div className="col-sm-8 d-flex gap-2">
                    <input
                      type="search"
                      className="fs-input py-2"
                      placeholder="Search venue, title..."
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                    />
                    <GoldButton type="submit" variant="outline-gold" size="sm">
                      Filter
                    </GoldButton>
                  </div>
                </form>
              </div>
            </div>
          </div>

          {loading && <LoadingState message="Loading curated archive..." />}

          {error && <ErrorState message={error} onRetry={loadPortfolio} />}

          {!loading && !error && items.length === 0 && (
            <EmptyState
              icon="bi-images"
              title="No matching portfolio works"
              message="No commissions matched your current category, media format, or search keywords."
              actionLabel="Reset All Filters"
              onAction={handleResetFilters}
            />
          )}

          {!loading && !error && items.length > 0 && (
            <div className="fs-masonry-grid">
              {items.map((item, idx) => (
                <motion.article
                  key={item.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: (idx % 4) * 0.06 }}
                  className={`fs-portfolio-card ratio-${item.aspect_ratio || 'portrait'}`}
                  onClick={() => setLightboxIdx(idx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setLightboxIdx(idx)}
                >
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="fs-portfolio-img"
                    loading="lazy"
                  />
                  <span className="fs-media-chip">
                    <i className={`bi ${item.media_type === 'video' ? 'bi-film' : 'bi-camera'} me-1`} />
                    {item.category_name}
                  </span>
                  <div className="fs-portfolio-overlay">
                    <div className="small text-uppercase mb-1" style={{ letterSpacing: '0.14em', color: 'var(--fs-gold-light)' }}>
                      {item.location || 'Studio Commission'}
                    </div>
                    <h2 className="h4 text-light mb-1">{item.title}</h2>
                    {item.photographer_name && (
                      <div className="small text-secondary">By {item.photographer_name}</div>
                    )}
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </div>
      </section>

      <PortfolioLightbox
        items={items}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onSelectIndex={setLightboxIdx}
      />
    </PublicLayout>
  );
}
