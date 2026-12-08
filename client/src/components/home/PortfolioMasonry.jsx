import React, { useState } from 'react';
import { motion } from 'framer-motion';
import SectionHeader from '../common/SectionHeader';
import GoldButton from '../common/GoldButton';
import PortfolioLightbox from '../common/PortfolioLightbox';
import { EmptyState } from '../common/StateFeedback';
import { fetchPortfolio } from '../../services/api';

export default function PortfolioMasonry({ initialCategories = [], initialItems = [] }) {
  const [activeCategory, setActiveCategory] = useState('all');
  const [items, setItems] = useState(initialItems);
  const [loading, setLoading] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(null);

  React.useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  async function handleFilter(slug) {
    setActiveCategory(slug);
    setLoading(true);
    try {
      const response = await fetchPortfolio({ category: slug, featured: true });
      setItems(response.data.items || []);
    } catch {
      if (slug === 'all') {
        setItems(initialItems);
      } else {
        setItems(initialItems.filter((item) => item.category_slug === slug));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="portfolio" className="fs-section fs-surface-obsidian">
      <div className="container">
        <div className="row align-items-end justify-content-between mb-5 g-4">
          <div className="col-lg-6">
            <SectionHeader
              dark
              eyebrow="Selected Archives"
              title="Curated Portfolio"
              subtitle="A living study of light, architecture, emotion, and quiet luxury captured across heritage venues."
            />
          </div>
          <div className="col-lg-6 d-flex flex-wrap justify-content-lg-end gap-2">
            <button
              type="button"
              className={`fs-filter-pill ${activeCategory === 'all' ? 'is-active' : ''}`}
              onClick={() => handleFilter('all')}
            >
              All Works
            </button>
            {initialCategories.map((cat) => (
              <button
                type="button"
                key={cat.slug}
                className={`fs-filter-pill ${activeCategory === cat.slug ? 'is-active' : ''}`}
                onClick={() => handleFilter(cat.slug)}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="text-center py-5 text-secondary">
            <div className="spinner-border text-warning spinner-border-sm me-2" role="status" />
            Curating frames...
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No featured works in this category"
            actionLabel="View Full Portfolio"
            onAction={() => handleFilter('all')}
          />
        ) : (
          <div className="fs-masonry-grid">
            {items.map((item, idx) => (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.5, delay: (idx % 3) * 0.08 }}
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
                  <h3 className="h4 text-light mb-1">{item.title}</h3>
                  {item.photographer_name && (
                    <div className="small text-secondary">By {item.photographer_name}</div>
                  )}
                </div>
              </motion.article>
            ))}
          </div>
        )}

        <div className="text-center mt-4">
          <GoldButton variant="outline-gold" to="/portfolio">
            Explore Full Portfolio Archive <i className="bi bi-arrow-right" />
          </GoldButton>
        </div>
      </div>

      <PortfolioLightbox
        items={items}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onSelectIndex={setLightboxIdx}
      />
    </section>
  );
}
