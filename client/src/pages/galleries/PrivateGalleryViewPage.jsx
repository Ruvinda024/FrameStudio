import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import PublicLayout from '../../components/layout/PublicLayout';
import PageHero from '../../components/common/PageHero';
import GoldButton from '../../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  fetchGalleryDetailApi,
  getGalleryZipUrl,
  submitFavoritesApi,
  toggleMediaFavoriteApi,
} from '../../services/api';

export default function PrivateGalleryViewPage() {
  const { slug } = useParams();

  const [albumId, setAlbumId] = useState('all');
  const [mediaType, setMediaType] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [viewerIdx, setViewerIdx] = useState(null);
  const [favNote, setFavNote] = useState('');
  const [submittingFavs, setSubmittingFavs] = useState(false);
  const [favMsg, setFavMsg] = useState('');

  const loadGallery = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchGalleryDetailApi(slug, { albumId, mediaType, favoritesOnly });
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Unable to access this private gallery.');
    } finally {
      setLoading(false);
    }
  }, [slug, albumId, mediaType, favoritesOnly]);

  useEffect(() => {
    loadGallery();
  }, [loadGallery]);

  useEffect(() => {
    if (viewerIdx === null || !data?.media?.length) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setViewerIdx(null);
      if (e.key === 'ArrowRight') setViewerIdx((i) => (i + 1) % data.media.length);
      if (e.key === 'ArrowLeft') setViewerIdx((i) => (i - 1 + data.media.length) % data.media.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewerIdx, data?.media?.length]);

  const handleToggleFav = async (mediaId, e) => {
    e?.stopPropagation();
    try {
      const res = await toggleMediaFavoriteApi(slug, mediaId);
      setData((prev) => ({
        ...prev,
        media: prev.media.map((m) =>
          m.id === mediaId ? { ...m, isFavorite: res.data.isFavorite } : m
        ),
      }));
    } catch {
      // Ignore transient error
    }
  };

  const handleSubmitFavorites = async (e) => {
    e.preventDefault();
    setSubmittingFavs(true);
    setFavMsg('');
    try {
      const res = await submitFavoritesApi(slug, favNote);
      setFavMsg(res.message);
      setFavNote('');
    } catch (err) {
      setFavMsg(err.message || 'Could not send favorites.');
    } finally {
      setSubmittingFavs(false);
    }
  };

  const gallery = data?.gallery;
  const albums = data?.albums || [];
  const media = data?.media || [];
  const activeItem = viewerIdx !== null ? media[viewerIdx] : null;
  const favCount = media.filter((m) => m.isFavorite).length;

  return (
    <PublicLayout>
      {loading && !data ? (
        <section className="fs-section fs-surface-obsidian" style={{ paddingTop: '9rem' }}>
          <div className="container">
            <LoadingState message="Decrypting private client gallery..." />
          </div>
        </section>
      ) : error ? (
        <section className="fs-section fs-surface-obsidian" style={{ paddingTop: '9rem' }}>
          <div className="container">
            <ErrorState title="Gallery Access Restricted" message={error} onRetry={loadGallery} />
            <div className="text-center">
              <GoldButton variant="outline-gold" to="/galleries">
                Back to My Galleries
              </GoldButton>
            </div>
          </div>
        </section>
      ) : gallery ? (
        <>
          <PageHero
            eyebrow={`Private Vault · ${gallery.orderCode}`}
            title={gallery.title}
            subtitle={`${gallery.eventType} · ${gallery.eventLocation} · Delivered ${gallery.deliveryDate || gallery.eventDate || ''}`}
            breadcrumbs={[{ label: 'My Galleries', to: '/galleries' }, { label: gallery.title }]}
          >
            <div className="d-flex flex-wrap gap-2">
              {gallery.allowDownloads && (
                <>
                  <a href={getGalleryZipUrl(gallery.slug, false)} className="fs-btn fs-btn-gold fs-btn-sm">
                    <i className="bi bi-file-earmark-zip" /> Download Full ZIP
                  </a>
                  {favCount > 0 && (
                    <a href={getGalleryZipUrl(gallery.slug, true)} className="fs-btn fs-btn-outline-gold fs-btn-sm">
                      <i className="bi bi-heart-fill" /> Download Favorites ZIP ({favCount})
                    </a>
                  )}
                </>
              )}
            </div>
          </PageHero>

          <section className="fs-section fs-surface-obsidian">
            <div className="container">
              {/* Filter Bar */}
              <div className="p-3 p-md-4 border border-secondary-subtle bg-dark bg-opacity-25 mb-4">
                <div className="row g-3 align-items-center justify-content-between">
                  <div className="col-lg-7 d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={`fs-filter-pill ${albumId === 'all' ? 'is-active' : ''}`}
                      onClick={() => setAlbumId('all')}
                    >
                      All Albums
                    </button>
                    {albums.map((alb) => (
                      <button
                        key={alb.id}
                        type="button"
                        className={`fs-filter-pill ${String(albumId) === String(alb.id) ? 'is-active' : ''}`}
                        onClick={() => setAlbumId(String(alb.id))}
                      >
                        {alb.title}
                      </button>
                    ))}
                  </div>

                  <div className="col-lg-5 d-flex flex-wrap justify-content-lg-end gap-2">
                    <select
                      aria-label="Filter media type"
                      className="fs-select py-2"
                      style={{ width: 'auto' }}
                      value={mediaType}
                      onChange={(e) => setMediaType(e.target.value)}
                    >
                      <option value="all">Photos &amp; Videos</option>
                      <option value="photo">Photos Only</option>
                      <option value="video">Videos Only</option>
                    </select>
                    <button
                      type="button"
                      className={`fs-filter-pill ${favoritesOnly ? 'is-active' : ''}`}
                      onClick={() => setFavoritesOnly((f) => !f)}
                    >
                      <i className="bi bi-heart-fill me-1" /> Favorites ({favCount})
                    </button>
                  </div>
                </div>
              </div>

              {media.length === 0 ? (
                <EmptyState
                  title="No media items in this view"
                  actionLabel="Show All Items"
                  onAction={() => {
                    setAlbumId('all');
                    setMediaType('all');
                    setFavoritesOnly(false);
                  }}
                />
              ) : (
                <div className="fs-masonry-grid">
                  {media.map((item, idx) => (
                    <motion.article
                      key={item.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="fs-portfolio-card mb-4"
                      onClick={() => setViewerIdx(idx)}
                      role="button"
                      tabIndex={0}
                    >
                      {item.mediaType === 'video' ? (
                        <div className="bg-black d-flex flex-column align-items-center justify-content-center p-5" style={{ minHeight: '260px' }}>
                          <i className="bi bi-play-circle-fill display-3 fs-text-gold mb-2" />
                          <div className="text-light fw-medium">{item.title}</div>
                          <div className="small text-secondary">Click to play video</div>
                        </div>
                      ) : (
                        <img
                          src={item.previewUrl}
                          alt={item.title || 'Gallery photo'}
                          className="w-100 object-fit-cover"
                          style={{ maxHeight: '460px' }}
                          loading="lazy"
                        />
                      )}

                      <div className="p-3 bg-dark d-flex justify-content-between align-items-center gap-2">
                        <div className="small text-truncate text-light">{item.title}</div>
                        <div className="d-flex align-items-center gap-2">
                          <button
                            type="button"
                            className={`btn btn-sm ${item.isFavorite ? 'btn-danger' : 'btn-outline-secondary text-light'}`}
                            onClick={(e) => handleToggleFav(item.id, e)}
                            aria-label="Toggle favorite"
                          >
                            <i className={`bi ${item.isFavorite ? 'bi-heart-fill' : 'bi-heart'}`} />
                          </button>
                          {gallery.allowDownloads && (
                            <a
                              href={item.downloadUrl}
                              onClick={(e) => e.stopPropagation()}
                              className="btn btn-sm btn-outline-warning"
                              aria-label="Download file"
                            >
                              <i className="bi bi-download" />
                            </a>
                          )}
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </div>
              )}

              {/* Submit Favorites to Photographer */}
              <div className="mt-5 p-4 border border-warning-subtle bg-dark bg-opacity-50">
                <h3 className="h5 text-light mb-2">Send Favorite Selection to Your Photographer</h3>
                <p className="small text-secondary mb-3">
                  Select your favorite photographs above for album printing or extra retouching, then notify {gallery.photographerName || 'your lead artist'}.
                </p>
                {favMsg && <div className="alert alert-info small py-2 mb-3">{favMsg}</div>}
                <form onSubmit={handleSubmitFavorites} className="row g-2 align-items-center">
                  <div className="col-md-8">
                    <input
                      type="text"
                      className="fs-input py-2"
                      placeholder="Optional note for your photographer (e.g. album cover preference)..."
                      value={favNote}
                      onChange={(e) => setFavNote(e.target.value)}
                    />
                  </div>
                  <div className="col-md-4 d-grid">
                    <GoldButton type="submit" variant="gold" size="sm" disabled={submittingFavs || favCount === 0}>
                      {submittingFavs ? 'Sending...' : `Send ${favCount} Favorite(s)`}
                    </GoldButton>
                  </div>
                </form>
              </div>
            </div>
          </section>

          {/* Fullscreen Photo / Video Viewer Modal */}
          {activeItem && (
            <div
              className="modal fade show d-block fs-modal"
              tabIndex="-1"
              role="dialog"
              aria-modal="true"
              style={{ backgroundColor: 'rgba(4, 4, 6, 0.94)' }}
              onClick={() => setViewerIdx(null)}
            >
              <div className="modal-dialog modal-xl modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content">
                  <div className="modal-header">
                    <div>
                      <span className="fs-eyebrow mb-1">{activeItem.categoryLabel || activeItem.mediaType}</span>
                      <h4 className="modal-title font-display text-light">{activeItem.title}</h4>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {media.length > 1 && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-light"
                            onClick={() => setViewerIdx((viewerIdx - 1 + media.length) % media.length)}
                          >
                            <i className="bi bi-chevron-left" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-light"
                            onClick={() => setViewerIdx((viewerIdx + 1) % media.length)}
                          >
                            <i className="bi bi-chevron-right" />
                          </button>
                        </>
                      )}
                      <button type="button" className="btn-close ms-2" onClick={() => setViewerIdx(null)} />
                    </div>
                  </div>
                  <div className="modal-body text-center">
                    {activeItem.mediaType === 'video' ? (
                      <video
                        controls
                        autoPlay
                        src={activeItem.originalStreamUrl}
                        className="w-100"
                        style={{ maxHeight: '72vh', backgroundColor: '#000' }}
                      />
                    ) : (
                      <img
                        src={activeItem.previewUrl}
                        alt={activeItem.title}
                        className="img-fluid mx-auto"
                        style={{ maxHeight: '72vh' }}
                      />
                    )}

                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mt-4 pt-3 border-top border-secondary-subtle text-start">
                      <div className="small text-secondary">
                        {activeItem.caption || `${activeItem.width || '—'} × ${activeItem.height || '—'}`}
                      </div>
                      <div className="d-flex gap-2">
                        <button
                          type="button"
                          className={`btn btn-sm ${activeItem.isFavorite ? 'btn-danger' : 'btn-outline-light'}`}
                          onClick={(e) => handleToggleFav(activeItem.id, e)}
                        >
                          <i className={`bi ${activeItem.isFavorite ? 'bi-heart-fill' : 'bi-heart'} me-1`} />
                          {activeItem.isFavorite ? 'Favorited' : 'Mark Favorite'}
                        </button>
                        {gallery.allowDownloads && (
                          <a href={activeItem.downloadUrl} className="fs-btn fs-btn-gold fs-btn-sm">
                            <i className="bi bi-download" /> Download Original
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      ) : null}
    </PublicLayout>
  );
}
