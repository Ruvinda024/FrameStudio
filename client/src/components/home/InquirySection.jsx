import React, { useEffect, useState } from 'react';
import { submitContactInquiry } from '../../services/api';
import GoldButton from '../common/GoldButton';
import SectionHeader from '../common/SectionHeader';

export default function InquirySection({ prefill = null, settings = {} }) {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    serviceInterest: 'Signature Wedding Collection',
    preferredDate: '',
    subject: 'Commission & Availability Inquiry',
    message: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [successData, setSuccessData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!prefill) return;
    setForm((prev) => ({
      ...prev,
      serviceInterest: prefill.serviceInterest || prev.serviceInterest,
      preferredDate: prefill.preferredDate || prev.preferredDate,
      subject: prefill.subject || prev.subject,
      message: prefill.message || prev.message,
    }));
  }, [prefill]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccessData(null);

    try {
      const response = await submitContactInquiry(form);
      setSuccessData(response.data);
      setForm({
        fullName: '',
        email: '',
        phone: '',
        serviceInterest: 'Signature Wedding Collection',
        preferredDate: '',
        subject: 'Commission & Availability Inquiry',
        message: '',
      });
    } catch (err) {
      const firstDetail = err.details?.[0]?.message;
      setError(firstDetail || err.message || 'Unable to submit inquiry right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="inquiry" className="fs-section fs-surface-obsidian">
      <div className="container">
        <div className="row g-5 align-items-start">
          <div className="col-lg-5">
            <SectionHeader
              dark
              eyebrow="Private Concierge"
              title="Begin Your Visual Commission"
              subtitle="Share your celebration dates, venue, or brand brief. Our studio producer responds within 12 business hours with tailored crew availability."
            />

            <div className="mt-5 d-flex flex-column gap-4 border-top border-secondary-subtle pt-4">
              <div>
                <div className="small text-uppercase text-secondary" style={{ letterSpacing: '0.16em' }}>
                  Colombo Atelier
                </div>
                <div className="text-light">
                  {settings.studio_address || '42 Ward Place, Cinnamon Gardens, Colombo 07'}
                </div>
              </div>
              <div>
                <div className="small text-uppercase text-secondary" style={{ letterSpacing: '0.16em' }}>
                  Direct Line
                </div>
                <div className="fs-text-gold">
                  {settings.studio_phone || '+94 11 284 9200'}
                </div>
              </div>
              <div>
                <div className="small text-uppercase text-secondary" style={{ letterSpacing: '0.16em' }}>
                  Concierge Desk
                </div>
                <div className="text-light">
                  {settings.studio_email || 'concierge@framestudio.lk'}
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-7">
            <div className="p-4 p-md-5 border border-secondary-subtle bg-dark bg-opacity-25">
              {successData && (
                <div className="alert alert-success mb-4" role="alert">
                  <div className="fw-semibold">
                    Inquiry Received — Reference {successData.referenceCode}
                  </div>
                  <div className="small">
                    Your consultation request has been logged in our studio desk. Our concierge will follow up via email shortly.
                  </div>
                </div>
              )}

              {error && (
                <div className="alert alert-danger mb-4" role="alert">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="row g-3">
                <div className="col-md-6">
                  <label htmlFor="inqName" className="fs-label">Full Name *</label>
                  <input
                    id="inqName"
                    type="text"
                    className="fs-input"
                    placeholder="e.g. Amaya Wickramasinghe"
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label htmlFor="inqEmail" className="fs-label">Email Address *</label>
                  <input
                    id="inqEmail"
                    type="email"
                    className="fs-input"
                    placeholder="you@domain.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label htmlFor="inqPhone" className="fs-label">Phone / WhatsApp</label>
                  <input
                    id="inqPhone"
                    type="tel"
                    className="fs-input"
                    placeholder="+94 77 000 0000"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label htmlFor="inqDate" className="fs-label">Preferred Event Date</label>
                  <input
                    id="inqDate"
                    type="date"
                    min={new Date().toISOString().split('T')[0]}
                    className="fs-input"
                    value={form.preferredDate}
                    onChange={(e) => setForm({ ...form, preferredDate: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label htmlFor="inqService" className="fs-label">Collection / Discipline</label>
                  <select
                    id="inqService"
                    className="fs-select"
                    value={form.serviceInterest}
                    onChange={(e) => setForm({ ...form, serviceInterest: e.target.value })}
                  >
                    <option value="Atelier Portrait & Editorial">Atelier Portrait &amp; Editorial</option>
                    <option value="Signature Wedding Collection">Signature Wedding Collection</option>
                    <option value="Auteur 4K Cinema Film">Auteur 4K Cinema Film</option>
                    <option value="Grand Lumiere Photo + Cinema">Grand Lumiere Photo + Cinema</option>
                    <option value="Commercial / Brand Campaign">Commercial / Brand Campaign</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label htmlFor="inqSubject" className="fs-label">Subject *</label>
                  <input
                    id="inqSubject"
                    type="text"
                    className="fs-input"
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    required
                  />
                </div>
                <div className="col-12">
                  <label htmlFor="inqMessage" className="fs-label">Event Details &amp; Vision *</label>
                  <textarea
                    id="inqMessage"
                    rows="4"
                    className="fs-textarea"
                    placeholder="Tell us about your venue, timeline, aesthetic inspiration, or deliverables needed..."
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    required
                  />
                </div>
                <div className="col-12 pt-2 d-flex justify-content-end">
                  <GoldButton type="submit" variant="gold" disabled={submitting}>
                    {submitting ? 'Sending to Studio...' : 'Submit Studio Inquiry'}
                  </GoldButton>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
