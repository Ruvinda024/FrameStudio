import React from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Pagination, Autoplay } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import SectionHeader from '../common/SectionHeader';
import GoldButton from '../common/GoldButton';

export default function PhotographersCarousel({ photographers = [] }) {
  return (
    <section id="artists" className="fs-section fs-surface-obsidian">
      <div className="container">
        <div className="row align-items-end justify-content-between mb-5 g-4">
          <div className="col-lg-7">
            <SectionHeader
              dark
              eyebrow="The Collective"
              title="Principal Photographers &amp; Directors"
              subtitle="A tight-knit atelier of award-winning visual storytellers who direct every shoot personally—never outsourced."
            />
          </div>
          <div className="col-lg-auto">
            <GoldButton variant="outline-gold" size="sm" to="/photographers">
              Meet Full Collective
            </GoldButton>
          </div>
        </div>

        <Swiper
          modules={[Pagination, Autoplay]}
          spaceBetween={24}
          slidesPerView={1}
          pagination={{ clickable: true }}
          autoplay={{ delay: 5500, disableOnInteraction: true }}
          breakpoints={{
            768: { slidesPerView: 2 },
            1200: { slidesPerView: 3 },
          }}
          className="pb-5"
        >
          {photographers.map((artist) => (
            <SwiperSlide key={artist.id} className="h-auto">
              <article className="fs-artist-card d-flex flex-column">
                <div className="fs-artist-photo">
                  <img src={artist.portrait_url} alt={artist.display_name} loading="lazy" />
                  <span className="fs-media-chip">{artist.specialty}</span>
                </div>
                <div className="p-4 d-flex flex-column flex-grow-1">
                  <div className="small text-uppercase mb-1" style={{ letterSpacing: '0.14em', color: 'var(--fs-gold)' }}>
                    {artist.years_experience} Years Experience
                  </div>
                  <h3 className="h4 text-light mb-1">{artist.display_name}</h3>
                  <div className="small text-secondary mb-3">{artist.title}</div>
                  <p className="small fs-text-muted-light mb-4">{artist.bio}</p>
                  <div className="mt-auto pt-3 border-top border-secondary-subtle d-flex justify-content-between align-items-center small">
                    <span className="fs-text-gold">{artist.awards_summary || 'Senior Atelier Lead'}</span>
                    {artist.instagram_handle && (
                      <span className="text-secondary">{artist.instagram_handle}</span>
                    )}
                  </div>
                </div>
              </article>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>
    </section>
  );
}
