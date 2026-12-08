import React, { useCallback, useEffect, useState } from 'react';
import PublicLayout from '../../components/layout/PublicLayout';
import PageHero from '../../components/common/PageHero';
import GoldButton from '../../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  createAlbumApi,
  createDraftGalleryApi,
  deleteGalleryMediaApi,
  fetchPhotographerGalleryApi,
  fetchPhotographerWorkspaceApi,
  submitGalleryForReviewApi,
  uploadGalleryMediaWithProgress,
} from '../../services/api';

export default function PhotographerDashboardPage() {
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeGallery, setActiveGallery] = useState(null);
  const [galleryLoading, setGalleryLoading] = useState(false);

  const [newAlbumTitle, setNewAlbumTitle] = useState('');
  const [selectedAlbumId, setSelectedAlbumId] = useState('');
  const [categoryLabel, setCategoryLabel] = useState('Highlights');
  const [caption, setCaption] = useState('');
  const [queuedFiles, setQueuedFiles] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchPhotographerWorkspaceApi();
      setWorkspace(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load photographer workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const openGalleryEditor = async (slug) => {
    setGalleryLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await fetchPhotographerGalleryApi(slug);
      setActiveGallery(res.data);
      const firstAlbum = res.data?.albums?.[0]?.id;
      setSelectedAlbumId(firstAlbum ? String(firstAlbum) : '');
    } catch (err) {
      setStatusMsg({ type: 'danger', text: err.message });
    } finally {
      setGalleryLoading(false);
    }
  };

  const handleCreateDraft = async (booking) => {
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await createDraftGalleryApi({
        bookingOrderCode: booking.order_code,
        title: `${booking.event_type} — ${booking.contact_name || booking.order_code}`,
      });
      await loadWorkspace();
      setActiveGallery(res.data);
    } catch (err) {
      setStatusMsg({ type: 'danger', text: err.message });
    }
  };

  const handleAddAlbum = async (e) => {
    e.preventDefault();
    if (!activeGallery || !newAlbumTitle.trim()) return;
    try {
      const res = await createAlbumApi(activeGallery.gallery.slug, { title: newAlbumTitle });
      setNewAlbumTitle('');
      await openGalleryEditor(activeGallery.gallery.slug);
      setSelectedAlbumId(String(res.data.id));
    } catch (err) {
      setStatusMsg({ type: 'danger', text: err.message });
    }
  };

  const addFilesToQueue = (fileList) => {
    const arr = Array.from(fileList || []);
    setQueuedFiles((prev) => [...prev, ...arr]);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!activeGallery || queuedFiles.length === 0) return;

    setUploading(true);
    setUploadProgress(0);
    setStatusMsg({ type: '', text: '' });

    try {
      const formData = new FormData();
      if (selectedAlbumId) formData.append('albumId', selectedAlbumId);
      if (categoryLabel) formData.append('categoryLabel', categoryLabel);
      if (caption) formData.append('caption', caption);
      queuedFiles.forEach((f) => formData.append('files', f));

      const res = await uploadGalleryMediaWithProgress(
        activeGallery.gallery.slug,
        formData,
        (pct) => setUploadProgress(pct)
      );
      setStatusMsg({ type: 'success', text: res.message });
      setQueuedFiles([]);
      setCaption('');
      await openGalleryEditor(activeGallery.gallery.slug);
      await loadWorkspace();
    } catch (err) {
      setStatusMsg({ type: 'danger', text: err.message || 'Upload failed.' });
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteMedia = async (mediaId) => {
    if (!activeGallery) return;
    try {
      await deleteGalleryMediaApi(activeGallery.gallery.slug, mediaId);
      await openGalleryEditor(activeGallery.gallery.slug);
      await loadWorkspace();
    } catch (err) {
      setStatusMsg({ type: 'danger', text: err.message });
    }
  };

  const handleSubmitReview = async () => {
    if (!activeGallery) return;
    try {
      const res = await submitGalleryForReviewApi(activeGallery.gallery.slug);
      setStatusMsg({ type: 'success', text: res.message });
      await openGalleryEditor(activeGallery.gallery.slug);
      await loadWorkspace();
    } catch (err) {
      setStatusMsg({ type: 'danger', text: err.message });
    }
  };

  return (
    <PublicLayout>
      <PageHero
        eyebrow="Lead Artist Studio"
        title="Photographer"
        emphasis="Workspace"
        subtitle="Manage assigned commissions, organize albums, upload optimized photos & 4K videos, and submit galleries for review."
        breadcrumbs={[{ label: 'Photographer Studio' }]}
      />

      <section className="fs-section fs-surface-ivory">
        <div className="container">
          {loading && <LoadingState dark={false} message="Loading artist workspace..." />}
          {error && <ErrorState dark={false} message={error} onRetry={loadWorkspace} />}

          {!loading && !error && workspace && (
            <>
              {!workspace.photographer && workspace.assignedBookings.length === 0 && (
                <div className="alert alert-info mb-4">
                  No photographer profile is currently linked to your user account, or no bookings have been assigned yet.
                </div>
              )}

              {/* Assigned Bookings */}
              <h2 className="h4 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                Assigned Bookings ({workspace.assignedBookings.length})
              </h2>
              {workspace.assignedBookings.length === 0 ? (
                <EmptyState
                  dark={false}
                  icon="bi-camera"
                  title="No assigned commissions yet"
                  message="Bookings assigned to you by studio admin will appear here."
                />
              ) : (
                <div className="row g-3 mb-5">
                  {workspace.assignedBookings.map((bk) => (
                    <div className="col-md-6 col-lg-4" key={bk.id}>
                      <div className="p-4 bg-white border border-secondary-subtle h-100 d-flex flex-column">
                        <div className="small text-uppercase fs-text-gold mb-1">
                          {bk.event_date} · {bk.order_code}
                        </div>
                        <h3 className="h5 mb-1" style={{ color: 'var(--fs-ink-dark)' }}>
                          {bk.package_name}
                        </h3>
                        <div className="small fs-text-muted-dark mb-3">
                          {bk.contact_name} · {bk.event_location}
                        </div>
                        <div className="mt-auto pt-2 border-top border-secondary-subtle d-flex justify-content-between align-items-center">
                          <span className="badge bg-dark text-warning">
                            {bk.review_status || 'No Gallery Yet'}
                          </span>
                          {bk.gallery_slug ? (
                            <GoldButton variant="dark" size="sm" onClick={() => openGalleryEditor(bk.gallery_slug)}>
                              Manage Media
                            </GoldButton>
                          ) : (
                            <GoldButton variant="gold" size="sm" onClick={() => handleCreateDraft(bk)}>
                              Create Gallery
                            </GoldButton>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Active Gallery Uploader & Organizer */}
              {galleryLoading && <LoadingState dark={false} message="Opening gallery manager..." />}

              {activeGallery && !galleryLoading && (
                <div className="p-4 p-md-5 bg-white border border-dark">
                  <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 pb-3 mb-4 border-bottom border-secondary-subtle">
                    <div>
                      <div className="small text-uppercase fs-text-gold">
                        Gallery Manager · {activeGallery.gallery.orderCode}
                      </div>
                      <h2 className="h3 mb-0" style={{ color: 'var(--fs-ink-dark)' }}>
                        {activeGallery.gallery.title}
                      </h2>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <span className="badge bg-dark text-warning text-uppercase px-3 py-2">
                        {activeGallery.gallery.reviewStatus.replace(/_/g, ' ')}
                      </span>
                      <GoldButton
                        variant="gold"
                        size="sm"
                        onClick={handleSubmitReview}
                        disabled={activeGallery.media.length === 0}
                      >
                        Submit for Admin Review
                      </GoldButton>
                    </div>
                  </div>

                  {statusMsg.text && (
                    <div className={`alert alert-${statusMsg.type} small mb-4`}>{statusMsg.text}</div>
                  )}

                  <div className="row g-4">
                    {/* Album & Uploader Form */}
                    <div className="col-lg-5">
                      <form onSubmit={handleAddAlbum} className="d-flex gap-2 mb-4">
                        <input
                          type="text"
                          className="fs-input py-2"
                          placeholder="New album name (e.g. Reception)"
                          value={newAlbumTitle}
                          onChange={(e) => setNewAlbumTitle(e.target.value)}
                        />
                        <GoldButton type="submit" variant="outline-dark" size="sm">
                          + Album
                        </GoldButton>
                      </form>

                      <form onSubmit={handleUploadSubmit} className="d-flex flex-column gap-3">
                        <div>
                          <label className="fs-label">Target Album</label>
                          <select
                            className="fs-select py-2"
                            value={selectedAlbumId}
                            onChange={(e) => setSelectedAlbumId(e.target.value)}
                          >
                            <option value="">Unassigned / General</option>
                            {activeGallery.albums.map((alb) => (
                              <option key={alb.id} value={alb.id}>{alb.title}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="fs-label">Category Label</label>
                          <input
                            type="text"
                            className="fs-input py-2"
                            value={categoryLabel}
                            onChange={(e) => setCategoryLabel(e.target.value)}
                            placeholder="Ceremony, Portraits, Cinema Film..."
                          />
                        </div>

                        <div>
                          <label className="fs-label">Shared Caption (Optional)</label>
                          <input
                            type="text"
                            className="fs-input py-2"
                            value={caption}
                            onChange={(e) => setCaption(e.target.value)}
                          />
                        </div>

                        {/* Drag and Drop Zone */}
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDragActive(true);
                          }}
                          onDragLeave={() => setDragActive(false)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setDragActive(false);
                            addFilesToQueue(e.dataTransfer.files);
                          }}
                          className={`p-4 border text-center ${
                            dragActive ? 'border-dark bg-light' : 'border-secondary-subtle'
                          }`}
                          style={{ borderStyle: 'dashed' }}
                        >
                          <i className="bi bi-cloud-arrow-up fs-2 fs-text-gold d-block mb-2" />
                          <div className="small fw-medium mb-2">
                            Drag &amp; drop JPG, PNG, WebP photos or MP4/WebM/MOV videos here
                          </div>
                          <label className="btn btn-sm btn-outline-dark" style={{ cursor: 'pointer' }}>
                            Browse Files
                            <input
                              type="file"
                              multiple
                              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                              className="d-none"
                              onChange={(e) => addFilesToQueue(e.target.files)}
                            />
                          </label>
                        </div>

                        {queuedFiles.length > 0 && (
                          <div className="small border p-2 bg-light">
                            <strong>{queuedFiles.length} file(s) queued:</strong>{' '}
                            {queuedFiles.map((f) => f.name).join(', ')}
                          </div>
                        )}

                        {uploading && (
                          <div className="progress" style={{ height: '10px' }}>
                            <div
                              className="progress-bar bg-warning"
                              role="progressbar"
                              style={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                        )}

                        <GoldButton
                          type="submit"
                          variant="dark"
                          disabled={uploading || queuedFiles.length === 0}
                        >
                          {uploading ? `Uploading ${uploadProgress}%...` : `Upload ${queuedFiles.length} File(s)`}
                        </GoldButton>
                      </form>
                    </div>

                    {/* Uploaded Media Grid */}
                    <div className="col-lg-7">
                      <h3 className="h5 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                        Uploaded Media ({activeGallery.media.length})
                      </h3>
                      {activeGallery.media.length === 0 ? (
                        <EmptyState
                          dark={false}
                          icon="bi-images"
                          title="No media uploaded yet"
                          message="Use the drag-and-drop uploader to add photos and videos to this gallery."
                        />
                      ) : (
                        <div className="row g-3">
                          {activeGallery.media.map((m) => (
                            <div className="col-6 col-md-4" key={m.id}>
                              <div className="border border-secondary-subtle bg-light h-100 d-flex flex-column">
                                {m.mediaType === 'video' ? (
                                  <div className="bg-dark text-light d-flex align-items-center justify-content-center" style={{ height: 130 }}>
                                    <i className="bi bi-film fs-2 fs-text-gold" />
                                  </div>
                                ) : (
                                  <img
                                    src={m.previewUrl}
                                    alt={m.title}
                                    className="w-100 object-fit-cover"
                                    style={{ height: 130 }}
                                  />
                                )}
                                <div className="p-2 d-flex justify-content-between align-items-center gap-1 small mt-auto">
                                  <span className="text-truncate">{m.title}</span>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-link text-danger p-0"
                                    onClick={() => handleDeleteMedia(m.id)}
                                    title="Remove item"
                                  >
                                    <i className="bi bi-trash" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
