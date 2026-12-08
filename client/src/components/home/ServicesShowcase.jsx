import React from 'react';
import { motion } from 'framer-motion';
import SectionHeader from '../common/SectionHeader';
import GoldButton from '../common/GoldButton';

const DISCIPLINES = [
  {
    key: 'photography',
    badge: 'Still Photography',
    title: 'Fine Art & Editorial Stills',
    description:
      'From multi-day heritage weddings to sculpted studio portraiture and luxury architectural hospitality campaigns, our photographers work with natural light and medium-format optics.',
    image:
      'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1100&q=85',
    highlights: [
      'Leica, Hasselblad & Sony Alpha prime systems',
      'Curated 48-hour editorial preview gallery',
      'Museum-grade Italian linen heirloom albums',
    ],
  },
  {
    key: 'videography',
    badge: 'Cinema Production',
    title: 'Anamorphic 4K Motion Films',
    description:
      'Narrative wedding films and brand documentaries crafted with cinema-line bodies, multi-track ambient audio, CAA-licensed aerials, and bespoke orchestral color grading.',
    image:
      'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1100&q=85',
    highlights: [
      'RED Komodo 6K & Sony FX6 dual-camera crews',
      'Licensed aerial drone cinematography included',
      'Theatrical feature edits + vertical social teasers',
    ],
  },
];

export default function ServicesShowcase({ onSelectServiceFilter }) {
  return (
    <section id="services" className="fs-section fs-surface-ivory">
      <div className="container">
        <div className="row align-items-end justify-content-between mb-5 g-4">
          <div className="col-lg-7">
            <SectionHeader
              dark={false}
              eyebrow="Dual Creative Disciplines"
              title="Stillness & Motion, Directed Under One Roof"
              subtitle="Whether commissioning intimate photography, anamorphic cinema, or unified dual-crew coverage, every frame adheres to a singular editorial language."
            />
          </div>
          <div className="col-lg-auto">
            <GoldButton variant="outline-dark" to="/packages">
              Compare All Collections
            </GoldButton>
          </div>
        </div>

        <div className="row g-4">
          {DISCIPLINES.map((item, idx) => (
            <div className="col-lg-6" key={item.key}>
              <motion.article
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.6, delay: idx * 0.12 }}
                className="fs-service-card h-100 d-flex flex-column"
              >
                <div className="fs-service-media">
                  <img src={item.image} alt={item.title} loading="lazy" />
                  <span className="fs-service-badge">{item.badge}</span>
                </div>
                <div className="p-4 p-lg-5 d-flex flex-column flex-grow-1">
                  <h3 className="h2 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                    {item.title}
                  </h3>
                  <p className="fs-text-muted-dark mb-4">{item.description}</p>
                  <ul className="list-unstyled mb-4 d-flex flex-column gap-2">
                    {item.highlights.map((bullet) => (
                      <li key={bullet} className="d-flex align-items-center gap-2 small fw-medium">
                        <i className="bi bi-check2 fs-text-gold fs-6" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-2 d-flex flex-wrap gap-2">
                    <GoldButton
                      variant="dark"
                      size="sm"
                      to={`/services/${item.key}`}
                    >
                      Explore {item.key === 'photography' ? 'Photography' : 'Cinema'} Services
                    </GoldButton>
                    <GoldButton
                      variant="outline-dark"
                      size="sm"
                      href="#packages"
                      onClick={() => onSelectServiceFilter?.(item.key)}
                    >
                      Filter Packages
                    </GoldButton>
                  </div>
                </div>
              </motion.article>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
