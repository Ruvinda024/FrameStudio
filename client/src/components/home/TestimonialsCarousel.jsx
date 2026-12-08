import React from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import SectionHeader from '../common/SectionHeader';
import GoldButton from '../common/GoldButton';

export default function TestimonialsCarousel({ reviews = [] }) {
  return (
    <section id="testimonials" className="fs-section fs-surface-alabaster">
      <div className="container">
        <div className="mb-5">
          <SectionHeader
            dark={false}
            align="center"
            eyebrow="Client Reflections"
            title="Words From Couples &amp; Creative Directors"
            subtitle="Verified reviews from recent celebrations and commercial commissions delivered through FrameStudio."
          />
        </div>

        <Swiper
          modules={[Pagination]}
          spaceBetween={24}
          slidesPerView={1}
          pagination={{ clickable: true }}
          breakpoints={{
            768: { slidesPerView: 2 },
            1200: { slidesPerView: 3 },
          }}
          className="pb-5"
        >
          {reviews.map((review) => (
            <SwiperSlide key={review.id} className="h-auto">
              <article className="fs-testimonial-card d-flex flex-column">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="fs-quote-mark" aria-hidden="true">&ldquo;</span>
                  <div className="text-warning small" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: review.rating }).map((_, idx) => (
                      <i key={idx} className="bi bi-star-fill ms-1" />
                    ))}
                  </div>
                </div>

                <h3 className="h5 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                  {review.headline}
                </h3>
                <p className="fs-text-muted-dark mb-4 flex-grow-1" style={{ fontSize: '0.94rem' }}>
                  {review.comment}
                </p>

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
            </SwiperSlide>
          ))}
        </Swiper>

        <div className="text-center mt-2">
          <GoldButton variant="outline-dark" size="sm" to="/testimonials">
            Read All Client Reviews
          </GoldButton>
        </div>
      </div>
    </section>
  );
}
