import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import PublicLayout from '../components/layout/PublicLayout';
import PageHero from '../components/common/PageHero';
import SectionHeader from '../components/common/SectionHeader';
import GoldButton from '../components/common/GoldButton';
import { LoadingState, ErrorState } from '../components/common/StateFeedback';
import { fetchPhotographers } from '../services/api';

const MILESTONES = [
  {
    year: '2016',
    title: 'Colombo Atelier Founded',
    detail: 'Opened our first natural-light portrait and fine-art darkroom space in Cinnamon Gardens.',
  },
  {
    year: '2019',
    title: '4K Anamorphic Cinema Division',
    detail: 'Expanded into theatrical wedding films and boutique resort storytelling with RED & Sony cinema systems.',
  },
  {
    year: '2023',
    title: 'Galle Fort Heritage Studio',
    detail: 'Launched our southern coastal concierge desk serving destination weddings across Galle, Weligama, and Tangalle.',
  },
  {
    year: '2026',
    title: 'Private Client Digital Vaults',
    detail: 'Introduced bespoke encrypted gallery vaults and synchronized online collection booking across Sri Lanka & abroad.',
  },
];

const GEAR_STANDARDS = [
  { icon: 'bi-camera', title: 'Medium Format & Leica Stills', spec: 'Hasselblad X2D 100C, Leica SL2-S & Sony A1 prime glass' },
  { icon: 'bi-film', title: '6K / 4K Cinema Capture', spec: 'RED Komodo 6K, Sony FX6 & Atlas Orion anamorphic primes' },
  { icon: 'bi-send', title: 'CAA Licensed Aerials', spec: 'DJI Inspire 3 & Mavic 3 Pro Cine dual-operator aerial crews' },
  { icon: 'bi-shield-check', title: 'Triple Redundant Backup', spec: 'Dual-card in-camera mirroring plus off-site RAID archival' },
];

export default function AboutPage() {
  const [artists, setArtists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadArtists = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchPhotographers();
      setArtists(res.data || []);
    } catch (err) {
      setError(err.message || 'Could not load studio artists.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadArtists();
  }, []);

  return (
    <PublicLayout>
      {({ settings }) => (
        <>
          <PageHero
            eyebrow="Our Heritage & Craft"
            title="An Atelier Built on"
            emphasis="Light, Restraint & Emotion"
            subtitle="Founded in Colombo in 2016, FrameStudio unites documentary honesty with luxury editorial direction for celebrations and brands."
            backgroundImage="https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1800&q=80"
            breadcrumbs={[{ label: 'About' }]}
          />

          <section className="fs-section fs-surface-ivory">
            <div className="container">
              <div className="row g-5 align-items-center">
                <div className="col-lg-6">
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6 }}
                  >
                    <SectionHeader
                      dark={false}
                      eyebrow="Studio Philosophy"
                      title="We Photograph How It Felt, Not Just How It Looked"
                      subtitle="Trends fade within seasons. Our color science, composition, and pacing are rooted in cinema history and fine-art portraiture so your archive feels timeless decades from now."
                    />
                    <p className="fs-text-muted-dark mt-4 mb-4">
                      We intentionally accept a limited number of commissions each month. Every wedding,
                      editorial lookbook, and commercial film is directed personally by our principal artists—supported
                      by dedicated colorists, sound designers, and lighting technicians.
                    </p>
                    <div className="d-flex flex-wrap gap-3">
                      <GoldButton variant="dark" to="/portfolio">
                        Explore Curated Portfolio
                      </GoldButton>
                      <GoldButton variant="outline-dark" to="/photographers">
                        Meet Full Collective
                      </GoldButton>
                    </div>
                  </motion.div>
                </div>

                <div className="col-lg-6">
                  <div className="row g-3">
                    <div className="col-6">
                      <img
                        src="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=85"
                        alt="Galle Fort editorial bridal frame"
                        className="w-100 rounded-1 object-fit-cover"
                        style={{ height: '380px' }}
                        loading="lazy"
                      />
                    </div>
                    <div className="col-6 pt-md-5">
                      <img
                        src="https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=85"
                        alt="Studio chiaroscuro portrait"
                        className="w-100 rounded-1 object-fit-cover"
                        style={{ height: '380px' }}
                        loading="lazy"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="fs-section fs-surface-obsidian">
            <div className="container">
              <div className="mb-5">
                <SectionHeader
                  dark
                  eyebrow="Technical Craft"
                  title="Cinema-Grade Systems & Archival Standards"
                  subtitle="Every FrameStudio crew deploys calibrated optics, redundant recording media, and studio-grade audio capture."
                />
              </div>
              <div className="row g-4">
                {GEAR_STANDARDS.map((item) => (
                  <div className="col-md-6 col-xl-3" key={item.title}>
                    <div className="p-4 border border-secondary-subtle h-100 bg-dark bg-opacity-25">
                      <i className={`bi ${item.icon} fs-2 fs-text-gold d-block mb-3`} />
                      <h3 className="h5 text-light mb-2">{item.title}</h3>
                      <p className="small fs-text-muted-light mb-0">{item.spec}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="fs-section fs-surface-alabaster">
            <div className="container">
              <div className="mb-5">
                <SectionHeader
                  dark={false}
                  eyebrow="Our Journey"
                  title="A Decade of Visual Storytelling"
                />
              </div>
              <div className="row g-4">
                {MILESTONES.map((step) => (
                  <div className="col-md-6 col-xl-3" key={step.year}>
                    <div className="p-4 bg-white border border-secondary-subtle h-100">
                      <div className="font-display fs-2 fs-text-gold mb-2">{step.year}</div>
                      <h3 className="h5 mb-2" style={{ color: 'var(--fs-ink-dark)' }}>{step.title}</h3>
                      <p className="small fs-text-muted-dark mb-0">{step.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="fs-section fs-surface-charcoal">
            <div className="container">
              <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-end mb-5 gap-3">
                <SectionHeader
                  dark
                  eyebrow="Leadership"
                  title="Principal Artists"
                  subtitle="Meet the photographers and cinema directors shaping FrameStudio."
                />
                <GoldButton variant="outline-gold" size="sm" to="/photographers">
                  View Artist Profiles
                </GoldButton>
              </div>

              {loading && <LoadingState message="Loading studio collective..." />}
              {error && <ErrorState message={error} onRetry={loadArtists} />}
              {!loading && !error && (
                <div className="row g-4">
                  {artists.slice(0, 4).map((artist) => (
                    <div className="col-md-6 col-xl-3" key={artist.id}>
                      <article className="fs-artist-card d-flex flex-column">
                        <div className="fs-artist-photo" style={{ height: '300px' }}>
                          <img src={artist.portrait_url} alt={artist.display_name} loading="lazy" />
                        </div>
                        <div className="p-4">
                          <div className="small text-uppercase fs-text-gold mb-1" style={{ letterSpacing: '0.14em' }}>
                            {artist.specialty}
                          </div>
                          <h3 className="h5 text-light mb-1">{artist.display_name}</h3>
                          <p className="small text-secondary mb-0">{artist.title}</p>
                        </div>
                      </article>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-5 p-4 p-md-5 border border-warning-subtle bg-black d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-4">
                <div>
                  <div className="small text-uppercase fs-text-gold mb-1" style={{ letterSpacing: '0.16em' }}>
                    Visit Our Ateliers
                  </div>
                  <h3 className="h4 text-light mb-1">
                    {settings.studio_address || '42 Ward Place, Cinnamon Gardens, Colombo 07'}
                  </h3>
                  <div className="small text-secondary">
                    Southern Desk: {settings.galle_atelier_address || '18 Lighthouse Street, Galle Fort'}
                  </div>
                </div>
                <GoldButton variant="gold" to="/contact">
                  Schedule Private Consultation
                </GoldButton>
              </div>
            </div>
          </section>
        </>
      )}
    </PublicLayout>
  );
}
