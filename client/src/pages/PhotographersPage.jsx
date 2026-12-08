import React, { useCallback, useEffect, useState } from 'react';
import PublicLayout from '../components/layout/PublicLayout';
import PageHero from '../components/common/PageHero';
import GoldButton from '../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../components/common/StateFeedback';
import { fetchPhotographerDetail, fetchPhotographers } from '../services/api';

const SPECIALTIES = [
  { key: 'all', label: 'All Artists' },
  { key: 'photography', label: 'Photographers' },
  { key: 'videography', label: 'Cinematographers' },
  { key: 'hybrid', label: 'Hybrid & Aerial' },
];

export default function PhotographersPage() {
  const [specialty, setSpecialty] = useState('all');
  const [artists, setArtists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeArtist, setActiveArtist] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadArtists = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchPhotographers({ specialty });
      setArtists(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load studio artists.');
    } finally {
      setLoading(false);
    }
  }, [specialty]);

  useEffect(() => {
    loadArtists();
  }, [loadArtists]);

  const openArtistWorks = async (slug) => {
    setDetailLoading(true);
    try {
      const res = await fetchPhotographerDetail(slug);
      setActiveArtist(res.data);
    } catch {
      setActiveArtist(null);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <PublicLayout>
      <PageHero
        eyebrow="The Creative Collective"
        title="Principal Photographers &"
        emphasis="Cinema Directors"
        subtitle="Every FrameStudio commission is led personally by our senior in-house artists—combining fine-art portraiture with documentary storytelling."
        backgroundImage="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1800&q=80"
        breadcrumbs={[{ label: 'Photographers' }]}
      />

      <section className="fs-section fs-surface-obsidian">
        <div className="container">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-5">
            <div className="d-flex flex-wrap gap-2">
              {SPECIALTIES.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`fs-filter-pill ${specialty === item.key ? 'is-active' : ''}`}
                  onClick={() => setSpecialty(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <GoldButton variant="outline-gold" size="sm" to="/contact">
              Request Specific Lead Artist
            </GoldButton>
          </div>

          {loading && <LoadingState message="Loading studio artists..." />}
          {error && <ErrorState message={error} onRetry={loadArtists} />}
          {!loading && !error && artists.length === 0 && (
            <EmptyState
              title="No artists found in this specialty"
              actionLabel="Show All Artists"
              onAction={() => setSpecialty('all')}
            />
          )}

          {!loading && !error && artists.length > 0 && (
            <div className="row g-4">
              {artists.map((artist) => (
                <div className="col-md-6" key={artist.id}>
                  <article className="fs-artist-card d-flex flex-column h-100">
                    <div className="row g-0 h-100">
                      <div className="col-sm-5">
                        <div className="fs-artist-photo h-100" style={{ minHeight: '300px' }}>
                          <img src={artist.portrait_url} alt={artist.display_name} loading="lazy" />
                          <span className="fs-media-chip">{artist.specialty}</span>
                        </div>
                      </div>
                      <div className="col-sm-7 d-flex flex-column p-4">
                        <div className="small text-uppercase fs-text-gold mb-1" style={{ letterSpacing: '0.14em' }}>
                          {artist.years_experience} Years Experience
                        </div>
                        <h2 className="h4 text-light mb-1">{artist.display_name}</h2>
                        <div className="small text-secondary mb-3">{artist.title}</div>
                        <p className="small fs-text-muted-light mb-4">{artist.bio}</p>

                        <div className="mt-auto pt-3 border-top border-secondary-subtle">
                          <div className="small fs-text-gold mb-3">
                            <i className="bi bi-award me-1" />
                            {artist.awards_summary || 'Senior Atelier Lead'}
                          </div>
                          <div className="d-flex flex-wrap gap-2">
                            <GoldButton
                              variant="gold"
                              size="sm"
                              onClick={() => openArtistWorks(artist.slug)}
                            >
                              Selected Works
                            </GoldButton>
                            <GoldButton
                              variant="outline-gold"
                              size="sm"
                              to="/contact"
                              state={{
                                prefill: {
                                  subject: `Request Lead Artist: ${artist.display_name}`,
                                  message: `I would love to check availability for ${artist.display_name} for my upcoming event.`,
                                },
                              }}
                            >
                              Request Artist
                            </GoldButton>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {(detailLoading || activeArtist) && (
        <div
          className="modal fade show d-block fs-modal"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: 'rgba(5, 5, 7, 0.88)' }}
          onClick={() => setActiveArtist(null)}
        >
          <div
            className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content">
              <div className="modal-header">
                <div>
                  <span className="fs-eyebrow mb-2">Artist Dossier</span>
                  <h4 className="modal-title font-display text-light">
                    {activeArtist?.display_name || 'Loading Profile...'}
                  </h4>
                </div>
                <button type="button" className="btn-close" aria-label="Close" onClick={() => setActiveArtist(null)} />
              </div>
              <div className="modal-body">
                {detailLoading && <LoadingState message="Fetching artist archive..." />}
                {!detailLoading && activeArtist && (
                  <>
                    <p className="fs-text-muted-light mb-4">{activeArtist.bio}</p>
                    {activeArtist.works?.length > 0 ? (
                      <div className="row g-3">
                        {activeArtist.works.map((work) => (
                          <div className="col-md-4" key={work.id}>
                            <div className="border border-secondary-subtle bg-black overflow-hidden">
                              <img
                                src={work.image_url}
                                alt={work.title}
                                className="w-100 object-fit-cover"
                                style={{ height: '240px' }}
                              />
                              <div className="p-3">
                                <div className="small text-uppercase fs-text-gold">{work.category_name}</div>
                                <div className="fw-medium text-light">{work.title}</div>
                                <div className="small text-secondary">{work.camera_gear}</div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyState title="No featured works linked yet" />
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </PublicLayout>
  );
}
